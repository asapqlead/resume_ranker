import { useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { CloudUpload, Download, FileText, X } from "lucide-react";
import {
  request,
  analyze,
  reserve,
  confirmUpload,
  send,
  download,
  type Batch,
  type Item,
  type Config,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Report, Problem } from "@/components/Shared";

function FilePicker({
  batch,
  choose,
}: {
  batch: boolean;
  choose: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  return (
    <>
      <input
        type="file"
        hidden
        accept=".pdf,.docx"
        ref={input}
        multiple={batch}
        onChange={(e) => {
          choose(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <button
        type="button"
        data-drag={drag}
        className="flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 px-5 py-12 hover:border-primary data-[drag=true]:bg-indigo-100"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          choose(Array.from(e.dataTransfer.files));
        }}
      >
        <CloudUpload className="mb-1 size-12 rounded-xl bg-indigo-100 p-2.5 text-primary" />
        <span className="font-semibold">
          Drop {batch ? "résumés" : "a résumé"} here or{" "}
          <span className="text-primary">browse files</span>
        </span>
        <span className="muted">
          PDF or DOCX · 10 MiB per file{batch ? " · Up to 20 files" : ""}
        </span>
      </button>
    </>
  );
}
function SingleResult({ item }: { item: Item }) {
  const review = useMutation({ mutationFn: () => analyze(item.id) });
  return (
    <section className="panel">
      <h2>{item.filename}</h2>
      <div className="mt-5 flex flex-wrap gap-2">
        {!review.data && (
          <Button disabled={review.isPending} onClick={() => review.mutate()}>
            {review.isPending ? "Analyzing…" : "Analyze résumé"}
          </Button>
        )}
        {!review.isPending && (
          <Button variant="outline" asChild>
            <a href="/upload.html">Upload another</a>
          </Button>
        )}
      </div>
      <Problem error={review.error} />
      {review.data && <Report data={review.data.analysis} />}
    </section>
  );
}
function Rankings({
  id,
  data,
  resume,
}: {
  id: string;
  data: Batch;
  resume: (items: Item[]) => void;
}) {
  const csv = useMutation({ mutationFn: () => download(id) });
  const pending = data.items.filter(
    (item) => !["completed", "deleting"].includes(item.status),
  );
  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2>Batch results</h2>
        {data.total_candidates > 0 && (
          <Button
            variant="outline"
            disabled={csv.isPending}
            onClick={() => csv.mutate()}
          >
            <Download />
            Export CSV
          </Button>
        )}
      </div>
      <Problem error={csv.error} />
      <dl className="grid grid-cols-2 gap-4 rounded-xl bg-indigo-50 p-5 sm:grid-cols-4">
        {Object.entries({
          Scored: data.total_candidates + " of " + data.total_files,
          Average: data.summary_stats.average_score,
          Median: data.summary_stats.median_score,
          Status: data.status,
        }).map(([label, value]) => (
          <div key={label}>
            <dt className="muted">{label}</dt>
            <dd className="text-xl font-semibold capitalize">{value ?? "—"}</dd>
          </div>
        ))}
      </dl>
      {pending.length > 0 && (
        <div className="space-y-3">
          {pending.map((row) => (
            <p key={row.id} className="muted">
              {row.filename} · {row.status}
            </p>
          ))}
          <Button onClick={() => resume(pending)}>
            Resume unfinished items
          </Button>
        </div>
      )}
      {data.ranked_candidates.map((row) => (
        <details key={row.resume_id} className="border-t border-slate-200 pt-4">
          <summary className="font-semibold">
            <span className="float-right ml-2 text-primary">
              {row.analysis.overall_score}/100
            </span>
            #{row.rank} · {row.original_filename}
          </summary>
          <Report data={row.analysis} />
        </details>
      ))}
    </section>
  );
}
type Job = Item & { upload?: { file: File; path: string } };
const batchId = new URLSearchParams(location.search).get("id");
export function Upload({ config, batch }: { config: Config; batch: boolean }) {
  const [id, setId] = useState(batch ? batchId : null);
  const [files, setFiles] = useState<File[]>([]);
  const [issue, setIssue] = useState<Error | null>(null);
  const [progress, setProgress] = useState("");
  const [failures, setFailures] = useState<string[]>([]);
  const work = useMutation({
    mutationFn: async (pending?: Job[]) => {
      setIssue(null);
      setFailures([]);
      let currentId = id;
      let jobs = pending;
      if (!jobs) {
        setProgress("Preparing upload…");
        const reservation = await reserve(files, batch);
        if (batch && reservation.batch_id) {
          history.replaceState(null, "", "?id=" + reservation.batch_id);
          currentId = reservation.batch_id;
        }
        jobs = reservation.uploads.map((slot, i) => ({
          id: slot.id,
          filename: files[i].name,
          status: "uploading",
          upload: { file: files[i], path: slot.path },
        }));
        setFiles([]);
      }
      const errors: string[] = [];
      for (const [i, job] of jobs.entries()) {
        const label = i + 1 + " of " + jobs.length + " · " + job.filename;
        try {
          setProgress("Uploading " + label);
          if (job.upload)
            await send(config, job.upload.file, {
              id: job.id,
              path: job.upload.path,
            });
          else if (job.status === "uploading") await confirmUpload(job.id);
          if (!batch) return job;
          setProgress("Analyzing " + label);
          await analyze(job.id);
        } catch (error) {
          if (!batch || !sessionStorage.getItem("recruit-token")) throw error;
          errors.push(
            job.filename +
              " — " +
              (error instanceof Error ? error.message : "Failed to process."),
          );
        }
      }
      setFailures(errors);
      if (pending) await ranking.refetch();
      else setId(currentId);
    },
  });
  const ranking = useQuery({
    queryKey: ["batch", id],
    enabled: Boolean(id),
    queryFn: () => {
      if (!id || !/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id))
        throw Error("Invalid batch ID.");
      return request<Batch>("/batch/ranked_results/" + id);
    },
  });
  function choose(selection: File[]) {
    if (!selection.length) return;
    const next = batch ? [...files, ...selection] : selection;
    if (
      next.length > (batch ? 20 : 1) ||
      next.some(
        (file) =>
          !file.size ||
          file.size > 10485760 ||
          !/^.+\.(pdf|docx)$/i.test(file.name),
      )
    ) {
      setIssue(
        Error(
          "Choose " +
            (batch
              ? "up to 20 non-empty PDF or DOCX files"
              : "one non-empty PDF or DOCX file") +
            " up to 10 MiB each.",
        ),
      );
      return;
    }
    setIssue(null);
    work.reset();
    setFiles(next);
  }
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1>{batch ? "Batch review" : "Upload résumé"}</h1>
        {id && (
          <Button variant="outline" asChild>
            <a href="/batch.html">New batch</a>
          </Button>
        )}
      </div>
      <Problem error={issue ?? work.error ?? ranking.error} />
      {work.isPending ? (
        <div className="panel" role="status">
          <p className="font-semibold">{progress}</p>
          <p className="muted mt-2">
            Keep this tab open until processing finishes.
          </p>
        </div>
      ) : (
        <>
          {failures.length > 0 && (
            <div
              role="alert"
              className="space-y-2 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"
            >
              {failures.map((error, i) => (
                <p key={i}>{error}</p>
              ))}
            </div>
          )}
          {id ? (
            ranking.data ? (
              <Rankings
                id={id}
                data={ranking.data}
                resume={(items) => work.mutate(items)}
              />
            ) : (
              ranking.isFetching && <p role="status">Loading batch…</p>
            )
          ) : work.data ? (
            <SingleResult item={work.data} />
          ) : (
            <section className="panel space-y-5">
              <FilePicker batch={batch} choose={choose} />
              {files.map((file, i) => (
                <div key={i} className="flex items-center gap-3">
                  <FileText className="text-primary" />
                  <p className="min-w-0 flex-1">{file.name}</p>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={"Remove " + file.name}
                    onClick={() => {
                      setFiles(files.filter((_, index) => i !== index));
                      setIssue(null);
                    }}
                  >
                    <X />
                  </Button>
                </div>
              ))}
              <p className="muted">
                Only upload documents you have permission to review. Analysis
                sends résumé text to Gemini.
              </p>
              <Button
                disabled={!files.length}
                onClick={() => work.mutate(undefined)}
              >
                {batch ? "Upload and analyze" : "Upload résumé"}
              </Button>
            </section>
          )}
        </>
      )}
    </div>
  );
}
