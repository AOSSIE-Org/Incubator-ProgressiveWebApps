import type { Block } from "./source";
import { normalizeMeasurements } from "./source";
import type { Concept, Link } from "./schema";

// Accept equivalent English thousands grouping and approximation words.
const norm = (s: string) =>
  normalizeMeasurements(s)
    .replace(/(\d)\s+(%|\+)/g, "$1$2")
    .replace(/\b\d{1,3}(?:,\d{3})+\b/g, (v) => v.replaceAll(",", ""))
    .replace(/\b(?:approximately|roughly|around|circa)\b/gi, "about")
    .toLowerCase();
const number = /\b\d+(?:[.,]\d+)*[%+]?/g;
function measurements(s: string) {
  return Array.from(s.matchAll(number), (m) => {
    const prefix = s
      .slice(0, m.index)
      .match(
        /(?:\b(?:over|under|more than|less than|at least|at most|exactly|above|below|approximately|about)|[<>]=?|[≤≥−-])\s*$/,
      )?.[0]
      .trim();
    const unit = s
      .slice(m.index + m[0].length)
      .match(
        /^\s*(?:hours?|days?|months?|years?|kg|km|mg|percent|bleu|gpus?|seconds?|ms|million|billion)\b/,
      )?.[0]
      .trim();
    const precedingUnit = s
      .slice(0, m.index)
      .match(
        /\b(bleu|percent|kg|km|mg|days?|hours?|years?|seconds?|ms)\s+(?:(?:score|value|duration|total)\s+)?of\s*$/,
      )?.[1];
    return { token: m[0], prefix, unit: unit ?? precedingUnit };
  });
}

// Restore only an omitted approximation when every cited occurrence agrees.
// Do not overwrite an explicit comparison or guess between different units.
export function restoreApproximation(text: string, source: string) {
  const refs = measurements(norm(source));
  const normalized = norm(text);
  const output = measurements(normalized);
  const raw = [...text.matchAll(number)];
  if (output.length !== raw.length) return text;
  for (let i = output.length - 1; i >= 0; i--) {
    const m = output[i];
    if (m.prefix || m.token !== norm(raw[i][0])) continue;
    const matches = refs.filter((x) => x.token === m.token);
    if (
      !matches.length ||
      !matches.every((x) => x.prefix === "about" && x.unit === m.unit)
    )
      continue;
    const at = raw[i].index;
    if (
      /(?:[~≈±]|nearly|almost|precisely|exact|up to|more than|fewer than|no more than)\s*$/i.test(
        text.slice(0, at),
      )
    )
      continue;
    text = text.slice(0, at) + "about " + text.slice(at);
  }
  return text;
}
export function checkNumbers(value: string, source: string) {
  const text = norm(value),
    original = norm(source);
  const available = measurements(original);
  for (const { token, prefix, unit } of measurements(text)) {
    const matches = available.filter((x) => x.token === token);
    if (!matches.length) throw Error("Unsupported number or unit " + token);
    if (!matches.some((x) => x.prefix === prefix && (!unit || x.unit === unit)))
      throw Error(
        "Preserve original comparison and unit: " +
          matches
            .map((x) => [x.prefix, x.token, x.unit].filter(Boolean).join(" "))
            .join(" or "),
      );
  }
  if (
    /\b(expected|planned|projected)\b/.test(original) &&
    /\b(graduated|completed|earned)\b/.test(text) &&
    !/\b(expected|planned|projected)\b/.test(text) &&
    !original.includes("graduated")
  )
    throw Error("Do not turn an expected outcome into a completed one");
}
export function citationHints(value: string, blocks: Block[]) {
  const tokens = [
    ...new Set(norm(value).match(/\b\d+(?:[.,]\d+)*[%+]?/g) ?? []),
  ];
  return tokens
    .slice(0, 6)
    .map((token) => {
      const ids = blocks
        .filter((b) =>
          norm(b.text)
            .match(/\b\d+(?:[.,]\d+)*[%+]?/g)
            ?.includes(token),
        )
        .map((b) => b.id);
      return (
        token +
        " in " +
        (ids.length ? "[" + ids.slice(0, 5).join(",") + "]" : "no block")
      );
    })
    .join("; ");
}
export function evidence(refs: number[], blocks: Block[]) {
  return refs
    .map((r) => {
      const b = blocks.find((b) => b.id === r);
      if (!b) throw Error("Unknown block " + r);
      return b.text;
    })
    .join("\n");
}
export function checkConcept(c: Omit<Concept, "id">, blocks: Block[]) {
  if (
    /^(linkedin|github|details|information|other|data|model is|engineering)\.?$/i.test(
      c.title,
    ) ||
    /[,;:]$|\b(is|are|and|the|with|of)$/i.test(c.summary)
  )
    throw Error("Incomplete concept " + c.title);
  checkNumbers(c.title + " " + c.summary, evidence(c.refs, blocks));
}
export const readableLabel = (label: string) =>
  label.replace(/[_-]+/g, " ").replace(/\s+/g, " ").trim();
export const vague = (label: string) =>
  /^(related to|connected to|related|relates to|linked to|associated with)$/i.test(
    readableLabel(label),
  );
export function checkLink(e: Link, nodes: Concept[], blocks: Block[]) {
  const ends = nodes.filter((c) => c.id === e.source || c.id === e.target);
  if (ends.length !== 2)
    throw Error("Self-link or missing concept " + e.source + " → " + e.target);
  checkNumbers(
    e.label + " " + e.explanation,
    evidence(
      ends.flatMap((c) => c.refs),
      blocks,
    ),
  );
}
export function components<T extends string | number>(
  ids: T[],
  edges: { source: T; target: T }[],
) {
  const remaining = new Set(ids),
    groups: T[][] = [];
  for (const start of remaining) {
    const group = [start];
    remaining.delete(start);
    for (const v of group)
      for (const e of edges) {
        const next =
          e.source === v ? e.target : e.target === v ? e.source : undefined;
        if (next !== undefined && remaining.delete(next)) group.push(next);
      }
    groups.push(group);
  }
  return groups;
}
