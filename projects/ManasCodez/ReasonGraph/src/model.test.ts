import { test, expect } from "vitest";
import { graph, samples, project, width, height } from "./model";
const item = { id: "a", type: "Support", text: "A", quote: "A" };
test("requires original quotations on project import", () => {
  const p = {
    id: "map",
    title: "Test",
    updated: 1,
    source: "B",
    nodes: [item],
    edges: [],
  };
  expect(() => project.parse(p)).toThrow();
  expect(project.parse({ ...p, source: "A" }).nodes[0].origin).toBe("Source");
});
test("invalid graph", () => {
  for (const g of [
    { nodes: [item, item], edges: [] },
    { nodes: [item], edges: [{ source: "a", target: "b" }] },
  ])
    expect(() => graph.parse(g)).toThrow();
});
test("examples have valid links and do not overlap", async () => {
  for (const p of await samples()) {
    project.parse(p);
    for (const a of p.nodes)
      for (const b of p.nodes)
        if (a !== b)
          expect(
            Math.abs(a.x - b.x) >= width || Math.abs(a.y - b.y) >= height,
          ).toBeTruthy();
  }
});
test("legacy projects can be edited and round-tripped", async () => {
  const old = (await samples())[0];
  expect(project.parse(JSON.parse(JSON.stringify(old)))).toEqual(old);
});
test("import validates offsets and edge references", () => {
  const p = {
    id: "map",
    title: "Test",
    updated: 1,
    source: "AB",
    nodes: [item, { ...item, id: "b" }],
    edges: [{ source: "a", target: "b", refs: [2] }],
    blocks: [
      { id: 1, text: "A", start: 0, end: 1, section: "", repeated: false },
    ],
  };
  expect(() => project.parse(p)).toThrow();
  p.edges[0].refs = [1];
  project.parse(p);
  p.blocks[0].start = 1;
  expect(() => project.parse(p)).toThrow();
});
test("categories are dynamic, bounded plain text", () => {
  expect(
    graph.parse({ nodes: [{ ...item, type: "Milestone" }], edges: [] }).nodes[0]
      .type,
  ).toBe("Milestone");
  expect(() =>
    graph.parse({ nodes: [{ ...item, type: "<b>unsafe</b>" }], edges: [] }),
  ).toThrow();
});
test("source quote must match its actual reference even when both passages exist", () => {
  const p = {
    id: "map",
    title: "Imported",
    source: "AB",
    updated: 1,
    nodes: [{ ...item, refs: [2] }],
    edges: [],
    blocks: ["A", "B"].map((text, i) => ({
      id: i + 1,
      start: i,
      end: i + 1,
      text,
      section: "",
      repeated: false,
    })),
  };
  expect(() => project.parse(p)).toThrow();
  p.nodes[0].refs = [1];
  project.parse(p);
});
test("import rejects a suggested number missing from the referenced passage", () => {
  const source = "This value was 27.5 over the trial.";
  const p = {
    id: "a",
    updated: 0,
    title: "Trial",
    source,
    nodes: [{ ...item, quote: source }],
    edges: [],
    blocks: [
      {
        id: 1,
        text: source,
        start: 0,
        end: source.length,
        section: "",
        repeated: false,
      },
    ],
    measurementSuggestions: [{ block: 1, value: "7.5" }],
  };
  expect(() => project.parse(p)).toThrow();
  p.measurementSuggestions[0].value = "27.5";
  project.parse(p);
});
