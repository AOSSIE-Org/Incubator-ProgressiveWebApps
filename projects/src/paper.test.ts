import { test, expect } from "vitest";
import { preprocess, normalize } from "./ai/source";
import { checkNumbers, citationHints, restoreApproximation } from "./ai/checks";
const source = `Field work
Abstract
We propose a new irrigation system that saves water through soil sensors.
Experiments show better water efficiency on two farms.
Our sensors reduced weekly consumption by 23.5% on clay soil.
The system improved water efficiency by 31.2% in sand.
1 Introduction
Previous research relied on fixed daily schedules. Soil sensing allows the system to adjust flow during droughts.
${"The model is\n x = y. ".repeat(900)}
Conclusion
The sensors use less water than the baseline.
References
Our results improved performance by 99.9% on a third site.`;
test("paper passages preserve every metric and surrounding text", () => {
  const blocks = preprocess(source);
  for (const measurement of ["23.5%", "31.2%", "99.9%"]) {
    const b = blocks.find((b) => b.text.includes(measurement))!;
    expect(source.slice(b.start, b.end)).toBe(b.text);
    expect(() => checkNumbers("Improved by 999%", b.text)).toThrow();
  }
});
test("PDF whitespace remains recoverable", () => {
  const text = "Profile: Built  a\n dashboard for research.";
  const block = preprocess(text)[0];
  expect(normalize(block.text)).toContain("Built a dashboard");
  expect(text.slice(block.start, block.end)).toBe(block.text);
});
test("a generated inequality cannot change an exact duration", () => {
  expect(() =>
    checkNumbers(
      "The study improved response time in under 3.5 days.",
      "The study improved average response time after 3.5 days.",
    ),
  ).toThrow();
});
test("numerical repair suggests exact candidate blocks without changing the citations", () => {
  const blocks = preprocess(
    "A BLEU score of 15 . 6 was reported.\n\nA different task scored 15.67 BLEU.",
  );
  expect(citationHints("15.6 BLEU", blocks)).toBe("15.6 in [1]");
  expect(() => checkNumbers("15.6 BLEU", blocks[0].text)).not.toThrow();
  expect(() => checkNumbers("15.6 BLEU", blocks[1].text)).toThrow();
});
test("equivalent grouping and approximation terms retain the condition", () => {
  const original = "The system used about 132000 samples.";
  expect(() =>
    checkNumbers("It used approximately 132,000 samples.", original),
  ).not.toThrow();
  expect(() => checkNumbers("It used 132,000 samples.", original)).toThrow(
    "about 132000",
  );
  expect(() =>
    checkNumbers("It used exactly 132,000 samples.", original),
  ).toThrow();
});
test("a page number after a spaced decimal cannot change its value", () => {
  const text = "The measured drop was 0 . 1 .\n 7";
  expect(() => checkNumbers("The drop was 0.1.", text)).not.toThrow();
  expect(() => checkNumbers("The drop was 0.1.7.", text)).toThrow();
  expect(citationHints("The drop was 0.1.", preprocess(text))).toBe(
    "0.1 in [1]",
  );
});
test("recover omitted estimates only when cited numbers and units agree", () => {
  const source =
    "Each task took approximately 0.7 seconds and about 2 hours in total.";
  const fixed = restoreApproximation(
    "Each took 0.7 seconds and 2 hours in total.",
    source,
  );
  expect(fixed).toBe("Each took about 0.7 seconds and about 2 hours in total.");
  checkNumbers(fixed, source);
  for (const s of ["Exactly 0.7 seconds", "Under 0.7 seconds", "0.7 days"]) {
    expect(restoreApproximation(s, source)).toBe(s);
    expect(() => checkNumbers(s, source)).toThrow();
  }
  expect(
    restoreApproximation("0.7 seconds", source + " Another took 0.7 seconds."),
  ).toBe("0.7 seconds");
});
