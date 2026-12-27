<script lang="ts">
  import '@xyflow/svelte/dist/style.css'
  import { SvelteFlow, MarkerType, type Node, type Edge } from '@xyflow/svelte'
  import {
    Plus,
    Minus,
    Maximize,
    LocateFixed,
    Undo2,
    Redo2,
    ListFilter,
    RotateCcw,
    Hand,
    MousePointer2,
  } from '@lucide/svelte'

  import { untrack } from 'svelte'
  import Connection from './Connection.svelte'
  import { routes } from './routing'
  import Card from './Card.svelte'
  import { project, type Link } from './graph'
  import type { Graph } from './analyze'
  import { fit, W, H, type Positions, type Pair } from './layout'
  let {
    graph,
    selected,
    choose,
    inspect,
    marks,
    positions = $bindable(),
    mode = $bindable(),
    expanded = $bindable(),
    light,
    sheet,
  }: {
    graph: Graph
    selected: string
    choose: (id: string, files: Graph) => void
    inspect: (l: Link) => void
    marks: Map<string, number>
    positions: Positions
    mode: string
    expanded: string[]
    light: boolean
    sheet: boolean
  } = $props()
  let width = $state(0),
    height = $state(0),
    viewport = $state({ zoom: 1, x: 0, y: 0 }),
    nodes = $state.raw<Node[]>([]),
    edges = $state.raw<Edge[]>([])
  let language = $state(''),
    group = $state(''),
    category = $state(''),
    direction = $state('Both'),
    external = $state(false),
    missing = $state(false),
    filters = $state(false),
    pan = $state(false),
    busy = $state(false)
  let dragging = $state.raw<Positions>({})
  let undo = $state.raw<Positions[]>([]),
    redo = $state.raw<Positions[]>([])
  const edgeTypes = { routed: Connection }
  const nodeTypes = { card: Card }
  let visible = $derived.by(() => {
    const focus = mode === 'Neighbourhood' || direction !== 'Both'
    const chosen = focus ? graph.find((f) => f.path === selected) : null
    return graph.filter(
      (f) =>
        (!language || language === f.language) &&
        (!group || group === f.group) &&
        (!category || category === f.category) &&
        (!chosen ||
          f === chosen ||
          (direction !== 'Incoming' && chosen.edges.some((e) => e.target === f.path)) ||
          (direction !== 'Outgoing' && chosen.incoming.some((e) => e.path === f.path))),
    )
  })
  let overview = $derived(expanded.length === 0)
  let view = $derived(project(visible, overview ? [] : expanded, external, missing))
  let hover = $state<Link>()
  let first = true
  let active = $derived(
    view.cards.find((c) => c.id === selected || c.files.some((f) => f.path === selected))?.id,
  )
  let calculated = $state.raw<Positions>({})
  function reset(all = false) {
    if (nodes.length)
      viewport = fit(
        nodes.map((n) => n.position),
        width,
        height,
        all ? 0.01 : 0.72,
      )
  }
  export function focus() {
    const n = nodes.find((n) => n.id === active)
    if (n)
      viewport = {
        x: width / 2 - (n.position.x + W / 2),
        y: (sheet ? height * 0.23 : height / 2) - (n.position.y + H / 2),
        zoom: 1,
      }
  }
  export function diagram() {
    return { view, points: Object.fromEntries(nodes.map((n) => [n.id, n.position])) as Positions }
  }
  export function reveal() {
    language = category = group = ''
    direction = 'Both'
  }
  function zoom(k: number) {
    const z = Math.max(0.05, Math.min(2.5, viewport.zoom * k)),
      r = z / viewport.zoom
    viewport = {
      zoom: z,
      x: width / 2 + (viewport.x - width / 2) * r,
      y: height / 2 + (viewport.y - height / 2) * r,
    }
  }
  function edit(p: Positions) {
    undo = [...undo.slice(-39), $state.snapshot(positions)]
    positions = p
    redo = []
  }
  $effect(() => {
    hover = undefined
    const ids = view.cards.map((c) => c.id)
    if (!width || !height || !ids.length) {
      nodes = []
      edges = []
      busy = false
      return
    }
    const pairs: Pair[] = view.links.map((l) => [ids.indexOf(l.source), ids.indexOf(l.target)])
    const worker = new Worker(new URL('./layout.worker.ts', import.meta.url), { type: 'module' })
    busy = true
    const t = performance.now()
    worker.onmessage = ({ data }) => {
      calculated = data
      busy = false
      performance.measure('Layout', { start: t })
      if (first && performance.getEntriesByName('Map requested').length) {
        performance.measure('First useful map', { start: 'Map requested' })
        performance.clearMarks('Map requested')
        first = false
      }
      viewport = fit(
        ids.map((id) => (Object.hasOwn(positions, id) ? positions[id] : data[id])),
        width,
        height,
      )
      worker.terminate()
    }
    worker.onerror = () => {
      busy = false
      calculated = Object.fromEntries(
        ids.map((id, i) => [id, { x: (i % 3) * 240, y: Math.floor(i / 3) * 150 }]),
      )
    }
    worker.postMessage({
      ids,
      pairs,
      w: width,
      h: height,
      mode,
      clusters: view.cards.map((c) => c.files[0]?.group || c.category),
    })
    return () => worker.terminate()
  })
  $effect(() => {
    if (active && !busy && expanded.length > 1) {
      untrack(focus)
    }
  })
  let level = $derived(viewport.zoom < 0.58 ? 0.5 : viewport.zoom < 1 ? 0.8 : 1)
  $effect(() => {
    const points = Object.fromEntries(
      view.cards.map((c) => [
        c.id,
        dragging[c.id] ||
          (Object.hasOwn(positions, c.id) ? positions[c.id] : calculated[c.id] || { x: 0, y: 0 }),
      ]),
    )
    const measured = untrack(() => nodes[0]?.measured)
    const paths = routes(view.links, points, measured?.width || W, measured?.height || H)
    const near = new Set<string>()
    edges = view.links.map((l, i) => {
      const hit = l.source === active || l.target === active
      if (hit) {
        near.add(l.source)
        near.add(l.target)
      }
      const color = hit ? 'var(--accent)' : '#647890'
      return {
        id: 'e' + i,
        type: 'routed',
        sourceHandle: 'out-' + paths[i].start,
        targetHandle: 'in-' + paths[i].end,
        data: paths[i],
        source: l.source,
        target: l.target,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        style:
          'stroke:' +
          color +
          ';stroke-width:' +
          (hit ? 2.4 : 1.5) +
          (l.refs.every((e) => e.kind === 'convention')
            ? ';stroke-dasharray:3 5'
            : l.refs.every((e) => e.kind === 'http')
              ? ';stroke-dasharray:9 4'
              : ''),
        interactionWidth: 24,
        ariaLabel: l.source + ' depends on ' + l.target,
        domAttributes: {
          title:
            l.source +
            ' → ' +
            l.target +
            ' · ' +
            l.refs[0].kind +
            (l.refs[0].kind === 'convention' ? ' · path evidence' : ' L' + l.refs[0].startLine),
        },
        ...(overview || l.refs.length > 1 ? { label: String(l.refs.length) } : {}),
      }
    })
    if (Object.keys(dragging).length) return
    nodes = view.cards.map((card) => {
      const rank = Math.min(...card.files.map((f) => marks.get(f.path) ?? Infinity))
      const mark =
        card.id === active
          ? 'selected'
          : near.has(card.id) || rank === 1
            ? 'near'
            : rank < Infinity
              ? 'far'
              : active
                ? 'dim'
                : ''
      const position = Object.hasOwn(positions, card.id)
        ? positions[card.id]
        : calculated[card.id] || { x: 0, y: 0 }
      return {
        id: card.id,
        type: 'card',
        position: { ...position },
        data: { card, zoom: level, mark },
        ariaLabel: card.name,
      }
    })
  })
