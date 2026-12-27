import { getNodesBounds, getViewportForBounds } from "@xyflow/react";
import { dimensions, type Project } from "./model";
import { provider } from "./ai/providers";
import { prompts } from "./ai/prompts";
import { session } from "./ai/orchestrator";
import { defaults } from "./ai/schema";
import { z } from "zod";
export { providers } from "./ai/providers";
export function suggestion(
  i: number,
  model: string,
  key: string,
  text: string,
  signal: AbortSignal,
  progress: (s: string) => void,
  rephrase: boolean,
) {
  const { stage } = session(
    provider(i, model, key, progress),
    signal,
    progress,
    defaults,
    i === 0,
  );
  return stage(
    "Draft suggestion",
    rephrase ? prompts.rephrase : prompts.challenge,
    text,
    z.object({ text: z.string().trim().min(1).max(500) }),
  );
}
export async function readFile(file: File) {
  if (/\.docx$/i.test(file.name)) {
    const { default: mammoth } = await import("mammoth");
    const { value } = await mammoth.extractRawText({
      arrayBuffer: await file.arrayBuffer(),
    });
    return value.trim();
  }
  if (/\.(txt|md|json)$/i.test(file.name)) return file.text();
  if (!/\.pdf$/i.test(file.name)) throw Error("Unsupported file type");
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = (
    await import("pdfjs-dist/build/pdf.worker.min.mjs?url")
  ).default;
  const task = pdf.getDocument({ data: await file.arrayBuffer() });
  const doc = await task.promise;
  const pages = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      pages.push(
        (await page.getTextContent()).items
          .map((t) => ("str" in t ? t.str + (t.hasEOL ? "\n" : "") : ""))
          .join(" "),
      );
    }
  } finally {
    await task.destroy();
  }
  if (!pages.join("").trim()) throw Error("No text");
  return pages.join("\f");
}
export async function save(p: Project, format: string, dark: boolean) {
  const link = document.createElement("a");
  link.download = p.title + "." + format.toLowerCase();
  if (format === "JSON")
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
    );
  else {
    const { toPng } = await import("html-to-image");
    const bounds = getNodesBounds(
      p.nodes.map((n) => ({
        id: n.id,
        data: {},
        position: n,
        ...dimensions(n),
      })),
    );
    const w = Math.min(4096, bounds.width + 128),
      h = Math.min(4096, bounds.height + 128);
    const view = getViewportForBounds(bounds, w, h, 0.01, 1, "36px");
    link.href = await toPng(
      document.querySelector<HTMLElement>(".react-flow__viewport")!,
      {
        backgroundColor: dark ? "#202528" : "#fafafa",
        width: w,
        height: h,
        pixelRatio: 2,
        style: {
          transform:
            "translate(" +
            view.x +
            "px," +
            view.y +
            "px) scale(" +
            view.zoom +
            ")",
        },
      },
    );
  }
  link.click();
  if (format === "JSON") setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
