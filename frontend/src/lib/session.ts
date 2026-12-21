import { useSyncExternalStore } from "react";
import { z } from "zod";
import { reportSchema, type RecordData } from "./api";

const key = "smartrecruit.reports.v1";
const limit = 100;
const records = z.array(reportSchema).max(limit);
const archive = z.object({
  format: z.literal("smartrecruit-v1"),
  reports: records.min(1),
});
const listeners = new Set<() => void>();
let warning = "";
function read(): RecordData[] {
  try {
    sessionStorage.removeItem("recruit-token");
    return records.parse(JSON.parse(sessionStorage.getItem(key) ?? "[]"));
  } catch {
    warning =
      "Session storage is unavailable or unreadable. Download your reports before leaving this page.";
    return [];
  }
}
let rows = read();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useReports() {
  const reports = useSyncExternalStore(subscribe, () => rows);
  return { reports, warning };
}
export function capacity(count: number) {
  if (rows.length + count > limit)
    throw Error(
      "This tab holds up to 100 reports. Download and remove some results first.",
    );
}
function save(next: RecordData[]) {
  try {
    if (next.length) sessionStorage.setItem(key, JSON.stringify(next));
    else sessionStorage.removeItem(key);
    warning = "";
  } catch {
    warning =
      "Could not update tab storage. Download results before leaving. Clear site data to remove any older copy.";
  }
  rows = next;
  listeners.forEach((fn) => fn());
}
export function add(items: RecordData[]) {
  capacity(items.length);
  save([...items, ...rows]);
}
export function remove(id: string) {
  save(rows.filter((r) => r.id !== id));
}
export function clear() {
  save([]);
}
export function rank(items: RecordData[]) {
  return [...items].sort(
    (a, b) =>
      b.overall_score - a.overall_score || a.filename.localeCompare(b.filename),
  );
}
export function serialize(items: RecordData[]) {
  return JSON.stringify(
    {
      format: "smartrecruit-v1",
      reports: items.map((r, i) => ({ ...r, rank: i + 1 })),
    },
    null,
    2,
  );
}
export async function restore(file: File) {
  if (file.size > 12 * 1024 * 1024)
    throw Error("Choose a JSON file up to 12 MiB.");
  let data;
  try {
    data = archive.parse(JSON.parse(await file.text()));
  } catch {
    throw Error("Invalid report. Choose a SmartRecruit JSON export.");
  }
  // Avoid collisions with existing reports or batches, including repeated imports.
  const groups = new Map<string, string>();
  const restored = data.reports.map((row) => {
    if (row.batch_id && !groups.has(row.batch_id))
      groups.set(row.batch_id, crypto.randomUUID());
    return {
      ...row,
      id: crypto.randomUUID(),
      batch_id: row.batch_id ? groups.get(row.batch_id)! : null,
      imported: true,
    };
  });
  add(restored);
  return restored.length;
}