</script>

<div
  class="map"
  bind:clientWidth={width}
  bind:clientHeight={height}
  style:background-position={viewport.x + 'px ' + viewport.y + 'px'}
>
  {#if nodes.length}
    <SvelteFlow
      bind:nodes
      bind:edges
      bind:viewport
      {nodeTypes}
      {edgeTypes}
      forceColorMode={light ? 'light' : 'dark'}
      minZoom={0.01}
      maxZoom={2.5}
      nodesConnectable={false}
      deleteKey={null}
      panOnScroll
      nodesDraggable={!pan}
      onnodeclick={({ node }) => {
        const c = view.cards.find((c) => c.id === node.id)!
        if (c.files.length) choose(c.id, c.files)
        else {
          const l = view.links.find((l) => l.target === c.id)
          if (l) inspect(l)
        }
      }}
      onedgepointerenter={({ edge }) => (hover = view.links[+edge.id.slice(1)])}
      onedgepointerleave={() => (hover = undefined)}
      onedgeclick={({ edge }) => inspect(view.links[+edge.id.slice(1)])}
      onnodedrag={({ nodes: moved }) =>
        (dragging = Object.fromEntries(moved.map((n) => [n.id, n.position])))}
      onnodedragstop={({ nodes: moved }) => {
        dragging = {}
        edit({ ...positions, ...Object.fromEntries(moved.map((n) => [n.id, n.position])) })
      }}
    />
  {:else}<p class="empty">No matching files</p>{/if}
  {#if hover}<div class="tip box">
      {hover.source} → {hover.target} · {hover.refs[0].kind} · {hover.refs[0].path}
      {hover.refs[0].kind === 'convention' ? '· path evidence' : 'L' + hover.refs[0].startLine} · Click for
      evidence
    </div>{/if}
  <div class="bar top box">
    <button
      title={pan ? 'Select nodes' : 'Pan only'}
      class={{ active: pan }}
      onclick={() => (pan = !pan)}
    >
      {#if pan}<Hand size={16} />{:else}<MousePointer2 size={16} />{/if}
    </button>
    <select
      aria-label="Layout"
      value={mode}
      onchange={(e) => {
        edit({})
        mode = e.currentTarget.value
      }}
    >
      {#each ['Automatic', 'Hierarchical', 'Left to right', 'Radial', 'Clustered', 'Neighbourhood'] as option}<option>
          {option}
        </option>{/each}
    </select>
    <button title="Filter graph" class={{ active: filters }} onclick={() => (filters = !filters)}>
      <ListFilter size={17} />
    </button>
    <button title="Focus selection (F)" disabled={!active} onclick={focus}>
      <LocateFixed size={17} />
    </button>
    <button
      title="Restore automatic positions"
      onclick={() => {
        edit({})
        mode = 'Automatic'
        reset()
      }}
    >
      <RotateCcw size={16} />
    </button>
    <button
      title="Undo move"
      disabled={!undo.length}
      onclick={() => {
        redo = [...redo, positions]
        positions = undo.at(-1)!
        undo = undo.slice(0, -1)
      }}
    >
      <Undo2 size={16} />
    </button>
    <button
      title="Redo move"
      disabled={!redo.length}
      onclick={() => {
        undo = [...undo, positions]
        positions = redo.at(-1)!
        redo = redo.slice(0, -1)
      }}
    >
      <Redo2 size={16} />
    </button>
  </div>
  {#if filters}<div class="filters stack box">
      <select aria-label="Language" bind:value={language}>
        <option value="">All languages</option>{#each new Set(graph.map((f) => f.language)) as l}<option>
            {l}
          </option>{/each}
      </select>
      <select aria-label="Category" bind:value={category}>
        <option value="">
          All categories
        </option>{#each new Set(graph.map((f) => f.category)) as l}<option>{l}</option>{/each}
      </select>
      <select aria-label="Module" bind:value={group}>
        <option value="">All modules</option>{#each new Set(graph.map((f) => f.group)) as l}<option>
            {l}
          </option>{/each}
      </select>
      <select aria-label="Dependencies of selected file" bind:value={direction}>
        <option>Both</option><option>Incoming</option><option>Outgoing</option>
      </select>
      <label><input type="checkbox" bind:checked={external} /> External packages</label><label>
        <input type="checkbox" bind:checked={missing} /> Unresolved imports
      </label>
      <button
        onclick={() => {
          reveal()
          external = missing = false
          filters = false
        }}
      >
        Clear filters
      </button>
    </div>{/if}
  <div class="bar bottom box">
    <button title="Zoom out" onclick={() => zoom(0.8)}><Minus size={15} /></button><button
      title="Reset view"
      onclick={() => reset()}
    >
      {Math.round(viewport.zoom * 100)}%
    </button><button title="Zoom in" onclick={() => zoom(1.25)}><Plus size={15} /></button><button
      title="Fit all"
      onclick={() => reset(true)}
    >
      <Maximize size={15} />
    </button>
  </div>
  <small class="count">
    {busy ? 'Organising modules…' : nodes.length + ' nodes · ' + edges.length + ' links'}
  </small>
</div>

<style>
  .tip {
    position: absolute;
    top: 66px;
    left: 10%;
    width: 80%;
    border-radius: 8px;
    padding: 9px;
    pointer-events: none;
    z-index: 4;
    font-size: 12px;
    overflow-wrap: anywhere;
    text-align: center;
  }
  .map {
    height: 100%;
    position: relative;
    min-width: 0;
    overflow: hidden;
    background: radial-gradient(var(--grid) 1px, transparent 1px) 0 0/19px 19px;
  }
  .map :global(.svelte-flow) {
    background: transparent;
    --xy-background-color: transparent;
    --xy-handle-background-color: #8a9bae;
  }
  .map :global(.svelte-flow__edge:hover path) {
    stroke: var(--accent) !important;
  }
  .bar,
  .filters,
  .count,
  .empty {
    position: absolute;
    z-index: 5;
    border-radius: 10px;
  }
  .bar {
    display: flex;
    align-items: center;
    padding: 3px;
    box-shadow: 0 4px 16px #0002;
    max-width: 96%;
    overflow: auto;
  }
  .top,
  .filters,
  .empty {
    left: 50%;
    transform: translateX(-50%);
    top: 16px;
  }
  .empty {
    top: 45%;
  }
  .filters {
    top: 68px;
    padding: 16px;
    width: 240px;
  }
  .bottom {
    bottom: 24px;
    left: 16px;
  }
  .count {
    right: 16px;
    bottom: 35px;
    background: var(--bg);
    padding: 3px;
  }
  button,
  select {
    padding: 8px;
    font-size: 12px;
    border: none;
  }
</style>
