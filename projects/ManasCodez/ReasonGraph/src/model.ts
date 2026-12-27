import { category, overview } from "./ai/schema";
import { block, normalizeMeasurements } from "./ai/source";
import { z } from "zod";
import ELK from "elkjs/lib/elk.bundled.js";

export const kinds = [
  "Main claim",
  "Support",
  "Objection",
  "Evidence",
  "Assumption",
  "Method",
  "Finding",
  "Profile",
  "Experience",
  "Education",
  "Projects",
  "Skills",
  "Certifications",
  "Contributions",
  "Achievements",
] as const;
const audit = {
  refs: z.array(z.number().int().positive()).optional(),
  inferred: z.boolean().optional(),
  review: z.string().max(40).optional(),
  issue: z.string().max(500).optional(),
};
const argument = z.object({
  id: z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/),
  type: category,
  ...audit,
  metrics: z.array(z.string().max(100)).optional(),
  title: z.string().max(120).optional(),
  description: z.string().max(1200).optional(),
  importance: z.string().optional(),
  featured: z.boolean().optional(),
  text: z.string().trim().min(1).max(500),
  quote: z.string().max(3000).default(""),
  origin: z
    .enum(["Source", "Manual", "AI suggestion", "Source excerpt"])
    .default("Source"),
  x: z.number().finite().default(0),
  y: z.number().finite().default(0),
});
export const graph = z
  .object({
    nodes: z.array(argument).min(1).max(300),
    edges: z
      .array(
        z.object({
          source: z.string(),
          target: z.string(),
          ...audit,
          label: category.optional(),
          explanation: z.string().max(350).optional(),
        }),
      )
      .max(1200),
  })
  .superRefine(({ nodes, edges }, ctx) => {
    const ids = new Set(nodes.map((n) => n.id)),
      seen = new Set();
    if (ids.size !== nodes.length)
      ctx.addIssue({ code: "custom", message: "Duplicate argument ID" });
    for (const e of edges) {
      const key = e.source + ">" + e.target;
      if (
        !ids.has(e.source) ||
        !ids.has(e.target) ||
        e.source === e.target ||
        seen.has(key)
      )
        ctx.addIssue({ code: "custom", message: "Invalid connection" });
      seen.add(key);
    }
  });
export const project = graph
  .safeExtend({
    title: z.string().trim().min(1).max(120),
    source: z.string(),
    id: z.string(),
    updated: z.number(),
    blocks: z.array(block).optional(),
    overview: overview.optional(),
    measurementSuggestions: z
      .array(
        z.object({
          value: z
            .string()
            .max(80)
            .regex(/^\d+(?:\.\d+%?|%)$/),
          block: z.number().int().positive(),
        }),
      )
      .max(4)
      .optional(),
    componentCount: z.number().optional(),
    analysis: z
      .object({
        mode: z.enum(["Quick", "Deep"]).optional(),
        version: z.string().optional(),
        parent: z.string().optional(),
        model: z.string().max(160),
        provider: z.string().max(80),
        completed: z.number(),
        seconds: z.number().nonnegative(),
      })
      .optional(),
  })
  .refine(
    (p) =>
      p.nodes.every(
        (n) =>
          p.source.includes(n.quote) &&
          (!n.refs?.length || p.blocks?.[n.refs[0] - 1]?.text === n.quote),
      ) &&
      (!p.blocks ||
        p.blocks.every(
          (b, i) =>
            b.id === i + 1 &&
            b.start < b.end &&
            b.end <= p.source.length &&
            p.source.slice(b.start, b.end) === b.text,
        )) &&
      (!p.measurementSuggestions ||
        p.measurementSuggestions.every(({ value, block }) =>
          normalizeMeasurements(p.blocks?.[block - 1]?.text ?? "")
            .match(/\b\d+\.\d+%?|\b\d+%/g)
            ?.includes(value),
        )) &&
      [...p.nodes, ...p.edges].every(
        (e) => !e.refs || e.refs.every((r) => !!p.blocks?.[r - 1]),
      ),
    "Unmatched source quote",
  );
export type Project = z.infer<typeof project>;
export type Item = Project["nodes"][number];
export const uid = () => crypto.randomUUID();
export const width = 238,
  height = 134;
