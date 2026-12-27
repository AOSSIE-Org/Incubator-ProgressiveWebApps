import { test, expect } from "vitest";
import {
  preprocess,
  normalize,
  batches,
  sectionBatches,
  recurringMeasurements,
} from "./source";
test("blocks preserve original offsets, repeated passages and pages", () => {
  const source =
    "Section\nA long ex-\nample.\fNext\n" + "long text. ".repeat(250);
  const bs = preprocess(source);
  for (const b of bs) expect(source.slice(b.start, b.end)).toBe(b.text);
  expect(normalize(bs[1].text)).toBe("A long example.");
  expect(bs.at(-1)?.page).toBe(2);
  expect(batches(bs, (b) => b.text.length, 510).flat()).toEqual(bs);
  expect(
    bs
      .map((b) => b.text)
      .join("")
      .replace(/\s/g, ""),
  ).toBe(source.replace(/\s/g, ""));
  expect(() => preprocess("  ")).toThrow();
});

test("retain short subsections in one request even when only a heading would fit", () => {
  const blocks = preprocess(
    "# First\n" +
      "first paragraph. ".repeat(6) +
      "\n## Second\n" +
      "second paragraph. ".repeat(7),
  );
  const groups = sectionBatches(blocks, 72);
  expect(groups).toHaveLength(2);
  expect(groups[1][0].text).toBe("## Second");
  expect(groups.flat()).toEqual(blocks);
});

test("only omitted recurring measurements with surrounding prose are candidates", () => {
  const blocks = preprocess(
    "The orchard reduced its weekly water use by 24 . 5% on sandy soil.\n\nSummary of trial results. Savings of 24.5% and 17.3% were recorded.",
  );
  const rows = recurringMeasurements(blocks, "A water trial.", 800);
  expect(rows).toHaveLength(1);
  expect(rows[0].row).toMatch(/^24.5% → \[1\]/);
  expect(
    recurringMeasurements(blocks, "Water use fell by 24.5%.", 800),
  ).toEqual([]);
});
