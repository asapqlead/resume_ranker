import { z } from "zod";
const score = z.number().min(0).max(100);
const excerpts = z.array(z.string().max(300)).max(10);
export const analysisSchema = z.object({
  overall_score: score,
  category_scores: z.object({
    completeness: score,
    technical_skills: score,
    experience: score,
    education: score,
    presentation: score,
  }),
  skills: z.array(z.string().max(100)).max(50),
  experience: excerpts,
  education: excerpts,
  feedback: z.string().min(1).max(4000),
  suggestions: z.array(z.string().max(500)).max(8),
  analysis_date: z.iso.datetime({ offset: true }),
  model: z.string().min(1).max(100),
});
export type Analysis = z.infer<typeof analysisSchema>;
export const reportSchema = analysisSchema.extend({
  id: z.uuid(),
  batch_id: z.uuid().nullable(),
  filename: z.string().min(1).max(255),
  imported: z.boolean(),
});
export type RecordData = z.infer<typeof reportSchema>;

export class PauseBatchError extends Error {}

export async function analyze(file: File) {
  const type = file.name.toLowerCase().endsWith(".pdf")
    ? "application/pdf"
    : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const response = await fetch("/api/v1/analyze", {
    method: "POST",
    headers: { "Content-Type": type },
    body: file,
  });
  if (response.status === 429) {
    const minutes = Math.ceil(Number(response.headers.get("Retry-After")) / 60);
    const wait =
      Number.isFinite(minutes) && minutes > 0
        ? `Try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}.`
        : "Try again later.";
    throw new PauseBatchError("Analysis limit reached. " + wait);
  }
  if (!response.ok) {
    const info = await response.json().catch(() => null);
    const Failure =
      response.status === 503 || response.status === 504
        ? PauseBatchError
        : Error;
    throw new Failure(
      typeof info?.detail === "string"
        ? info.detail
        : "Analysis failed. Please try again.",
    );
  }
  return analysisSchema.parse(await response.json());
}
export function categories(row: Analysis) {
  return Object.entries(row.category_scores).map(([key, value]) => ({
    label: key[0].toUpperCase() + key.slice(1).replaceAll("_", " "),
    value,
  }));
}
export function extremes(row: Analysis) {
  const scores = categories(row).sort((a, b) => b.value - a.value);
  const high = scores[0].value,
    low = scores[scores.length - 1].value;
  if (high === low) return "All categories scored equally.";
  return (
    "Strongest category: " +
    scores[0].label +
    " · Room to improve: " +
    scores[scores.length - 1].label
  );
}