export function dimensions(n: Item) {
  if (!n.title) return { width, height };
  const lines = (s: string, chars: number) =>
    s
      .split("\n")
      .reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / chars)), 0);
  return {
    width: 258,
    height:
      98 +
      lines(n.title, 20) * 22 +
      lines(n.text, 26) * 19 +
      Math.floor(n.type.length / 19) * 18,
  };
}
export function radialStar(p: Project) {
  const root = p.nodes[0];
  return (
    (p.overview?.strategy === "radial" ||
      (!p.overview && root.type === "Profile")) &&
    p.nodes.length > 1 &&
    p.edges.length === p.nodes.length - 1 &&
    p.edges.every((e) => e.source === root.id)
  );
}
export async function layout(p: Project): Promise<Project> {
  const [root, ...items] = p.nodes;
  if (radialStar(p)) {
    const rows = Math.ceil(items.length / 2);
    const space = Math.max(...p.nodes.map((n) => dimensions(n).height)) + 26;
    return {
      ...p,
      nodes: [
        { ...root, x: 0, y: 0 },
        ...items.map((n, i) => {
          const left = i < rows;
          const count = left ? rows : items.length - rows;
          return {
            ...n,
            x: (left ? -1 : 1) * (width + (p.overview ? 235 : 112)),
            y: ((left ? i : i - rows) - (count - 1) / 2) * space,
          };
        }),
      ],
    };
  }
  const result = await new ELK().layout({
    id: "canvas",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": ["process", "timeline", "dependency"].includes(
        p.overview?.strategy ?? "",
      )
        ? "RIGHT"
        : "DOWN",
      "elk.spacing.nodeNode": "34",
      "elk.layered.spacing.nodeNodeBetweenLayers": p.overview
        ? ["process", "timeline", "dependency"].includes(p.overview.strategy)
          ? "225"
          : "138"
        : "80",
    },
    children: p.nodes.map((n) => ({ id: "node" + n.id, ...dimensions(n) })),
    edges: p.edges.map((e, i) => ({
      id: "link" + i,
      sources: ["node" + e.source],
      targets: ["node" + e.target],
    })),
  });
  const nodes = p.nodes.map((n, i) => ({
    ...n,
    x: result.children![i].x!,
    y: result.children![i].y!,
  }));
  const top = nodes.filter((n) => n.y === Math.min(...nodes.map((a) => a.y)));
  if (!p.overview && top.length === 1)
    top[0].x =
      (Math.min(...nodes.map((a) => a.x)) +
        Math.max(...nodes.map((a) => a.x))) /
      2;
  return { ...p, nodes };
}
export async function example(title: string, items: string[], updated: number) {
  const types = [0, 1, 1, 2, 3, 3, 4];
  const nodes = items.map((text, i) => ({
    id: String(i),
    type: kinds[types[i]],
    text,
    quote: text + ".",
    origin: "Source" as const,
    x: 0,
    y: 0,
  }));
  return layout({
    title,
    updated,
    id: uid(),
    source: [0, 1, 4, 2, 5, 3, 6].map((i) => nodes[i].quote).join(" "),
    nodes,
    edges: [0, 0, 0, 1, 2, 3].map((parent, i) => ({
      source: String(parent),
      target: String(i + 1),
    })),
  });
}
export const samples = () =>
  Promise.all([
    example(
      "The four-day workweek",
      [
        "Companies should adopt a four-day workweek",
        "Shorter weeks improve employee well-being",
        "Productivity can stay the same or increase",
        "Fewer working days may hurt customer service",
        "Employees reported less stress and burnout",
        "Teams completed the same number of projects",
        "All teams need to follow the same schedule",
      ],
      3,
    ),
    example(
      "AI in education",
      [
        "Schools should teach students to use AI",
        "Tutors can adapt to individual needs",
        "Students can practice independently",
        "Answers can contain errors",
        "A tutor simplified a difficult passage",
        "Students asked for extra exercises",
        "Students trust answers without checking",
      ],
      2,
    ),
    example(
      "Urban green spaces",
      [
        "Cities should invest in more public parks",
        "Trees can cool busy streets",
        "Parks encourage physical activity",
        "New parks can be expensive",
        "Shaded streets felt cooler in summer",
        "Residents used the new running paths",
        "The city must purchase new land",
      ],
      1,
    ),
  ]);
