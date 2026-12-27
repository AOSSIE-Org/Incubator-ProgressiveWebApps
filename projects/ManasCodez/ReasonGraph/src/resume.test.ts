import { expect, test } from "vitest";
import { preprocess } from "./ai/source";
import { checkConcept } from "./ai/checks";

const cv = `Example Person
Software Developer
+1 555 555 5555 • person@example.com • LinkedIn
Computer science undergraduate building tools for software
engineering. Interested in accessible design.
Experience
Data Intern at Example Labs
• Built an interface for reviewing documents.
Education
BSc Computer Science, Example University
Projects
Document search tool with semantic retrieval
Technical Skills
Python, TypeScript, SQL
Links
Portfolio Website
Open Source Contributions
Merged 25 pull requests across four repositories.`;

test("reject contact labels and incomplete concepts", () => {
  const item = {
    type: "Profile",
    title: "LinkedIn",
    summary: "Software engineering experience.",
    refs: [1],
    importance: "high" as const,
    inferred: false,
  };
  expect(() => checkConcept(item, preprocess(cv))).toThrow();
  expect(() =>
    checkConcept({ ...item, title: "engineering." }, preprocess(cv)),
  ).toThrow();
});
test("reject invented achievements even if block exists", () => {
  const blocks = preprocess(cv);
  const item = {
    type: "Contribution",
    title: "Open source",
    summary: "Merged 250 pull requests.",
    refs: [blocks.length],
    importance: "high" as const,
    inferred: false,
  };
  expect(() => checkConcept(item, blocks)).toThrow();
  checkConcept({ ...item, summary: "Merged 25 pull requests." }, blocks);
});
