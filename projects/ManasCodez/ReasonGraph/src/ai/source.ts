import { z } from "zod";
export const block = z.object({
  id: z.number().int().positive(),
  start: z.number().int().nonnegative(),
  end: z.number().int().positive(),
  page: z.number().int().positive().optional(),
  section: z.string(),
  text: z.string(),
  repeated: z.boolean(),
});
export type Block = z.infer<typeof block>;
export const normalize = (s: string) =>
  s
    .replace(/(\p{Ll})-\s*\n\s*(\p{Ll})/gu, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
// Normalize spaced decimal separators before collapsing lines. A page
// number on the next line is never part of the preceding measurement.
export const normalizeMeasurements = (text: string) =>
  normalize(
    text.replace(/(\d+)[^\S\r\n\f]+([.,])[^\S\r\n\f]+(\d+)/g, "$1$2$3"),
  ).replace(/(\d)\s+%/g, "$1%");
// Keep UTF-16 offsets into the immutable import, including original line breaks.
export function preprocess(source: string) {
  const blocks: Block[] = [];
  let section = "",
    page = 1,
    start = -1,
    end = 0,
    heading = false;
  const counts = new Map<string, number>();
  function flush() {
    if (start < 0) return;
    const text = source.slice(start, end);
    blocks.push({
      id: blocks.length + 1,
      start,
      end,
      section,
      page: source.includes("\f") ? page : undefined,
      text,
      repeated: false,
    });
    counts.set(text, (counts.get(text) ?? 0) + 1);
    start = -1;
  }
  for (const match of source.matchAll(/[^\n\r\f]+|\f|\r?\n/g)) {
    const raw = match[0],
      line = raw.trim();
    if (raw === "\f") {
      flush();
      page++;
      continue;
    }
    if (!line) continue;
    const offset = match.index + raw.indexOf(line);
    const title =
      !line.endsWith("-") &&
      line.length < 85 &&
      (/^(#{1,5} |\d+(?:\.\d+)*\s+[A-Z])/.test(line) ||
        /^[A-Z][A-Za-z &-]{2,42}$/.test(line));
    if (
      title ||
      heading ||
      /^[•*-]\s/.test(line) ||
      offset + line.length - start > 440 ||
      /\n\s*\n/.test(source.slice(end, offset))
    )
      flush();
    if (title) section = line;
    heading = title;
    let at = offset;
    const last = offset + line.length;
    while (at < last) {
      if (start < 0) start = at;
      end = Math.min(last, start + 480);
      if (end < last) {
        const span = source.slice(at, end);
        const stop = Math.max(span.lastIndexOf(". "), span.lastIndexOf("? "));
        end =
          at +
          (stop > 180
            ? stop + 1
            : span.lastIndexOf(" ") > 180
              ? span.lastIndexOf(" ")
              : span.length);
        flush();
      }
      at = end;
    }
  }
  flush();
  if (!blocks.length) throw Error("No readable document text.");
  return blocks.map((b) => ({ ...b, repeated: (counts.get(b.text) ?? 0) > 2 }));
}
export const renderBlock = (b: Block) =>
  "[" + b.id + "] " + (b.repeated ? "(repeated) " : "") + normalize(b.text);
export const estimate = (text: string) =>
  Math.ceil(text.replace(/[^\x00-\x7F]/g, "xxxx").length / 3);
export function batches<T>(items: T[], cost: (v: T) => number, budget: number) {
  const groups: T[][] = [];
  let used = 0;
  for (const v of items) {
    const size = cost(v);
    if (size > budget)
      throw Error(
        "A single item exceeds this model’s input budget. Choose a larger context or shorten the passage.",
      );
    if (!groups.length || used + size > budget) {
      groups.push([]);
      used = 0;
    }
    groups.at(-1)!.push(v);
    used += size;
  }
  return groups;
}

// Keep a section together when it fits. A single long section may span
// multiple requests, with the last block carried forward as read-only context.
export function sectionBatches(blocks: Block[], budget: number) {
  const cost = (b: Block) => estimate(renderBlock(b)) + 4;
  const sections: Block[][] = [];
  for (const block of blocks) {
    if (sections.at(-1)?.[0].section !== block.section) sections.push([]);
    sections.at(-1)!.push(block);
  }
  const pieces = sections.flatMap((s) => batches(s, cost, budget));
  return batches(
    pieces,
    (piece) => piece.reduce((sum, b) => sum + cost(b), 0),
    budget,
  ).map((group) => group.flat());
}

// Recurring quantitative values are candidates for a coverage check, never
// automatic evidence. Use a prose occurrence instead of a numeric table row.
export function recurringMeasurements(
  blocks: Block[],
  summaries: string,
  budget: number,
) {
  const index = new Map<string, Block[]>();
  const tokens = (s: string) =>
    new Set(normalizeMeasurements(s).match(/\b\d+\.\d+%?|\b\d+%/g) ?? []);
  const used = tokens(summaries);
  for (const block of blocks)
    for (const token of tokens(block.text)) {
      if (used.has(token)) continue;
      const entries = index.get(token) ?? [];
      entries.push(block);
      index.set(token, entries);
    }
  const rows: { value: string; block: number; row: string }[] = [];
  for (const [value, candidates] of [...index].sort(
    (a, b) => b[1].length - a[1].length,
  )) {
    if (candidates.length < 2) continue;
    const prose = candidates.filter(
      (b) => (b.text.match(/\p{L}{3,}/gu)?.length ?? 0) >= 8,
    );
    const chosen = prose.sort((a, b) => before(b) - before(a))[0];
    function before(b: Block) {
      const clean = normalizeMeasurements(b.text);
      return (
        clean
          .split(value)[0]
          .split(/[.!?] /)
          .at(-1)
          ?.match(/\p{L}{3,}/gu)?.length ?? 0
      );
    }
    if (!chosen) continue;
    const row = value + " → " + renderBlock(chosen);
    if (estimate(row) > budget) continue;
    rows.push({ value, block: chosen.id, row });
    budget -= estimate(row) + 2;
    if (rows.length >= 8) break;
  }
  return rows;
}
