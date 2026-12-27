import { useEffect, useState, useRef } from "react";
import {
  ReactFlow,
  BaseEdge,
  getBezierPath,
  type EdgeProps,
  Handle,
  Position,
  Background,
  useNodesState,
  type Node,
  type ReactFlowInstance,
  MarkerType,
} from "@xyflow/react";
import {
  UserRound,
  Briefcase,
  GraduationCap,
  FolderKanban,
  Code,
  Award,
  GitPullRequest,
  Trophy,
  Diamond,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  Lightbulb,
  Hand,
  MousePointer2,
  Plus,
  Minus,
  Maximize,
  Workflow,
  Sparkles,
  FlaskConical,
  ChartNoAxesCombined,
  GripHorizontal,
  List,
  Shapes,
} from "lucide-react";
import {
  type Project,
  type Item,
  kinds,
  dimensions,
  radialStar,
} from "./model";
export const icons = [
  Diamond,
  ThumbsUp,
  ThumbsDown,
  BookOpen,
  Lightbulb,
  FlaskConical,
  ChartNoAxesCombined,
  UserRound,
  Briefcase,
  GraduationCap,
  FolderKanban,
  Code,
  Award,
  GitPullRequest,
  Trophy,
  Shapes,
];
const colors = [
  "#8059d3",
  "#14997a",
  "#db6363",
  "#4486dc",
  "#d69830",
  "#008898",
  "#9b5295",
  "#8059d3",
  "#14997a",
  "#4486dc",
  "#008898",
  "#9b5295",
  "#d69830",
  "#14997a",
  "#4486dc",
  "#63758d",
];
const meanings = [
  "The central assertion being examined.",
  "A reason in favor of a claim.",
  "A challenge to an assertion.",
  "Information offered to substantiate a claim.",
  "A premise taken for granted.",
  "A technique used to achieve an objective.",
  "An outcome of an investigation.",
  "An overview of a person or subject.",
  "Relevant activities and responsibilities.",
  "Academic background or training.",
  "A project and its purpose.",
  "An ability or area of knowledge.",
  "A credential or qualification.",
  "Work contributed to a wider effort.",
  "An accomplishment or distinction.",
];
const families: [RegExp, number][] = [
  [/\b(claim|thesis|proposal|decision)\b/i, 0],
  [/\b(risk|objection|criticism|limitation|counterargument)\b/i, 2],
  [/\b(evidence|measurement|statistic)\b/i, 3],
  [/\b(assumption|constraint|condition)\b/i, 4],
  [/\b(method|procedure|process|technique)\b/i, 5],
  [/\b(results?|outcome|findings?)\b/i, 6],
  [/\b(tasks?|actions?|responsibility)\b/i, 8],
];
export function categoryIndex(type: string) {
  const exact = kinds.findIndex((k) => k.toLowerCase() === type.toLowerCase());
  return exact >= 0
    ? exact
    : (families.find(([pattern]) => pattern.test(type))?.[1] ??
        icons.length - 1);
}
export function categoryStyle(label: string) {
  const index = categoryIndex(label);
  return {
    id: label.toLowerCase().replace(/\s+/g, "-"),
    label,
    icon: icons[index],
    color: colors[index],
    description: meanings[index] ?? "Document-specific concept.",
    index,
  };
}
export function Badge({ type }: { type: Item["type"] }) {
  const { icon: Icon, index: i, description } = categoryStyle(type);
  return (
    <span title={description} className={"badge k" + i}>
      <Icon size={15} />
      {type}
    </span>
  );
}
function Card({
  data,
}: {
  data: Item & {
    active: boolean;
    side?: Position;
    radial: boolean;
    compact: boolean;
    horizontal: boolean;
  };
}) {
  return (
    <div
      className={
        "card k" + categoryIndex(data.type) + (data.active ? " active" : "")
      }
      title={data.text}
    >
      <Handle
        type="target"
        position={data.side ?? (data.horizontal ? Position.Left : Position.Top)}
      />
      <div className="row justify-between">
        <Badge type={data.type} />
        {data.origin === "AI suggestion" ? (
          <Sparkles />
        ) : (
          <GripHorizontal size={18} className="muted" />
        )}
      </div>
      {data.title ? (
        <div className="knowledge">
          <b>{data.title}</b>
          {!data.compact && <p>{data.text}</p>}
          <small>
            {data.inferred ? "Inferred · " : ""}
            {data.review}
          </small>
        </div>
      ) : (
        <strong className={data.text.length > 60 ? "long-label" : undefined}>
          {data.text}
        </strong>
      )}
      <Handle
        type="source"
        position={data.horizontal ? Position.Right : Position.Bottom}
      />
      {data.radial &&
        [Position.Left, Position.Right].map((side) => (
          <Handle key={side} id={side} type="source" position={side} />
        ))}
    </div>
  );
}
function Relation(props: EdgeProps) {
  const [path, x, y] = getBezierPath(props);
  const {
    markerEnd,
    style,
    label,
    labelStyle,
    labelBgStyle,
    labelBgBorderRadius,
  } = props;
  return (
    <BaseEdge
      path={path}
      markerEnd={markerEnd}
      style={style}
      label={label}
      labelX={x + Number(props.data?.dx ?? 0)}
      labelY={y + Number(props.data?.dy ?? 0)}
      labelStyle={labelStyle}
      labelBgStyle={labelBgStyle}
      labelBgBorderRadius={labelBgBorderRadius}
    />
  );
}
const edgeTypes = { relation: Relation };
const types = { argument: Card };
const fit = { padding: "22px" as const, maxZoom: 1.12 };
export function Canvas({
  p,
  selected,
  select,
  commit,
  add,
  arrange,
  dark,
  onEdge,
}: {
  p: Project;
  selected?: string;
  select: (id?: string) => void;
  commit: (p: Project) => void;
  add: () => void;
  arrange: () => void;
  dark: boolean;
  onEdge: (edge: Project["edges"][number]) => void;
}) {
  const [outline, list] = useState(false);
  const [hand, setHand] = useState(false),
    [zoom, setZoom] = useState(1);
  const flow = useRef<ReactFlowInstance | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const [expanded, expand] = useState(p.nodes.length <= 12);
  const [focus, setFocus] = useState(false);
  const [folded, fold] = useState<string[]>([]);
  const radial = radialStar(p);
  const horizontal = ["process", "dependency", "timeline"].includes(
    p.overview?.strategy ?? "",
  );
  const visible = new Set(
    (expanded
      ? p.nodes
      : [...p.nodes]
          .sort(
            (a, b) =>
              Number(!!b.featured) - Number(!!a.featured) ||
              Number(b.importance === "high") - Number(a.importance === "high"),
          )
          .slice(0, 9)
    ).map((n) => n.id),
  );
  if (focus && selected) {
    visible.clear();
    for (const e of p.edges)
      if (e.source === selected || e.target === selected) {
        visible.add(e.source);
        visible.add(e.target);
      }
  } else
    for (const id of folded) {
      const queue = [id],
        seen = new Set(queue);
      for (const v of queue)
        for (const e of p.edges)
          if (
            e.source === v &&
            !seen.has(e.target) &&
            e.target !== p.nodes[0].id
          ) {
            queue.push(e.target);
            seen.add(e.target);
            visible.delete(e.target);
          }
    }
  if (selected) visible.add(selected);
  const compact = zoom < 0.52;
  const model = () =>
    p.nodes.map((n) => ({
      id: n.id,
      type: "argument",
      hidden: !visible.has(n.id),
      data: {
        radial: radial && n === p.nodes[0],
        horizontal,
        compact,
        ...n,
        active: n.id === selected,
        side:
          radial && n !== p.nodes[0]
            ? n.x < p.nodes[0].x
              ? Position.Right
              : Position.Left
            : undefined,
      },
      position: { x: n.x, y: n.y },
      ...dimensions(n),
      ariaLabel: n.text,
    }));
  const [nodes, setNodes, change] = useNodesState<Node>(model());
  useEffect(
    () => setNodes(model()),
    [p, selected, expanded, focus, folded, compact],
  );
  useEffect(() => {
    const frame = requestAnimationFrame(() => flow.current?.fitView(fit));
    return () => cancelAnimationFrame(frame);
  }, [expanded, focus, folded, focus ? selected : null]);
  useEffect(() => {
    const observer = new ResizeObserver(() => flow.current?.fitView(fit));
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);
  // Try nearby points along the connection, leaving space for visible cards and prior labels.
  const boxes = nodes
    .filter((n) => !n.hidden)
    .map((n) => ({ ...n.position, width: n.width!, height: n.height! }));
  const positions = new Map(nodes.map((n) => [n.id, n]));
  function placeLabel(e: Project["edges"][number]) {
    if (!e.label || compact || !visible.has(e.source) || !visible.has(e.target))
      return;
    const a = positions.get(e.source),
      b = positions.get(e.target);
    if (!a || !b) return;
    const across = horizontal || radial;
    const right = !radial || a.position.x < b.position.x;
    const sx = a.position.x + (across ? (right ? a.width! : 0) : a.width! / 2),
      tx = b.position.x + (across ? (right ? 0 : b.width!) : b.width! / 2);
    const sy = a.position.y + (across ? a.height! / 2 : a.height!),
      ty = b.position.y + (across ? b.height! / 2 : 0);
    const width = 20 + e.label.length * 7.5,
      height = 28;
    for (const t of [0, 0.15, -0.15, 0.28, -0.28, 0.38, -0.38]) {
      const dx = (tx - sx) * t,
        dy = (ty - sy) * t;
      const x = (sx + tx - width) / 2 + dx,
        y = (sy + ty - height) / 2 + dy;
      if (
        boxes.some(
          (r) =>
            x < r.x + r.width &&
            x + width > r.x &&
            y < r.y + r.height &&
            y + height > r.y,
        )
      )
        continue;
      boxes.push({ x, y, width, height });
      return { dx, dy };
    }
  }
  const edges = p.edges.map((e) => {
    const placement = placeLabel(e);
    const color =
      colors[categoryIndex(p.nodes.find((n) => n.id === e.target)!.type)];
    return {
      ...e,
      hidden: !visible.has(e.source) || !visible.has(e.target),
      type: "relation",
      data: placement,
      ariaLabel: e.label,
      label: placement ? e.label : undefined,
      labelStyle: {
        fill: dark ? "#f1f5f9" : "#253240",
        fontWeight: 600,
        fontSize: 12,
      },
      labelBgStyle: { fill: dark ? "#202830" : "#fff" },
      labelBgBorderRadius: 5,
      sourceHandle:
        radial && e.source === p.nodes[0].id
          ? p.nodes.find((n) => n.id === e.target)!.x < p.nodes[0].x
            ? Position.Left
            : Position.Right
          : undefined,
      id: e.source + ">" + e.target,
      style: { stroke: color, strokeWidth: 1.9 },
      markerEnd: { type: MarkerType.ArrowClosed, color, width: 14, height: 14 },
    };
  });
  return (
    <section className="canvas">
      <div className="tools floating row">
        <button
          title="Select"
          aria-pressed={!hand}
          onClick={() => setHand(false)}
        >
          <MousePointer2 />
        </button>
        <button title="Pan" aria-pressed={hand} onClick={() => setHand(true)}>
          <Hand />
        </button>
        <i />
        <button onClick={add} title="Add node">
          <Plus />
          Add node
        </button>
        <i />
        <button onClick={arrange} title="Auto layout">
          <Workflow />
          Auto layout
        </button>
      </div>
      {p.overview && (
        <div className="floating branch row">
          <button
            disabled={!selected && !focus}
            aria-pressed={focus}
            onClick={() => setFocus(!focus)}
          >
            {focus ? "Exit focus" : "Focus"}
          </button>
          {selected && p.edges.some((e) => e.source === selected) && (
            <button
              onClick={() => {
                setFocus(false);
                fold(
                  folded.includes(selected)
                    ? folded.filter((x) => x !== selected)
                    : [...folded, selected],
                );
              }}
            >
              {folded.includes(selected) ? "Expand branch" : "Collapse branch"}
            </button>
          )}
          {p.nodes.length > 9 || folded.length || focus ? (
            <button
              onClick={() => {
                setFocus(false);
                fold([]);
                expand(!expanded || !!folded.length);
              }}
            >
              {expanded && !folded.length ? "Overview" : "Show all"} ·{" "}
              {visible.size}/{p.nodes.length}
            </button>
          ) : (
            <small>{visible.size} concepts</small>
          )}
        </div>
      )}
      <button
        className="view floating"
        title={outline ? "Show canvas" : "Show outline"}
        onClick={() => list(!outline)}
      >
        {outline ? <Workflow /> : <List />}
        {outline ? "Canvas" : "Outline"}
      </button>
      {outline && (
        <div className="outline-list">
          {p.nodes.map((n) => (
            <button
              key={n.id}
              aria-pressed={selected === n.id}
              onClick={() => select(n.id)}
            >
              <Badge type={n.type} />
              {n.title && <strong>{n.title}</strong>}
              {n.text}
            </button>
          ))}
        </div>
      )}
      <div
        className="area"
        ref={area}
        style={{ visibility: outline ? "hidden" : "visible" }}
      >
        <ReactFlow<Node>
          nodes={nodes}
          edges={edges}
          nodeTypes={types}
          edgeTypes={edgeTypes}
          onNodesChange={change}
          fitView
          fitViewOptions={fit}
          minZoom={0.05}
          maxZoom={2}
          onInit={(f) => (flow.current = f)}
          onMove={(_, v) => setZoom(v.zoom)}
          onEdgeClick={(_, edge) => {
            const e = p.edges.find(
              (e) => e.source === edge.source && e.target === edge.target,
            );
            if (e) onEdge(e);
          }}
          onNodeClick={(_, n) => select(n.id)}
          onPaneClick={() => {
            setFocus(false);
            select();
          }}
          nodesDraggable={!hand}
          nodesConnectable={!hand}
          deleteKeyCode={null}
          onNodeDragStop={(_, n) =>
            commit({
              ...p,
              nodes: p.nodes.map((a) =>
                a.id === n.id ? { ...a, ...n.position } : a,
              ),
            })
          }
          onConnect={({ source, target }) => {
            if (
              source !== target &&
              !p.edges.some((e) => e.source === source && e.target === target)
            )
              commit({ ...p, edges: [...p.edges, { source, target }] });
          }}
        >
          <Background
            gap={21}
            size={1.25}
            color={dark ? "#40474e" : "#d6dcd9"}
          />
        </ReactFlow>
      </div>
      {!outline && (
        <div className="zoom row floating">
          <button title="Zoom out" onClick={() => flow.current?.zoomOut()}>
            <Minus />
          </button>
          <button onClick={() => flow.current?.zoomTo(1)}>
            {Math.round(zoom * 100)}%
          </button>
          <button title="Zoom in" onClick={() => flow.current?.zoomIn()}>
            <Plus />
          </button>
          <i />
          <button title="Fit view" onClick={() => flow.current?.fitView(fit)}>
            <Maximize />
          </button>
        </div>
      )}
      {!p.overview && (
        <small className="counts">
          {p.nodes.length} nodes · {p.edges.length} connections
        </small>
      )}
    </section>
  );
}
