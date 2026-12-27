import { fixtures } from "./fixtures.mjs";
import { createServer } from "vite";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
});
const { analyze } = await server.ssrLoadModule("/src/ai/orchestrator.ts");
const { provider } = await server.ssrLoadModule("/src/ai/providers.ts");
async function pdf(path) {
  const task = getDocument({ data: new Uint8Array(await readFile(path)) });
  const doc = await task.promise,
    pages = [];
  for (let i = 1; i <= doc.numPages; i++)
    pages.push(
      (await (await doc.getPage(i)).getTextContent()).items
        .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : "") : ""))
        .join(" "),
    );
  await task.destroy();
  return pages.join("\f");
}
const local = { resume: process.env.RESUME_PDF, paper: process.env.PAPER_PDF };
const cases = process.argv.slice(2);
if (!cases.length) cases.push("meeting:Deep");
try {
  for (const name of cases) {
    const [key, mode = "Quick"] = name.split(":");
    const start = performance.now(),
      controller = new AbortController();
    const source = fixtures[key]?.text ?? (await pdf(local[key]));
    try {
      const p = await analyze(
        source,
        provider(1, "qwen3:8b", "", () => {}),
        controller.signal,
        (s) => console.log(name, s),
        {
          mode,
        },
      );
      const cards = p.nodes
        .map((n) => n.title + " " + n.text)
        .join(" ")
        .toLowerCase();
      const references = [...p.nodes, ...p.edges].flatMap((e) => e.refs);
      const grounded = references.filter((id) => {
        const b = p.blocks[id - 1];
        return b && b.text === source.slice(b.start, b.end);
      });
      const terms = fixtures[key]?.terms;
      const numbers = p.nodes.flatMap((n) => n.metrics);
      console.log(
        JSON.stringify({
          name,
          seconds: Math.round((performance.now() - start) / 100) / 10,
          type: p.overview.documentType,
          groups: p.componentCount,
          nodes: p.nodes.length,
          edges: p.edges.length,
          duplicates:
            p.nodes.length -
            new Set(p.nodes.map((n) => n.title.toLowerCase())).size,
          validRefs: grounded.length,
          refs: references.length,
          metricStrings: numbers.length,
          flaggedEdges: p.edges.filter((e) => e.issue).length,
          termCoverage: terms?.filter((t) => cards.includes(t.toLowerCase()))
            .length,
          terms: terms?.length,
        }),
      );
      if (
        key === "paper" ||
        fixtures[key] ||
        process.env.PRINT_LOCAL_LABELS === "1"
      )
        console.log(
          p.nodes.map((n) => [n.id, n.title, n.text, n.issue]),
          p.edges.map((e) => [e.source, e.label, e.target, e.issue]),
        );
    } catch (e) {
      console.log(name, e.message);
      process.exitCode = 1;
    }
  }
} finally {
  await server.close();
}
