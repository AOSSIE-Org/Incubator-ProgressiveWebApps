import { z } from "zod";
import { prompts } from "./prompts";
import {
  preprocess,
  sectionBatches,
  recurringMeasurements,
  batches,
  renderBlock,
  estimate,
} from "./source";
import {
  category,
  explanationPattern,
  concept,
  overview,
  links,
  synthesis,
  cards,
  review,
  config,
  defaults,
  type Provider,
  type Settings,
  type Concept,
  type Link,
  type Overview,
} from "./schema";
import {
  checkConcept,
  restoreApproximation,
  citationHints,
  checkLink,
  checkNumbers,
  components,
  evidence,
  vague,
  readableLabel,
} from "./checks";

export const version = "2.0";
const clean = (s: string) =>
  s
    .trim()
    .replace(/^\x60{3}(?:json)?/i, "")
    .replace(/\x60{3}$/, "");
// Avoid unsupported Unicode regexes in constrained decoding. The complete
// Zod schema still runs locally for every provider, including repairs.
const localConstraints = new Set([
  "$schema",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "minLength",
  "maxLength",
  "minItems",
]);
function format(shape: z.ZodType) {
  return JSON.parse(
    JSON.stringify(z.toJSONSchema(shape), (key, value) => {
      if (key === "pattern" && value !== explanationPattern.source)
        return undefined;
      return localConstraints.has(key) ? undefined : value;
    }),
  );
}
class InvalidStageOutput extends Error {}

export function session(
  provider: Provider,
  signal: AbortSignal,
  progress: (s: string) => void,
  settings: Settings,
  small = false,
  checkpoint?: Map<string, string>,
) {
  config.parse(settings);
  // Input batching only. Keep space for the response without limiting generation.
  const budget = small ? 1946 : 4992;
  async function stage<T extends z.ZodType>(
    name: string,
    instructions: string,
    input: string,
    shape: T,
    check: (v: z.infer<T>) => void = () => {},
  ): Promise<z.infer<T>> {
    const schema = format(shape);
    const base =
      instructions +
      "\nOutput shape: " +
      JSON.stringify(schema) +
      "\nData:\n" +
      input;
    const prior = checkpoint?.get(base);
    if (prior) {
      const restored = shape.parse(JSON.parse(prior));
      check(restored);
      return restored;
    }
    let issue = "";
    for (let attempt = 0; attempt <= 2; attempt++) {
      signal.throwIfAborted();
      const prompt = (issue ? prompts.repair + " " + issue + "\n" : "") + base;
      if (estimate(prompt) > budget + 420)
        throw Error(
          name +
            ": context budget exceeded. Choose a larger model or a smaller document.",
        );
      progress(name + (attempt ? " · repair " + attempt + "/2" : ""));
      signal.throwIfAborted();
      let cancel!: () => void;
      const cancelled = new Promise<never>((_, reject) => {
        cancel = () => reject(signal.reason);
        signal.addEventListener("abort", cancel, { once: true });
      });
      let raw: string;
      try {
        raw = await Promise.race([
          cancelled,
          provider({
            stage: name,
            prompt,
            schema,
            temperature: name.startsWith("Verify") ? 0 : 0.1,
            signal,
          }),
        ]);
      } finally {
        signal.removeEventListener("abort", cancel);
      }
      signal.throwIfAborted();
      try {
        const parsed = shape.parse(JSON.parse(clean(raw)));
        check(parsed);
        checkpoint?.set(base, JSON.stringify(parsed));
        return parsed;
      } catch (err) {
        issue =
          err instanceof z.ZodError
            ? err.issues
                .slice(0, 3)
                .map((i) => i.path.join(".") + " " + i.message)
                .join(", ")
            : err instanceof SyntaxError
              ? "Invalid JSON"
              : String(err).slice(0, 450);
      }
    }
    throw new InvalidStageOutput(
      "Invalid graph at " +
        name +
        " after two repairs. " +
        issue +
        ". Try another model or shorten the input.",
    );
  }
  return { stage, budget };
}

