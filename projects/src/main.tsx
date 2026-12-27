import { useState, useEffect, useRef, type ReactNode } from "react";
import { components } from "./ai/checks";
import { createRoot } from "react-dom/client";
import Dexie from "dexie";
import {
  PanelLeft,
  Plus,
  Network,
  Sun,
  Moon,
  Undo2,
  Redo2,
  Download,
  ChevronDown,
  X,
  Trash2,
  ArrowUpRight,
  Sparkles,
  Quote,
  Settings2,
  CircleHelp,
  Check,
  FileText,
  Pencil,
  Share2,
  Link2Off,
  FolderOpen,
  PanelRight,
  ArrowDown,
  ArrowUp,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@xyflow/react/dist/style.css";
import "./style.css";
import { Canvas, Badge, icons } from "./Canvas";
import {
  type Project,
  type Item,
  kinds,
  dimensions,
  uid,
  samples,
  layout,
  project,
} from "./model";
import { analyze, version as pipelineVersion } from "./ai/orchestrator";
import { provider as createProvider } from "./ai/providers";
import { defaults, category } from "./ai/schema";
import { categoryIndex } from "./Canvas";
import { suggestion, readFile, save, providers } from "./services";
const db = new Dexie("ReasonGraph");
db.version(1).stores({ maps: "id,updated" });
const table = db.table<Project, string>("maps");
const narrow = () => window.innerWidth < 1024;
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <div className="row justify-between mb-5">
        <h2>{title}</h2>
        <button title="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function AnalysisProgress({
  message,
  model,
  deep,
}: {
  message: string;
  model: string;
  deep: boolean;
}) {
  const stage = message.split(" · ")[0];
  const [visited, setVisited] = useState<string[]>([]);
  useEffect(() => {
    if (
      /^(Reading document|Understand|Extract|Check measurements|Discover|Synthesize|Write cards|Verify|Validate|Arranging)/.test(
        stage,
      )
    )
      setVisited((prev) => (prev.at(-1) === stage ? prev : [...prev, stage]));
  }, [stage]);
  const remaining = deep
    ? [
        "Understand document",
        "Extract concepts",
        "Discover relationships",
        "Synthesize global graph",
        "Write cards",
        "Verify against source",
        "Validate graph",
        "Arranging the new map…",
      ]
    : ["Discover relationships", "Validate graph", "Arranging the new map…"];
  const steps = [
    ...visited,
    ...remaining.filter((label) => !visited.includes(label)),
  ];
  const active = visited.length - 1;
  const [elapsed, tick] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const interval = setInterval(
      () => tick(Math.floor((performance.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(interval);
  }, []);
  return (
    <div className="stack py-4" role="status">
      <strong>{message}</strong>
      {active >= 0 && (
        <ol>
          {steps.map((label, i) => (
            <li key={i} className={i === active ? "accent" : "muted"}>
              {i < active ? "✓" : i === active ? "●" : "○"} {label}
            </li>
          ))}
        </ol>
      )}
      <progress className="w-full" aria-label="Analysis progress" />
      <p>
        {model} · {deep ? "Deep" : "Quick"} · {elapsed}s elapsed
      </p>
    </div>
  );
}
function App() {
  const pending = useRef<
    | {
        input: string;
        model: string;
        provider: number;
        mode: string;
        stages: Map<string, string>;
      }
    | undefined
  >(undefined);
  const [options, configure] = useState(defaults);
  const [relationLabel, setRelationLabel] = useState("");
  const [edge, inspect] = useState<Project["edges"][number]>();
  const [reference, viewRef] = useState<number>();
  const [parent, reanalyze] = useState<string>();
  const [cardTitle, changeTitle] = useState("");
  const [maps, setMaps] = useState<Project[]>([]),
    [p, set] = useState<Project>(),
    [id, select] = useState<string>(),
    [side, toggle] = useState(!narrow()),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [version, refresh] = useState(0);
  const [alternative, suggest] = useState("");
  const [modal, show] = useState(""),
    [error, report] = useState(""),
    [busy, status] = useState(""),
    [saved, mark] = useState("Saving…");
  const [provider, choose] = useState(1),
    [models, setModels] = useState(providers.map((a) => a.model)),
    [key, secret] = useState("");
  const [autoLocal, setAutoLocal] = useState(true);
  const [fileName, setFileName] = useState("");
  const [title, name] = useState(""),
    [source, write] = useState(""),
    [text, edit] = useState(""),
    [type, kind] = useState<Item["type"]>("Support");
  const undo = useRef<Project[]>([]),
    redo = useRef<Project[]>([]),
    controller = useRef<AbortController | null>(null);
  const node = p?.nodes.find((a) => a.id === id);
  const [opened, setOpened] = useState("Saved map");
  function open(q: Project, reason = "Saved map") {
    setOpened(reason);
    viewRef(undefined);
    inspect(undefined);
    set(q);
    select(narrow() ? undefined : q.nodes[0].id);
    if (narrow()) toggle(false);
    undo.current = [];
    redo.current = [];
    show("");
    localStorage.last = q.id;
  }
  useEffect(() => {
    (async () => {
      let list: Project[];
      try {
        list = await table.orderBy("updated").reverse().toArray();
        if (!list.length) {
          list = await samples();
          await table.bulkPut(list);
        }
      } catch {
        list = await samples();
        mark("Storage unavailable");
      }
      setMaps(list);
      open(list.find((a) => a.id === localStorage.last) || list[0]);
    })();
  }, []);
  useEffect(() => {
    if (!p) return;
    setMaps((list) => [p, ...list.filter((a) => a.id !== p.id)]);
    mark("Saving…");
    let alive = true;
    table
      .put(p)
      .then(() => alive && mark("Saved locally"))
      .catch(() => alive && mark("Save failed · export a copy"));
    return () => {
      alive = false;
    };
  }, [p]);
  function commit(q: Project) {
    if (p) undo.current = [...undo.current.slice(-49), p];
    redo.current = [];
    const edited = new Set(
      q.nodes
        .filter((n) => {
          const old = p?.nodes.find((a) => a.id === n.id);
          return (
            old &&
            (old.title !== n.title ||
              old.text !== n.text ||
              old.type !== n.type)
          );
        })
        .map((n) => n.id),
    );
    const edges = edited.size
      ? q.edges.map((e) =>
          edited.has(e.source) || edited.has(e.target)
            ? {
                ...e,
                review: "Needs review",
                issue: "A connected card was edited. Check this relationship.",
              }
            : e,
        )
      : q.edges;
    set({
      ...q,
      edges,
      componentCount: q.overview
        ? components(
            q.nodes.map((n) => n.id),
            edges,
          ).length
        : undefined,
      updated: Date.now(),
    });
  }
  function history(back: boolean) {
    const [a, b] = back ? [undo, redo] : [redo, undo],
      q = a.current.pop();
    if (q && p) {
      b.current.push(p);
      set(q);
    }
  }
  useEffect(() => {
    function press(e: KeyboardEvent) {
      if (modal) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        history(!e.shiftKey);
      }
      if (e.key === "Escape") {
        select(undefined);
        if (narrow()) toggle(false);
      }
      if (e.key === "Enter") {
        const item = (e.target as HTMLElement).closest(".react-flow__node");
        if (item) select(item.getAttribute("data-id") || undefined);
      }
    }
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  if (!p) return <p className="m-8">Opening ReasonGraph…</p>;
  const current = p;
  function dialog(m: string) {
    report("");
    suggest("");
    show(m);
  }
  function close() {
    pending.current = undefined;
    controller.current?.abort();
    controller.current = null;
    status("");
    dialog("");
  }
  async function run(fn: (signal: AbortSignal) => Promise<void>) {
    const control = new AbortController();
    controller.current = control;
    report("");
    status("Working…");
    try {
      await fn(control.signal);
      if (!control.signal.aborted && modal !== "Suggest rewording") close();
    } catch (e) {
      if (!control.signal.aborted) {
        status("");
        report(
          e instanceof Error ? e.message : "Unable to complete this action",
        );
      }
    }
  }
  function add(t: string, k: Item["type"], ai = false) {
    const n = {
      id: uid(),
      type: k,
      text: t.trim(),
      quote: "",
      origin: ai ? ("AI suggestion" as const) : ("Manual" as const),
      x: node?.x || 0,
      y: node ? node.y + dimensions(node).height + 80 : 214,
    };
    while (
      current.nodes.some(
        (a) =>
          Math.abs(a.x - n.x) < 270 &&
          n.y < a.y + dimensions(a).height + 22 &&
          a.y < n.y + 156,
      )
    )
      n.x += 272;
    commit({
      ...current,
      nodes: [...current.nodes, n],
      edges: node
        ? [...current.edges, { source: node.id, target: n.id }]
        : current.edges,
    });
    select(n.id);
    refresh((v) => v + 1);
    close();
  }
  function uniqueTitle(value: string) {
    const base = value.trim().slice(0, 120) || "Untitled map";
    const taken = new Set(maps.map((m) => m.title.toLowerCase()));
    let next = base;
    for (let n = 2; taken.has(next.toLowerCase()); n++) {
      const suffix = " (" + n + ")";
      next = base.slice(0, 120 - suffix.length) + suffix;
    }
    return next;
  }
  function createMap(
    input: string,
    requestedTitle: string,
    resume = false,
    parentId = parent,
  ) {
    const stages =
      (resume && pending.current?.stages) || new Map<string, string>();
    pending.current = {
      input,
      model: models[provider],
      provider,
      mode: options.mode,
      stages,
    };
    return run(async (signal) => {
      const start = performance.now();
      const progress = (s: string) => {
        if (!signal.aborted) status(s);
      };
      const g = await analyze(
        input,
        createProvider(provider, models[provider], key, progress),
        signal,
        progress,
        options,
        provider === 0,
        stages,
      );
      signal.throwIfAborted();
      status("Arranging the new map…");
      const q = await layout(
        project.parse({
          analysis: {
            version: pipelineVersion,
            mode: options.mode,
            parent: parentId || undefined,
            model: models[provider],
            provider: providers[provider].label,
            completed: Date.now(),
            seconds: Math.round((performance.now() - start) / 100) / 10,
          },
          ...g,
          title: uniqueTitle(requestedTitle),
          source: input,
          id: uid(),
          updated: Date.now(),
        }),
      );
      if (!signal.aborted)
        open(
          project.parse({
            ...q,
            analysis: {
              ...q.analysis,
              completed: Date.now(),
              seconds: Math.round((performance.now() - start) / 100) / 10,
            },
          }),
          parentId ? "Reanalyzed document" : "New analysis",
        );
    });
  }
  function newMap() {
    reanalyze(undefined);
    setFileName("");
    name("");
    write("");
    dialog("New map");
  }
  const ai = (signal: AbortSignal, input: string, rephrase = false) =>
    suggestion(
      provider,
      models[provider],
      key,
      input,
      signal,
      (s) => {
        if (!signal.aborted) status(s);
      },
      rephrase,
    );
  function showEdge(e: Project["edges"][number]) {
    inspect(e);
    setRelationLabel(e.label ?? "");
    dialog("Relationship");
  }
  function see(r?: number) {
    viewRef(r);
    dialog("Source document");
  }
  function cites(refs?: number[]) {
    return refs?.map((r) => {
      const b = current.blocks?.[r - 1];
      return (
        b && (
          <button key={r} className="link" onClick={() => see(r)}>
            Passage {r}
            {b.page ? " · p. " + b.page : ""} <ArrowUpRight />
          </button>
        )
      );
    });
  }
  const connections = p.edges.filter((e) => e.source === id || e.target === id);
  const block = reference ? p.blocks?.[reference - 1] : undefined;
  const highlighted = block?.text ?? node?.quote;
  const pos =
    block?.start ?? (highlighted ? p.source.indexOf(highlighted) : -1);
  const settings = (
    <div className="stack">
      <label>
        AI provider
        <select value={provider} onChange={(e) => choose(+e.target.value)}>
          {providers.map((a, i) => (
            <option key={i} value={i}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <p>{providers[provider].hint}</p>
      {provider > 0 && (
        <label>
          Model
          <input
            value={models[provider]}
            onChange={(e) =>
              setModels(
                models.map((m, i) => (i === provider ? e.target.value : m)),
              )
            }
          />
        </label>
      )}
      {provider === 2 && (
        <label>
          Gemini API key
          <input
            autoComplete="off"
            type="password"
            value={key}
            onChange={(e) => secret(e.target.value)}
          />
        </label>
      )}
    </div>
  );
  return (
    <main className={dark ? "dark" : ""}>
      {side && (
        <>
          <div className="shade" onClick={() => toggle(false)} />
          <aside className="sidebar">
            <div className="brand row">
              <img width="32" src="./logo.svg" />
              ReasonGraph
              <button
                className="mobile ml-auto"
                title="Close projects"
                onClick={() => toggle(false)}
              >
                <X />
              </button>
            </div>
            <button className="primary wide" onClick={newMap}>
              <Plus />
              New map
            </button>
            <div className="row sectionLabel">
              <FolderOpen size={16} />
              My maps
            </div>
            <nav className="flex-1 overflow-auto">
              {maps.map((m) => (
                <button
                  title={m.title}
                  className={p.id === m.id ? "chosen" : ""}
                  key={m.id}
                  onClick={() => {
                    if (m.id !== p.id) open(m);
                    else if (narrow()) toggle(false);
                  }}
                >
                  <Network />
                  <span className="truncate">{m.title}</span>
                </button>
              ))}
            </nav>
            <footer>
              <button onClick={() => dialog("AI settings")}>
                <Settings2 />
                AI settings
              </button>
              <button
                onClick={() => {
                  localStorage.theme = dark ? "light" : "dark";
                  theme(!dark);
                }}
              >
                {dark ? <Sun /> : <Moon />}
                {dark ? "Light" : "Dark"} mode
              </button>
              <button onClick={() => dialog("About ReasonGraph")}>
                <CircleHelp />
                Help & about
              </button>
            </footer>
          </aside>
        </>
      )}
      <div className="flex flex-col min-w-0 flex-1">
        <header className="row">
          <button title="Projects" onClick={() => toggle(!side)}>
            <PanelLeft />
          </button>
          <i />
          <button
            className="title"
            onClick={() => {
              name(p.title);
              dialog("Map settings");
            }}
          >
            <span className="truncate">{p.title}</span>
            <ChevronDown size={15} />
          </button>
          <small className="row muted saved">
            <Check size={15} />
            {saved}
          </small>
          <div className="row ml-auto actions">
            <button
              title="Undo"
              disabled={!undo.current.length}
              onClick={() => history(true)}
            >
              <Undo2 />
            </button>
            <button
              title="Redo"
              disabled={!redo.current.length}
              onClick={() => history(false)}
            >
              <Redo2 />
            </button>
            <i />
            <button title="View source" onClick={() => see()}>
              <FileText />
              <span>Source</span>
            </button>
            <button
              className="outline"
              title="Export"
              onClick={() => dialog("Export map")}
            >
              <Download />
              <span>Export</span>
            </button>
            {!node && (
              <button title="Inspect map" onClick={() => select(p.nodes[0].id)}>
                <PanelRight />
              </button>
            )}
          </div>
        </header>
        <div className="flex min-h-0 flex-1">
          <Canvas
            key={p.id + version}
            p={p}
            onEdge={showEdge}
            selected={id}
            select={select}
            dark={dark}
            commit={commit}
            add={() => {
              edit("");
              kind("Support");
              dialog("Add node");
            }}
            arrange={async () => {
              commit(await layout(p));
              refresh((v) => v + 1);
            }}
          />
          {node && (
            <aside className="details" key={node.id}>
              <div className="row justify-between">
                <h3>Node details</h3>
                <button title="Close details" onClick={() => select(undefined)}>
                  <X />
                </button>
              </div>
              <section>
                <div className="row justify-between">
                  <Badge type={node.type} />
                  <button
                    title="Edit node"
                    onClick={() => {
                      kind(node.type);
                      changeTitle(node.title ?? "");
                      edit(node.text);
                      dialog("Edit node");
                    }}
                  >
                    <Pencil size={16} />
                  </button>
                </div>
                <h2>{node.title || node.text}</h2>
                {node.title && <p className="mt-2">{node.text}</p>}
                {node.metrics?.length ? (
                  <p>{node.metrics.join(" · ")}</p>
                ) : null}
                {node.description && node.description !== node.text && (
                  <p className="mt-2">{node.description}</p>
                )}
                {node.review && (
                  <p className="mt-2">
                    {node.inferred ? "Inferred · " : ""}
                    {node.review}
                  </p>
                )}
                {node.issue && <p role="alert">{node.issue}</p>}
                {node.origin !== "Source" && (
                  <small className="muted">{node.origin}</small>
                )}
              </section>
              {!p.analysis && <small className="muted">{opened}</small>}
              {p.analysis && (
                <p className="analysis-info">
                  {opened} · {p.analysis.mode} · {p.analysis.model} ·{" "}
                  {p.analysis.seconds}s<br />
                  {new Date(p.analysis.completed).toLocaleString()}
                </p>
              )}
              {p.overview && (
                <details className="mt-3">
                  <summary>Document overview</summary>
                  <strong>{p.overview.subject}</strong>
                  <p>
                    {p.overview.documentType} · {p.overview.strategy}
                  </p>
                  <p>{p.overview.purpose}</p>
                  <p>{p.overview.contribution}</p>
                  <p>Audience · {p.overview.audience}</p>
                  <p>{p.overview.themes.join(" · ")}</p>
                  {(p.componentCount ?? 1) > 1 && (
                    <p>
                      {p.componentCount} separate groups. Inspect the
                      connections before merging.
                    </p>
                  )}
                </details>
              )}
              {!!p.measurementSuggestions?.length && (
                <details className="mt-3">
                  <summary>
                    Measurements to check · {p.measurementSuggestions.length}
                  </summary>
                  <p>
                    AI suggestions for the whole document. Open a passage to
                    check what each number measures.
                  </p>
                  {p.measurementSuggestions.map(({ value, block }) => (
                    <button
                      className="link"
                      key={value}
                      onClick={() => see(block)}
                    >
                      {value} · Passage {block} <ArrowUpRight />
                    </button>
                  ))}
                </details>
              )}
              {node.quote && (
                <section>
                  <h4>
                    <Quote />
                    Source passage
                  </h4>
                  <blockquote>“{node.quote}”</blockquote>
                  {cites(node.refs?.slice(1))}
                  <button className="link" onClick={() => see(node.refs?.[0])}>
                    View in source <ArrowUpRight />
                  </button>
                </section>
              )}
              <section>
                <h4>
                  Connections <small>{connections.length}</small>
                </h4>
                {connections.map((e) => {
                  const out = e.source === id,
                    a = p.nodes.find(
                      (n) => n.id === (out ? e.target : e.source),
                    )!,
                    i = categoryIndex(a.type),
                    Icon = icons[i];
                  return (
                    <div
                      className="row connection"
                      key={e.source + ">" + e.target}
                    >
                      <button
                        className="flex-1 min-w-0"
                        onClick={() => select(a.id)}
                      >
                        <span className={"symbol k" + i}>
                          <Icon size={15} />
                        </span>
                        <span className="line-clamp-2">
                          {a.title || a.text}
                        </span>
                        {out ? <ArrowDown size={14} /> : <ArrowUp size={14} />}
                      </button>
                      <button
                        title="Inspect relationship"
                        onClick={() => showEdge(e)}
                      >
                        <ArrowUpRight size={14} />
                      </button>
                      <button
                        title="Disconnect"
                        onClick={() =>
                          commit({
                            ...p,
                            edges: p.edges.filter((x) => x !== e),
                          })
                        }
                      >
                        <Link2Off size={14} />
                      </button>
                    </div>
                  );
                })}
                {!connections.length && (
                  <p>Drag between card handles to connect nodes.</p>
                )}
              </section>
              <button
                className="outline wide accent"
                onClick={() => dialog("Challenge claim")}
              >
                <Sparkles />
                Challenge claim
              </button>
              <button
                className="wide accent mt-2"
                onClick={() => dialog("Suggest rewording")}
              >
                Suggest rewording
              </button>
              <button
                className="wide muted mt-2"
                disabled={p.nodes.length === 1}
                onClick={() => dialog("Delete node")}
              >
                <Trash2 />
                Delete node
              </button>
            </aside>
          )}
        </div>
      </div>
      {modal && (
        <Modal title={modal} close={close}>
          {modal === "New map" && busy && (
            <AnalysisProgress
              deep={options.mode === "Deep"}
              message={busy}
              model={
                busy === "Reading…"
                  ? "Reading file"
                  : providers[provider].label + " · " + models[provider]
              }
            />
          )}
          <fieldset
            disabled={!!busy}
            className="stack"
            style={
              busy && modal === "New map" ? { display: "none" } : undefined
            }
          >
            {modal === "New map" && (
              <>
                <label>
                  Map title
                  <input
                    placeholder="Untitled map"
                    maxLength={120}
                    value={title}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <label>
                  Paste text or review extracted text
                  <textarea
                    rows={5}
                    value={source}
                    onChange={(e) => write(e.target.value)}
                    placeholder="Paste your document here…"
                  />
                </label>
                {settings}
                <label>
                  Analysis mode
                  <select
                    value={options.mode}
                    onChange={(e) =>
                      configure({
                        ...options,
                        mode: e.target.value as "Quick" | "Deep",
                      })
                    }
                  >
                    <option>Quick</option>
                    <option>Deep</option>
                  </select>
                </label>
                <p>
                  {options.mode === "Deep"
                    ? "Separate source review and detailed cards. Uses more model requests."
                    : "Concepts and relationships with structural checks. No independent review."}
                </p>
                {provider === 1 && (
                  <label className="row">
                    <input
                      type="checkbox"
                      className="auto-local"
                      checked={autoLocal}
                      onChange={(e) => setAutoLocal(e.target.checked)}
                    />
                    Analyze PDFs and DOCX files automatically with Ollama
                  </label>
                )}
                <div>
                  <label htmlFor="map-file">
                    Choose a PDF, DOCX, TXT, Markdown or saved map JSON
                  </label>
                  <input
                    id="map-file"
                    aria-label="Import file"
                    type="file"
                    accept=".txt,.md,.pdf,.docx,.json"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      e.target.value = "";
                      report("");
                      status("Reading…");
                      const c = new AbortController();
                      controller.current = c;
                      let data: string;
                      try {
                        data = await readFile(f);
                        if (c.signal.aborted) return;
                        reanalyze(undefined);
                        pending.current = undefined;
                        if (/\.json$/i.test(f.name)) {
                          const restored = project.parse(JSON.parse(data));
                          open(
                            {
                              ...restored,
                              title: uniqueTitle(restored.title),
                              id: uid(),
                              updated: Date.now(),
                            },
                            "Imported JSON",
                          );
                          return;
                        }
                      } catch {
                        if (!c.signal.aborted)
                          report(
                            /\.docx$/i.test(f.name)
                              ? "Cannot read this Word document. Choose a valid, unprotected DOCX file."
                              : "Choose a readable PDF, DOCX, TXT, Markdown or ReasonGraph JSON file.",
                          );
                        return;
                      } finally {
                        if (!c.signal.aborted) status("");
                      }
                      const next = uniqueTitle(
                        !title.trim() || title === fileName ? f.name : title,
                      );
                      setFileName(uniqueTitle(f.name));
                      name(next);
                      write(data);
                      if (!data.trim()) {
                        report("No readable text found.");
                        return;
                      }
                      if (
                        provider === 1 &&
                        autoLocal &&
                        /\.(pdf|docx)$/i.test(f.name)
                      )
                        await createMap(data, next, false, "");
                    }}
                  />
                  <p>
                    {fileName
                      ? "Loaded " +
                        fileName +
                        " · " +
                        source.length.toLocaleString() +
                        " characters. "
                      : ""}
                    {provider === 1 && autoLocal
                      ? "Choosing a PDF or DOCX starts a new analysis."
                      : "Review the text, then select Analyze document."}{" "}
                    JSON restores a saved map.
                  </p>
                </div>
                {source.trim() && maps.some((m) => m.source === source) && (
                  <p>
                    This document is already in My maps. A fresh analysis will
                    create “{uniqueTitle(title)}” and keep your existing maps.
                  </p>
                )}
                <button
                  className="primary"
                  disabled={!source.trim()}
                  onClick={() => createMap(source, title)}
                >
                  <Sparkles />
                  Analyze document
                </button>
                <button
                  className="outline"
                  onClick={() =>
                    open(
                      {
                        id: uid(),
                        title: uniqueTitle(title),
                        source,
                        updated: Date.now(),
                        nodes: [
                          {
                            id: uid(),
                            text: title.trim() || "New claim",
                            type: "Main claim",
                            origin: "Manual",
                            quote: "",
                            x: 0,
                            y: 0,
                          },
                        ],
                        edges: [],
                      },
                      "Manual map",
                    )
                  }
                >
                  Start manually
                </button>
              </>
            )}
            {modal === "AI settings" && (
              <>
                {settings}
                <button className="primary" onClick={close}>
                  Done
                </button>
              </>
            )}
            {modal === "Suggest rewording" && node && (
              <>
                <p>Original statement</p>
                <blockquote>{node.text}</blockquote>
                {alternative ? (
                  <>
                    <p>AI suggestion</p>
                    <blockquote>{alternative}</blockquote>
                    <button
                      className="primary"
                      onClick={() => {
                        commit({
                          ...p,
                          nodes: p.nodes.map((n) =>
                            n.id === id
                              ? {
                                  ...n,
                                  text: alternative,
                                  metrics: undefined,
                                  review: "Edited",
                                  issue: undefined,
                                  description: undefined,
                                  origin: "AI suggestion",
                                }
                              : n,
                          ),
                        });
                        close();
                      }}
                    >
                      Replace statement
                    </button>
                    <button onClick={close}>Keep original</button>
                  </>
                ) : (
                  <>
                    {settings}
                    <button
                      className="primary"
                      onClick={() =>
                        run(async (signal) => {
                          const g = await ai(signal, node.text, true);
                          if (!signal.aborted) {
                            suggest(g.text);
                            status("");
                          }
                        })
                      }
                    >
                      Preview suggestion
                    </button>
                  </>
                )}
              </>
            )}
            {modal === "Challenge claim" && node && (
              <>
                <p>
                  Generate a separate objection to “{node.text}”. Only this
                  statement is sent.
                </p>
                {settings}
                <button
                  className="primary"
                  onClick={() =>
                    run(async (signal) => {
                      const g = await ai(signal, node.text);
                      if (!signal.aborted) add(g.text, "Objection", true);
                    })
                  }
                >
                  Generate objection
                </button>
              </>
            )}
            {modal === "Relationship" && edge && (
              <>
                <h3>
                  {[edge.source, edge.target]
                    .map((k) => p.nodes.find((n) => n.id === k))
                    .map((n) => n?.title || n?.text)
                    .join(" → ")}
                </h3>
                <strong>{edge.label || "Connected"}</strong>
                <p>{edge.explanation}</p>
                <p>
                  {edge.inferred ? "Inferred · " : ""}
                  {edge.review ?? "Unreviewed"}
                </p>
                {edge.issue && <p role="alert">{edge.issue}</p>}
                {cites(edge.refs)}
                <label>
                  Relationship label
                  <input
                    maxLength={38}
                    value={relationLabel}
                    onChange={(e) => setRelationLabel(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  onClick={() => {
                    const v = relationLabel.trim();
                    if (v !== (edge.label ?? "")) {
                      if (!category.safeParse(v).success) {
                        report(
                          "Use a short relationship label with letters, numbers or spaces.",
                        );
                        return;
                      }
                      const updated = {
                        ...edge,
                        label: v,
                        explanation: undefined,
                        review: "Edited",
                        issue: undefined,
                      };
                      commit({
                        ...p,
                        edges: p.edges.map((a) => (a === edge ? updated : a)),
                      });
                    }
                    close();
                  }}
                >
                  Done
                </button>
              </>
            )}
            {modal === "Map settings" && (
              <>
                {p.source && (
                  <button
                    className="primary"
                    onClick={() => {
                      reanalyze(p.id);
                      name(uniqueTitle(p.title));
                      setFileName("");
                      write(p.source);
                      dialog("New map");
                    }}
                  >
                    Reanalyze document
                  </button>
                )}
                <p>
                  Stored in this browser on {location.origin} · IndexedDB →
                  ReasonGraph → maps
                </p>
                {p.analysis && (
                  <p>
                    Original analysis{" "}
                    {p.analysis.version && "v" + p.analysis.version} ·{" "}
                    {p.analysis.provider} · {p.analysis.model} ·{" "}
                    {p.analysis.seconds}s ·{" "}
                    {new Date(p.analysis.completed).toLocaleString()}
                  </p>
                )}
                <label>
                  Map title
                  <input
                    maxLength={120}
                    value={title}
                    onChange={(e) => name(e.target.value)}
                  />
                </label>
                <button
                  className="primary"
                  disabled={!title.trim()}
                  onClick={() => {
                    commit({ ...p, title: title.trim() });
                    close();
                  }}
                >
                  Save title
                </button>
                <button
                  disabled={maps.length === 1}
                  onClick={() => dialog("Delete map")}
                >
                  Delete map
                </button>
              </>
            )}
            {modal === "Delete map" && (
              <>
                <p>Permanently remove “{p.title}” from this device?</p>
                <button
                  className="primary"
                  onClick={() =>
                    run(async () => {
                      await table.delete(p.id);
                      const rest = maps.filter((a) => a.id !== p.id);
                      setMaps(rest);
                      open(rest[0]);
                    })
                  }
                >
                  Confirm deletion
                </button>
              </>
            )}
            {modal === "Delete node" && (
              <>
                <p>Remove this node and its connections?</p>
                <button
                  className="primary"
                  onClick={() => {
                    commit({
                      ...p,
                      nodes: p.nodes.filter((n) => n.id !== id),
                      edges: p.edges.filter((e) => !connections.includes(e)),
                    });
                    select(undefined);
                    close();
                  }}
                >
                  Remove node
                </button>
              </>
            )}
            {modal === "Source document" && (
              <article className="whitespace-pre-wrap">
                {pos >= 0 && highlighted ? (
                  <>
                    {p.source.slice(0, pos)}
                    <mark
                      ref={(el) => {
                        el?.scrollIntoView({ block: "center" });
                      }}
                    >
                      {highlighted}
                    </mark>
                    {p.source.slice(pos + highlighted.length)}
                  </>
                ) : (
                  p.source || "This map has no source document."
                )}
              </article>
            )}
            {["Add node", "Edit node"].includes(modal) && (
              <>
                <label>
                  Type
                  <input
                    value={type}
                    maxLength={38}
                    list="types"
                    onChange={(e) => kind(e.target.value)}
                  />
                  <datalist id="types">
                    {Array.from(
                      new Set([...kinds, ...p.nodes.map((n) => n.type)]),
                    ).map((k) => (
                      <option value={k} key={k} />
                    ))}
                  </datalist>
                </label>
                {modal === "Edit node" && node?.title && (
                  <label>
                    Card title
                    <input
                      maxLength={120}
                      value={cardTitle}
                      onChange={(e) => changeTitle(e.target.value)}
                    />
                  </label>
                )}
                <label>
                  Statement
                  <textarea
                    autoFocus
                    rows={4}
                    maxLength={500}
                    value={text}
                    onChange={(e) => edit(e.target.value)}
                  />
                </label>
                {node && modal === "Add node" && (
                  <p>Connects to “{node.text}”.</p>
                )}
                <button
                  disabled={
                    !text.trim() ||
                    !category.safeParse(type).success ||
                    (modal === "Edit node" &&
                      !!node?.title &&
                      !cardTitle.trim())
                  }
                  className="primary"
                  onClick={() => {
                    if (modal === "Add node") add(text, type);
                    else {
                      commit({
                        ...p,
                        nodes: p.nodes.map((n) =>
                          n.id === id
                            ? {
                                ...n,
                                type,
                                text: text.trim(),
                                title: cardTitle.trim() || undefined,
                                metrics: undefined,
                                review: "Edited",
                                description: undefined,
                                issue: undefined,
                                origin:
                                  n.origin === "AI suggestion"
                                    ? n.origin
                                    : "Manual",
                              }
                            : n,
                        ),
                      });
                      close();
                    }
                  }}
                >
                  Save node
                </button>
              </>
            )}
            {modal === "Export map" && (
              <>
                <p>
                  JSON includes the source text and all edits. PNG exports the
                  full canvas.
                </p>
                {["JSON", "PNG"].map((f) => (
                  <button
                    className="outline"
                    key={f}
                    onClick={() => run(() => save(p, f, dark))}
                  >
                    <Download />
                    Download {f}
                  </button>
                ))}
              </>
            )}
            {modal === "About ReasonGraph" && (
              <>
                <p>
                  Explore an argument by selecting a card. Drag cards to move
                  them and connect bottom handles to top handles. Arrows lead
                  from a claim to its reasons or objections. Use Tab and Enter
                  to inspect cards. Use Ctrl or ⌘ Z to undo.
                </p>
                <p>
                  The three starter maps use illustrative text. Check the
                  original evidence before relying on any claim.
                </p>
                <p>
                  ReasonGraph is an open-source project built for{" "}
                  <a href="https://aossie.org/">AOSSIE</a>, an open-source
                  education and innovation organization.
                </p>
                <div className="row flex-wrap">
                  <a href="https://github.com/AOSSIE-Org">GitHub</a>
                  <a href="https://x.com/aossie_org">X</a>
                  <a href="https://discord.gg/xnmAPS7zqB">Discord</a>
                  <a href="https://aossie.org/en/support">Support AOSSIE</a>
                  <a href="./privacy.html">Privacy</a>
                  <a href="./terms.html">Terms</a>
                </div>
                <button
                  className="outline"
                  onClick={() =>
                    run(async () => {
                      if (navigator.share)
                        await navigator.share({ url: location.href });
                      else await navigator.clipboard.writeText(location.href);
                    })
                  }
                >
                  <Share2 />
                  Share app link
                </button>
              </>
            )}
          </fieldset>
          {busy && modal !== "New map" && <p role="status">{busy}</p>}
          {error && <p role="alert">{error}</p>}
          {modal === "New map" &&
            error &&
            pending.current &&
            pending.current.stages.size > 0 &&
            pending.current.input === source &&
            pending.current.mode === options.mode &&
            pending.current.provider === provider &&
            pending.current.model === models[provider] && (
              <button
                className="outline"
                onClick={() => createMap(source, title, true)}
              >
                Retry failed stage · keep completed steps
              </button>
            )}
          {busy && (
            <button className="outline" onClick={close}>
              Cancel
            </button>
          )}
        </Modal>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
