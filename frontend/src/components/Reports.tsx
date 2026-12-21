import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { FileUp, Trash2 } from "lucide-react";
import type { RecordData } from "@/lib/api";
import { download } from "@/lib/download";
import { restore, remove, rank } from "@/lib/session";
import { Button } from "./ui/button";
import { Problem, Report } from "./Shared";

export function Import() {
  const input = useRef<HTMLInputElement>(null);
  const load = useMutation({ mutationFn: restore });
  return (
    <div>
      <input
        type="file"
        hidden
        accept=".json,application/json"
        ref={input}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) load.mutate(file);
        }}
      />
      <Button
        variant="outline"
        disabled={load.isPending}
        onClick={() => input.current?.click()}
      >
        <FileUp />
        Import JSON
      </Button>
      <Problem error={load.error} />
      {load.data && (
        <p role="status" className="muted mt-2">
          Imported {load.data} {load.data === 1 ? "report" : "reports"} into
          this tab.
        </p>
      )}
    </div>
  );
}
function Downloads({ items }: { items: RecordData[] }) {
  const exportFile = useMutation({
    mutationFn: (format: "PDF" | "CSV" | "JSON") => download(items, format),
  });
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {(["PDF", "CSV", "JSON"] as const).map((format) => (
          <Button
            key={format}
            size="sm"
            variant={format === "PDF" ? "default" : "outline"}
            disabled={exportFile.isPending}
            onClick={() => exportFile.mutate(format)}
          >
            {exportFile.isPending && exportFile.variables === format
              ? "Preparing…"
              : format === "PDF"
                ? "Download PDF"
                : "Export " + format}
          </Button>
        ))}
      </div>
      {exportFile.error && (
        <p className="muted" role="alert">
          Download failed. Try another format.
        </p>
      )}
    </div>
  );
}
export function Reports({
  items,
  manage = false,
}: {
  items: RecordData[];
  manage?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const rows = rank(items);
  if (!rows.length) return null;
  const many = rows.length > 1;
  const mid = Math.floor(rows.length / 2);
  return (
    <section className="panel space-y-5">
      {many && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>{rows.length} reports</h2>
            <Downloads items={rows} />
          </div>
          <p className="muted">
            Ranked by overall score · Average{" "}
            {(
              rows.reduce((n, r) => n + r.overall_score, 0) / rows.length
            ).toFixed(1)}{" "}
            · Median{" "}
            {(
              (rows[mid].overall_score +
                rows[Math.floor((rows.length - 1) / 2)].overall_score) /
              2
            ).toFixed(1)}
          </p>
        </>
      )}
      {rows.map((row, i) => {
        const expanded = !many || open === row.id;
        return (
          <article
            key={row.id}
            className={many ? "border-t border-slate-200 pt-4" : ""}
          >
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold">
                  {many && "#" + (i + 1) + " · "}
                  {row.filename}
                </h3>
                <p className="muted">
                  {new Date(row.analysis_date).toLocaleString()}
                  {row.imported ? " · Imported" : ""}
                  {manage && row.batch_id && (
                    <a
                      className="ml-3 text-primary underline"
                      href={"/batch.html?id=" + row.batch_id}
                    >
                      View batch
                    </a>
                  )}
                </p>
              </div>
              {many && (
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={expanded}
                  onClick={() => setOpen(expanded ? null : row.id)}
                >
                  {row.overall_score}/100 · {expanded ? "Hide" : "View"}
                </Button>
              )}
              {manage && (
                <Button
                  variant="destructive"
                  size="icon"
                  aria-label={"Remove " + row.filename}
                  onClick={() => {
                    if (confirm("Remove this report from the tab?"))
                      remove(row.id);
                  }}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
            {expanded && (
              <div className="mt-4">
                <Downloads items={[row]} />
                <Report data={row} />
              </div>
            )}
          </article>
        );
      })}
    </section>
  );
}
