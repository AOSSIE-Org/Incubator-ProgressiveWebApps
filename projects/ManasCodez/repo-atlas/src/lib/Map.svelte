<script lang="ts">
  import '@xyflow/svelte/dist/style.css'
  import { SvelteFlow, MiniMap, MarkerType, type Node, type Edge } from '@xyflow/svelte'
  import {
    Map as MapIcon,
    ListTree,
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

  import { untrack, setContext } from 'svelte'
  import { relation, tone, strokes } from '../../brand/colors'
  import Glyph from './Glyph.svelte'
  import Connection from './Connection.svelte'
  import { routes } from './routing'
  import Card from './Card.svelte'
  import { project, type Link } from './graph'
  import type { Graph } from './analyze'
  import { fit, W, H, type Positions, type Pair } from './layout'
  let {
    graph,
    trace,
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
    trace?: Set<string>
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
  let view = $derived(
    trace
      ? project(graph, [], false, false, trace)
      : project(visible, overview ? [] : expanded, external, missing),
  )
  let hover = $state.raw<Link>()
  let pointed = $state(''),
    legend = $state(false),
    mini = $state(false),
    tipX = $state(0),
    tipY = $state(0)
  const neighbours = $derived.by(() => {
    const marks = new Map<string, string>()
    if (hover) {
      marks.set(hover.source, 'near')
      marks.set(hover.target, 'near')
    } else if (pointed) {
      marks.set(pointed, 'near')
      for (const l of view.links) {
        if (l.target === pointed) marks.set(l.source, 'incoming')
        if (l.source === pointed) marks.set(l.target, 'outgoing')
      }
    }
    return marks
  })
  setContext('trace', {
    card: (id: string) => (neighbours.size ? neighbours.get(id) || 'dim' : ''),
    edge: (id: string) => {
      const l = view.links[+id.slice(1)]
      if (!l || (!hover && !pointed)) return ''
      return (hover ? hover === l : l.source === pointed || l.target === pointed) ? 'near' : 'dim'
    },
  })
  let container: HTMLDivElement
  function locate(event: PointerEvent) {
    const b = container.getBoundingClientRect()
    const x = event.clientX - b.left,
      y = event.clientY - b.top
    tipX = Math.max(6, Math.min(width - 236, x + 16))
    tipY = y > height - 110 ? Math.max(0, y - 105) : y + 16
  }
  const cardNames = $derived(new Map(view.cards.map((c) => [c.id, c.name])))
  const keyTypes = $derived(new Set(view.links.map((l) => relation(l.refs).key)))
  let restored = false
  let saved: typeof viewport | undefined
  export function restoreOnClose() {
    const initial = { ...viewport },
      initialWidth = width
    return () => {
      saved = width === initialWidth && !trace ? undefined : initial
      viewport = initial
    }
  }
  export function remember() {
    saved = { ...viewport }
  }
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
        all ? 0.01 : width < 450 ? 0.63 : 0.72,
      )
  }
  function activate(id: string) {
    const card = view.cards.find((c) => c.id === id)
    if (card?.files.length) choose(id, card.files)
    else {
      const link = view.links.find((l) => l.target === id)
      if (link) inspect(link)
    }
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
    pointed = ''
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
      viewport =
        (!trace && saved) ||
        fit(
          ids.map((id) => (Object.hasOwn(positions, id) ? positions[id] : data[id])),
          width,
          height,
          trace ? 0.18 : width < 450 ? 0.63 : 0.72,
        )
      restored = !trace && !!saved
      if (!trace) saved = undefined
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
    if (!trace && active && !busy && expanded.length > 1) {
      if (restored) {
        restored = false
        return
      }
      const p = Object.hasOwn(positions, active) ? positions[active] : calculated[active]
      if (p)
        viewport = {
          zoom: 1,
          x: width / 2 - p.x - W / 2,
          y: (sheet ? height * 0.24 : height / 2) - p.y - H / 2,
        }
    }
  })
  let level = $derived(viewport.zoom < 0.58 ? 0.5 : viewport.zoom < 1 ? 0.8 : 1)
  const paths = $derived.by(() => {
    const points = Object.fromEntries(
      view.cards.map((c) => [
        c.id,
        dragging[c.id] ||
          (Object.hasOwn(positions, c.id) ? positions[c.id] : calculated[c.id] || { x: 0, y: 0 }),
      ]),
    )
    const measured = untrack(() => nodes[0]?.measured)
    return routes(view.links, points, measured?.width || W, measured?.height || H)
  })
  $effect(() => {
    const near = new Set<string>()
    edges = view.links.map((l, i) => {
      const hit = trace
        ? trace.has(l.source) && trace.has(l.target)
        : l.source === active || l.target === active
      if (hit) {
        near.add(l.source)
        near.add(l.target)
      }
      const style = relation(l.refs)
      const color = light ? 'color-mix(in srgb,' + style.color + ' 56%, black)' : style.color
      const opacity = hit ? 1 : trace ? 0.2 : active ? 0.32 : 0.82
      return {
        id: 'e' + i,
        type: 'routed',
        sourceHandle: 'out-' + paths[i].start,
        targetHandle: 'in-' + paths[i].end,
        data: { ...paths[i], color },
        source: l.source,
        target: l.target,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        style:
          'stroke:' +
          color +
          ';stroke-width:' +
          (hit ? 2.6 : 1.7) +
          ';opacity:' +
          opacity +
          (style.dash ? ';stroke-dasharray:' + style.dash : ''),
        interactionWidth: 26,
        domAttributes: {
          onkeydown: (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inspect(l)
            }
          },
        },
        ariaLabel: l.source + ' → ' + l.target + ' · ' + style.description + ' · ' + l.refs.length,
        ...(overview || l.refs.length > 1 ? { label: String(l.refs.length) } : {}),
      }
    })
    if (Object.keys(dragging).length) return
    nodes = view.cards.map((card) => {
      const rank = Math.min(...card.files.map((f) => marks.get(f.path) ?? Infinity))
      const mark = trace
        ? trace.has(card.id)
          ? 'found'
          : 'dim'
        : rank === 0
          ? 'found'
          : card.id === active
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
        domAttributes: {
          onkeyup: (e: KeyboardEvent) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              activate(card.id)
            }
          },
        },
        ariaLabel: card.name,
      }
    })
  })
