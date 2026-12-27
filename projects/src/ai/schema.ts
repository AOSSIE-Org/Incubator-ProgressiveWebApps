import { z } from "zod";
export const short = z.string().trim().min(1).max(120);
export const category = z
  .string()
  .trim()
  .min(1)
  .max(38)
  .regex(/^[\p{L}\p{N} &+_./()–-]+$/u);
export const overview = z.object({
  documentType: short,
  subject: short,
  purpose: z.string().min(1).max(500),
  audience: short,
  contribution: z.string().max(500),
  themes: z.array(short).max(16),
  categories: z.array(short).max(20),
  relations: z.array(short).max(20),
  strategy: z.enum([
    "hierarchy",
    "radial",
    "argument",
    "process",
    "dependency",
    "timeline",
    "comparison",
  ]),
});
export type Overview = z.infer<typeof overview>;
const id = z.number().int().positive();
export const concept = z.object({
  title: short,
  type: category,
  summary: z.string().trim().min(10).max(500),
  importance: z.enum(["high", "medium", "low"]),
  inferred: z.boolean(),
  refs: z.array(id).min(1).max(6),
});
export type Concept = z.infer<typeof concept> & { id: number };
export const explanationPattern = /^[^0-9]+$/;
const link = z.object({
  source: id,
  target: id,
  label: category,
  explanation: z
    .string()
    .trim()
    .min(5)
    .max(350)
    .regex(
      explanationPattern,
      "Use names instead of IDs and keep measurements in the cards",
    ),
  inferred: z.boolean(),
});
export type Link = z.infer<typeof link>;
export const links = z.object({ links: z.array(link).max(64) });
export const synthesis = z.object({
  root: id,
  featured: z.array(id).max(12),
  merges: z.array(z.object({ keep: id, remove: id })),
});
export const cards = z.object({
  cards: z.array(
    z.object({
      id,
      title: short,
      summary: z.string().min(10).max(500),
      description: z.string().min(12).max(1200),
    }),
  ),
});
export const review = z.object({
  issues: z.array(
    z.object({
      key: short,
      reason: z.string().min(1).max(500),
      correction: z
        .object({ title: short, text: z.string().min(10).max(350) })
        .optional(),
    }),
  ),
});
export const config = z.object({
  mode: z.enum(["Quick", "Deep"]),
});
export type Settings = z.infer<typeof config>;
export const defaults: Settings = { mode: "Quick" };
export type Request = {
  stage: string;
  prompt: string;
  schema: Record<string, unknown>;
  temperature: number;
  signal: AbortSignal;
};
export type Provider = (request: Request) => Promise<string>;
