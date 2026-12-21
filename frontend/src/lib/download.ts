import { categories, type RecordData } from "./api";
import { rank, serialize } from "./session";

function cell(value: string | number) {
  const text = String(value);
  const safe = /^\s*[=+@-]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
function csv(rows: RecordData[]) {
  const headers = [
    "Rank",
    "Filename",
    "Score",
    ...categories(rows[0]).map((c) => c.label),
    "Skills",
    "Experience excerpts",
    "Education excerpts",
    "Feedback",
    "Suggestions",
    "Analysis date",
    "Model",
    "Source",
  ];
  return (
    "\uFEFF" +
    [
      headers,
      ...rows.map((r, i) => [
        i + 1,
        r.filename,
        r.overall_score,
        ...categories(r).map((c) => c.value),
        r.skills.join(", "),
        r.experience.join(" | "),
        r.education.join(" | "),
        r.feedback,
        r.suggestions.join(" | "),
        r.analysis_date,
        r.model,
        r.imported ? "Imported" : "Analyzed",
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n")
  );
}
export async function download(
  items: RecordData[],
  format: "PDF" | "CSV" | "JSON",
) {
  const rows = rank(items);
  const blob =
    format === "PDF"
      ? await (await import("./pdf")).pdf(rows)
      : format === "CSV"
        ? new Blob([csv(rows)], { type: "text/csv;charset=utf-8" })
        : new Blob([serialize(rows)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download =
    "smartrecruit-" +
    (rows.length === 1 ? "report" : "results") +
    "." +
    format.toLowerCase();
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}