</script>

<svelte:window
  onpointermove={(e) => {
    if (hover) locate(e)
  }}
/>
<div
  class="map"
  bind:this={container}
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
      onnodeclick={({ node }) => activate(node.id)}
      onnodepointerenter={({ node, event }) => {
        if (event.pointerType !== 'touch') pointed = node.id
      }}
      onnodepointerleave={() => (pointed = '')}
      onedgepointerenter={({ edge, event }) => {
        if (event.pointerType !== 'touch') {
          locate(event)
          hover = view.links[+edge.id.slice(1)]
        }
      }}
      onedgepointerleave={() => (hover = undefined)}
      onedgeclick={({ edge }) => inspect(view.links[+edge.id.slice(1)])}
      onnodedrag={({ nodes: moved }) =>
        (dragging = Object.fromEntries(moved.map((n) => [n.id, n.position])))}
      onnodedragstop={({ nodes: moved }) => {
        dragging = {}
        edit({ ...positions, ...Object.fromEntries(moved.map((n) => [n.id, n.position])) })
      }}
    >
      {#if mini && nodes.length > 14}<MiniMap
          pannable
          zoomable
          position="bottom-right"
          style="bottom:60px;width:150px;height:100px"
        />{/if}
    </SvelteFlow>
  {:else}<p class="empty">No matching files</p>{/if}
  {#if hover}<div class="tip box" style:left={tipX + 'px'} style:top={tipY + 'px'}>
      <strong>{cardNames.get(hover.source)} → {cardNames.get(hover.target)}</strong>
      <small>
        {relation(hover.refs).description} · {hover.refs.length}
        {hover.refs.length === 1 ? 'reference' : 'references'}
      </small>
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
  {#if legend}<section class="legend box" aria-label="Graph legend">
      <strong>Graph legend</strong>
      <p>
        A → B means A depends on B. Numbers count references. Navigation links are excluded from impact
        and cycles.
      </p>
      {#each keyTypes as k}
        {const style = $derived(strokes[k] || strokes.import)}
        <div class="row">
          <svg width="32" height="12" aria-hidden="true">
            <path
              d="M0 6H30"
              stroke={tone(style[0])}
              stroke-width="2"
              stroke-dasharray={style[1] || 'none'}
            />
          </svg>{k === 'mixed' ? 'Mixed references' : k}
        </div>
      {/each}
      <p>
        Hover a card for dashed incoming and solid outgoing outlines. Dashed cards are adjacent files or
        external and missing targets.
      </p>
      {#each new Set(view.cards.map( (c) => (overview ? c.name : c.files[0]?.language || c.category) )) as name}
        <div class="row"><Glyph {name} file={!overview} />{name}</div>
      {/each}
    </section>{/if}
  <div class="bar bottom box">
    <button
      title="Graph legend"
      aria-expanded={legend}
      class={{ active: legend }}
      onclick={() => (legend = !legend)}
    >
      <ListTree size={16} />
    </button>
    {#if nodes.length > 14}<button
        title="Toggle minimap"
        aria-pressed={mini}
        onclick={() => (mini = !mini)}
      >
        <MapIcon size={16} />
      </button>{/if}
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
    width: min(230px, 92%);
    box-shadow: var(--floating);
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
  .map :global(.svelte-flow__edge:focus-visible .svelte-flow__edge-path) {
    stroke-width: 3 !important;
  }
  .map :global(.svelte-flow) {
    background: transparent;
    --xy-background-color: transparent;
    --xy-handle-background-color: #8a9bae;
  }
  .tip strong,
  .tip small {
    display: block;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .legend {
    position: absolute;
    z-index: 6;
    left: 16px;
    bottom: 78px;
    width: min(265px, 90%);
    border-radius: var(--corner);
    box-shadow: var(--floating);
    overflow: auto;
    max-height: calc(100% - 100px);
    padding: 16px;
    font-size: 12px;
  }
  .legend .row {
    padding: 4px 0;
  }
  .legend p {
    margin: 10px 0;
  }
  .map {
    container-type: inline-size;
  }
  @container (max-width:450px) {
    .count {
      bottom: 6px;
      right: 10px;
      font-size: 11px;
    }
    .bottom {
      bottom: 32px;
      left: 10px;
    }
    .bar button {
      padding: 7px;
    }
    .top select {
      width: 100px;
    }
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