export async function analyze(
  input: string,
  provider: Provider,
  signal: AbortSignal,
  progress: (s: string) => void,
  settings = defaults,
  small = false,
  checkpoint?: Map<string, string>,
) {
  const deep = settings.mode === "Deep";
  const { stage, budget } = session(
    provider,
    signal,
    progress,
    settings,
    small,
    checkpoint,
  );
  progress("Reading document · mapping original passages");
  const blocks = preprocess(input);
  const chunks = sectionBatches(blocks, budget - 820);
  const preview = Array.from(
    new Set([blocks[0], blocks[Math.floor(blocks.length / 2)], blocks.at(-1)!]),
  );
  const descriptors = chunks.length > 1 || deep;
  let info: Overview | undefined;
  if (descriptors) {
    const sample =
      blocks.length <= 6
        ? blocks
        : blocks.filter(
            (_, i) =>
              i < 5 ||
              i % Math.ceil(blocks.length / 10) === 0 ||
              i >= blocks.length - 3,
          );
    const overviewInput = sample.map(renderBlock).join("\n");
    info = await stage(
      "Understand document",
      prompts.overview,
      estimate(overviewInput) < budget - 300
        ? overviewInput
        : preview.map(renderBlock).join("\n"),
      overview,
    );
  }
  const registry: Concept[] = [];
  const count = small ? 4 : chunks.length > 1 ? (deep ? 6 : 4) : deep ? 10 : 7;
  const concepts = z.object({ concepts: z.array(concept).max(count) });
  const combined = z.object({ overview, concepts: concepts.shape.concepts });
  for (const [index, group] of chunks.entries()) {
    const previous = index ? chunks[index - 1].at(-1) : undefined;
    const context = info
      ? JSON.stringify({
          subject: info.subject,
          purpose: info.purpose,
          type: info.documentType,
        })
      : "";
    const request =
      context +
      (previous && estimate(previous.text) < 240
        ? "\nPrior context only (not citable): " + previous.text
        : "") +
      "\n" +
      group.map(renderBlock).join("\n");
    const validate = (v: z.infer<typeof concepts>) => {
      if (!v.concepts.length && chunks.length === 1)
        throw Error("Missing central concept");
      for (const c of v.concepts) {
        try {
          const source = evidence(c.refs, group);
          c.summary = restoreApproximation(c.summary, source);
          c.title = restoreApproximation(c.title, source);
          concept.parse(c);
          checkConcept(c, group);
        } catch (error) {
          throw Error(
            citationHints(c.title + " " + c.summary, group) +
              " Check task and units before citing. " +
              c.title +
              " (blocks " +
              c.refs.join(", ") +
              "): " +
              String(error) +
              ". Cite the precise block containing the measurement or remove the unsupported assertion.",
          );
        }
      }
    };
    const label =
      "Extract concepts · section " +
      (index + 1) +
      "/" +
      chunks.length +
      " · " +
      registry.length +
      " collected";
    const guide =
      prompts.extract +
      (index
        ? prompts.laterSection +
          registry
            .slice(0, 10)
            .map((c) => c.title)
            .join(", ")
            .slice(0, 420)
        : "") +
      prompts.extractionLimit.replace("{count}", String(count));
    const response = info
      ? await stage(label, guide, request, concepts, validate)
      : await stage(
          "Understand and " + label.toLowerCase(),
          prompts.quick + " " + guide,
          request,
          combined,
          validate,
        );
    if ("overview" in response) info = overview.parse(response.overview);
    for (const c of response.concepts) {
      const same = registry.find(
        (n) =>
          n.title.toLowerCase() === c.title.toLowerCase() &&
          n.summary.toLowerCase() === c.summary.toLowerCase(),
      );
      if (same) same.refs = [...new Set([...same.refs, ...c.refs])];
      else registry.push({ ...c, id: registry.length + 1 });
    }
  }
  if (!info || !registry.length)
    throw Error("No supported concepts found. Check the document text.");
  if (registry.length > 300)
    throw Error(
      "More than 300 concepts. Split this document into smaller parts.",
    );
  const subject = info.subject;
  const measurementSuggestions: { value: string; block: number }[] = [];
  const advisories = new Map<string, string>();
  if (chunks.length > 1) {
    const candidates = recurringMeasurements(
      blocks,
      registry.map((n) => n.title + " " + n.summary).join(" "),
      Math.floor(budget / 2),
    );
    const titles = registry.map((n) => [n.id, n.title]);
    if (
      candidates.length &&
      estimate(JSON.stringify(titles)) < budget / 2 - 460
    ) {
      const choices = new Map(
        candidates.map((c) => [c.value, c.block] as const),
      );
      const shape = z.object({
        findings: z
          .array(
            z.object({
              value: z.enum([...choices.keys()]),
            }),
          )
          .max(4),
      });
      const result = await stage(
        "Check measurements",
        prompts.measurements,
        JSON.stringify(titles) + "\n" + candidates.map((c) => c.row).join("\n"),
        shape,
      );
      const seen = new Set<string>();
      for (const f of result.findings) {
        if (seen.has(f.value)) continue;
        seen.add(f.value);
        const ref = choices.get(f.value)!;
        // A matching number establishes occurrence, not what it measures.
        // Keep these out of card summaries and downstream edge generation.
        measurementSuggestions.push({ value: f.value, block: ref });
      }
    }
  }
  const describe = (n: Concept) => [n.id, n.type, n.title, n.summary];
  const compact = (n: Concept) => JSON.stringify(describe(n));
  const pack = batches(
    registry,
    (n) => Math.max(estimate(compact(n)) + 2, small ? 135 : 140),
    Math.min(budget - 550, small ? 750 : 1750),
  );
  const edges: Link[] = [];
  function append(ls: Link[]) {
    for (const e of ls) {
      if (vague(e.label)) {
        for (const id of [e.source, e.target]) {
          const key = "n" + id;
          if (!advisories.has(key))
            advisories.set(
              key,
              "A suggested link was omitted because its label did not explain the relationship. Check the source before connecting these cards.",
            );
        }
        continue;
      }
      if (edges.some((a) => a.source === e.source && a.target === e.target))
        continue;
      const source = registry.find((c) => c.id === e.source)!,
        target = registry.find((c) => c.id === e.target)!;
      // Separate source spans do not alone establish an explicit relationship.
      const shared = source.refs.some((id) => target.refs.includes(id));
      edges.push({
        ...e,
        label: readableLabel(e.label),
        inferred: e.inferred || !shared,
      });
    }
  }
  const anchors: Concept[] = [];
  async function discover(nodes: Concept[], label: string) {
    if (nodes.length < 2) return;
    const out = await stage(
      "Discover relationships · " + label,
      prompts.links +
        prompts.linkLimit.replace("{count}", String(nodes.length)),
      subject + "\n" + nodes.map(compact).join("\n"),
      links,
      (v) => {
        v.links.forEach((l) => {
          try {
            checkLink(l, nodes, blocks);
          } catch (error) {
            throw Error(
              "Link " +
                l.source +
                " to " +
                l.target +
                ": " +
                String(error) +
                ". Omit unsupported links and avoid quoting concept IDs in the explanation.",
            );
          }
        });
        if (v.links.length && v.links.every((l) => vague(l.label)))
          throw Error(
            "Replace generic labels such as relates_to with specific verbs or omit those links.",
          );
      },
    );
    append(out.links);
  }
  for (const [i, group] of pack.entries()) {
    anchors.push(group.find((c) => c.importance === "high") ?? group[0]);
    await discover(
      group,
      i + 1 + "/" + pack.length + " · " + registry.length + " concepts",
    );
  }
  if (anchors.length > 1) {
    const bridge = batches(
      anchors.slice(1),
      (n) => estimate(compact(n)) + 2,
      budget - 900,
    );
    for (const group of bridge)
      await discover([anchors[0], ...group], "cross-section");
  }
  const flagged = new Map<string, string>();

  let root = anchors[0].id,
    featured: number[] = [];
  const groups = components(
    registry.map((n) => n.id),
    edges,
  );
  if (deep || chunks.length > 1 || groups.length > 1) {
    const lines = registry.map(compact);
    const inputs = batches(lines, (l) => estimate(l) + 34, budget - 720);
    const redirect = new Map<number, number>();
    for (const [i, rows] of inputs.entries()) {
      const ids = rows.map((r) => JSON.parse(r)[0] as number);

      const current = edges
        .filter((e) => ids.includes(e.source) && ids.includes(e.target))
        .map((e) => [e.source, e.label, e.target]);
      const payload = JSON.stringify({
        subject,
        concepts: rows.map((r) => JSON.parse(r)),
        connected: current,
        components: components(
          ids,
          edges.filter((e) => ids.includes(e.source) && ids.includes(e.target)),
        ),
      });
      const result = await stage(
        "Synthesize global graph · " + (i + 1) + "/" + inputs.length,
        prompts.synthesis,
        payload,
        synthesis,
        (v) => {
          if (
            !ids.includes(v.root) ||
            v.featured.some((id) => !ids.includes(id))
          )
            throw Error("Unknown overview ID");
        },
      );
      if (i === 0) root = result.root;
      featured.push(...result.featured);

      // Merges are optional deduplication suggestions. A conflicting suggestion
      // must never delete a root, introduce a dangling reference or hide evidence.
      const removed = new Set(result.merges.map((m) => m.remove));
      const conflicting = result.merges.some(
        (m) =>
          !ids.includes(m.keep) ||
          !ids.includes(m.remove) ||
          removed.has(m.keep) ||
          m.remove === result.root,
      );
      if (conflicting || removed.size !== result.merges.length) {
        advisories.set(
          "n" + result.root,
          "Conflicting merge suggestions were ignored. Inspect these concepts for duplicates.",
        );
        continue;
      }
      for (const { keep, remove } of result.merges) {
        const a = registry.find((n) => n.id === keep)!,
          b = registry.find((n) => n.id === remove)!;
        const metrics = (n: Concept) =>
          (n.title + " " + n.summary).match(/\b\d+(?:[.,]\d+)*[%+]?/g)?.join();
        if (
          metrics(a) !== metrics(b) ||
          a.inferred !== b.inferred ||
          (!a.refs.some((id) => b.refs.includes(id)) &&
            a.title.toLowerCase() !== b.title.toLowerCase())
        ) {
          advisories.set(
            "n" + remove,
            "Possible duplicate of “" +
              a.title +
              "”. The details differ, so both cards were kept.",
          );
          continue;
        }
        a.refs = [...new Set([...a.refs, ...b.refs])];
        redirect.set(remove, keep);
      }
    }
    const remap = (n: number) => redirect.get(n) ?? n;
    append(
      edges
        .splice(0)
        .map((e) => ({
          ...e,
          source: remap(e.source),
          target: remap(e.target),
        }))
        .filter((e) => e.source !== e.target),
    );
    for (let i = registry.length - 1; i >= 0; i--)
      if (redirect.has(registry[i].id)) registry.splice(i, 1);
  }
  // Give orphaned groups one chance to supply a justified cross-link.
  const unresolved = components(
    registry.map((n) => n.id),
    edges,
  );
  if (unresolved.length > 1) {
    const reps = unresolved.map(
      (group) =>
        registry.find((n) => group.includes(n.id) && n.id === root) ??
        registry.find((n) => group.includes(n.id))!,
    );
    const hub = reps.find((n) => n.id === root)!;
    for (const rest of batches(
      reps.filter((n) => n !== hub),
      (n) => estimate(compact(n)) + 3,
      budget - 850,
    )) {
      await discover([hub, ...rest], "review separate groups");
    }
  }
  const expanded = new Map<number, string>();

  const corrected = new Set<string>();
  const byId = (id: number) => registry.find((n) => n.id === id)!;
  const passages = (refs: number[]) =>
    [...new Set(refs)].map((r) => renderBlock(blocks[r - 1])).join("\n");
  if (deep) {
    const cardInput = (n: Concept) => compact(n) + "\n" + passages(n.refs);
    const sets = batches(
      registry,
      (n) =>
        Math.max(
          estimate(cardInput(n)) + 4,
          Math.floor((budget - 550) / (small ? 3 : 7)),
        ),
      budget - 550,
    );
    for (const [i, set] of sets.entries()) {
      let result: z.infer<typeof cards>;
      try {
        result = await stage(
          "Write cards · " + (i + 1) + "/" + sets.length,
          prompts.cards,
          set.map(cardInput).join("\n"),
          cards,
          (v) => {
            const returned = new Set(v.cards.map((card) => card.id));
            if (
              !returned.size ||
              returned.size !== v.cards.length ||
              v.cards.some((card) => !set.some((node) => node.id === card.id))
            )
              throw Error("Return cards with distinct IDs from this batch.");
          },
        );
      } catch (error) {
        signal.throwIfAborted();
        if (!(error instanceof InvalidStageOutput)) throw error;
        for (const node of set) {
          const key = "n" + node.id;
          advisories.set(
            key,
            advisories.get(key) ??
              "Card expansion failed validation. The original source-linked card was kept.",
          );
        }
        continue;
      }
      for (const node of set) {
        const key = "n" + node.id;
        if (
          !result.cards.some((card) => card.id === node.id) &&
          !advisories.has(key)
        )
          advisories.set(
            key,
            "The model skipped this card during expansion. The original source-linked card was kept.",
          );
      }
      for (const card of result.cards) {
        const original = byId(card.id);
        const source = evidence(original.refs, blocks);
        const title = restoreApproximation(card.title, source);
        const summary = restoreApproximation(card.summary, source);
        const description = restoreApproximation(card.description, source);
        const omissions: string[] = [];
        try {
          const rewritten = { ...original, title, summary };
          concept.shape.title.parse(title);
          concept.shape.summary.parse(summary);
          checkConcept(rewritten, blocks);
          Object.assign(original, { title, summary });
        } catch {
          omissions.push(
            "The original title and summary were kept because the rewrite failed source validation.",
          );
        }
        try {
          cards.shape.cards.element.shape.description.parse(description);
          checkNumbers(description, source);
          expanded.set(card.id, description);
        } catch {
          omissions.push(
            "The expanded explanation was omitted because it failed source validation.",
          );
        }
        if (omissions.length) {
          const key = "n" + card.id;
          advisories.set(
            key,
            [advisories.get(key), ...omissions]
              .filter(Boolean)
              .join(" ")
              .slice(0, 500),
          );
        }
      }
    }
    const cases = [
      ...registry.map((n) => ({
        key: "n" + n.id,
        value: [n.type, n.title, n.summary, expanded.get(n.id), n.inferred],
        refs: n.refs,
      })),
      ...edges.map((e, i) => ({
        key: "e" + i,
        value: [
          byId(e.source).title,
          e.label,
          byId(e.target).title,
          e.explanation,
        ],
        refs: [...byId(e.source).refs, ...byId(e.target).refs],
      })),
    ];
    // A hub can have many incident edges citing the same passage.
    // Send each block once per request and keep the references on each case.
    const reviewInput = (set: typeof cases) =>
      JSON.stringify(set.map((r) => [r.key, r.value, [...new Set(r.refs)]])) +
      "\n" +
      passages(set.flatMap((r) => r.refs));
    const checks: (typeof cases)[] = [];
    for (const entry of cases) {
      const last = checks.at(-1);
      if (
        last &&
        last.length < (small ? 5 : 15) &&
        estimate(reviewInput([...last, entry])) <= budget - 450
      )
        last.push(entry);
      else checks.push([entry]);
    }
    for (const [i, set] of checks.entries()) {
      const v = await stage(
        "Verify against source · " + (i + 1) + "/" + checks.length,
        prompts.verify,
        reviewInput(set),
        review,
        (v) => {
          if (v.issues.some((issue) => !set.some((r) => r.key === issue.key)))
            throw Error("Unknown review key");
        },
      );
      for (const issue of v.issues) {
        flagged.set(issue.key, issue.reason);
        const fix = issue.correction;
        if (!fix) continue;
        const id = Number(issue.key.slice(1));
        try {
          if (issue.key.startsWith("n")) {
            const n = byId(id);
            const updated = { ...n, title: fix.title, summary: fix.text };
            checkConcept(updated, blocks);
            Object.assign(n, updated);
            expanded.delete(id);
          } else {
            const updated = {
              ...edges[id],
              label: category.parse(fix.title),
              explanation: fix.text,
            };
            if (vague(updated.label)) continue;
            checkLink(updated, registry, blocks);
            edges[id] = updated;
          }
          corrected.add(issue.key);
        } catch {
          /* An unsupported proposed repair stays flagged for the reader. */
        }
      }
    }
  }
  for (const [index, edge] of edges.entries()) {
    const key = "e" + index;
    if (
      [edge.source, edge.target].some((id) => flagged.has("n" + id)) &&
      !flagged.has(key)
    )
      flagged.set(
        key,
        "A connected concept was flagged or corrected. Check this link against the source.",
      );
  }
  for (const [key, message] of advisories)
    if (!flagged.has(key)) flagged.set(key, message);
  progress(
    "Validate graph · " +
      chunks.length +
      "/" +
      chunks.length +
      " sections · " +
      registry.length +
      " concepts · " +
      edges.length +
      " relationships",
  );
  const remaining = components(
    registry.map((n) => n.id),
    edges,
  );
  const status = (key: string) =>
    corrected.has(key)
      ? "Corrected · check source"
      : flagged.has(key)
        ? "Needs review"
        : deep
          ? "Source reviewed"
          : "Unchecked";
  registry.sort((a, b) => Number(b.id === root) - Number(a.id === root));
  return {
    overview: info,
    measurementSuggestions,
    blocks,
    componentCount: remaining.length,
    nodes: registry.map((n) => ({
      id: String(n.id),
      title: n.title,
      type: n.type,
      text: n.summary,
      description: expanded.get(n.id),
      metrics:
        n.summary.match(
          /\b\d+(?:[.,]\d+)*[%+]?(?: (?:BLEU|days?|hours?|years?|kg|km|million|billion))?/gi,
        ) ?? [],
      refs: n.refs,
      quote: blocks[n.refs[0] - 1].text,
      origin: "Source" as const,
      x: 0,
      y: 0,
      inferred: n.inferred,
      importance: n.importance,
      featured: n.id === root || featured.includes(n.id),
      review: status("n" + n.id),
      issue: flagged.get("n" + n.id),
    })),
    edges: edges.map((e, i) => ({
      ...e,
      source: String(e.source),
      target: String(e.target),
      refs: [...new Set([...byId(e.source).refs, ...byId(e.target).refs])],
      review: status("e" + i),
      issue: flagged.get("e" + i),
    })),
  };
}
