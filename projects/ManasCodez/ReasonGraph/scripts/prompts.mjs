// Generate a readable reference without including any live model inputs.
import { readFile, writeFile } from "node:fs/promises";
import { system, prompts } from "../src/ai/prompts.ts";

const path = new URL("../prompts.md", import.meta.url);
const text = await readFile(path, "utf8");
const marker = "<!-- generated runtime prompts -->";
const parts = [
  text.split(marker)[0].trimEnd(),
  marker,
  "## Runtime prompts",
  "The project brief above records the original development request. The text below comes from [the prompt library](src/ai/prompts.ts). Run `node scripts/prompts.mjs` after editing it.",
  "Each provider receives the shared system instruction and one stage request. The [orchestrator](src/ai/orchestrator.ts) adds the response schema and the relevant source blocks or graph records. A repair request starts with the repair instruction and validation feedback.",
  "Quick mode prefixes the extraction instruction with `quick` for short texts. Later sections include up to ten previous titles. The application replaces `{count}` with the batch limit. No private passages, previous answers or keys appear in this reference.",
  "### Shared system instruction",
  system,
];
for (const key of [
  "overview",
  "quick",
  "extract",
  "laterSection",
  "extractionLimit",
  "measurements",
  "links",
  "linkLimit",
  "synthesis",
  "cards",
  "verify",
  "repair",
  "challenge",
  "rephrase",
]) {
  parts.push("### " + key, prompts[key].trim());
}
await writeFile(path, parts.join("\n\n") + "\n");
