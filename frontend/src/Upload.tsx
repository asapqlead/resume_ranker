import { useRef, useState, useEffect } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  CloudUpload,
  FileText,
  X,
  ShieldCheck,
  Sparkles,
  LoaderCircle,
  CheckCircle2,
  Layers,
  Upload as UploadIcon,
} from "lucide-react";
import { analyze, PauseBatchError } from "@/lib/api";
import { useReports, add, capacity } from "@/lib/session";
import { Reports } from "@/components/Reports";
import { Button } from "@/components/ui/button";
import { Problem } from "@/components/Shared";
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
        className="flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-orange-200 bg-orange-50/60 px-5 py-12 transition-colors hover:border-primary data-[drag=true]:bg-orange-100 [&>*]:pointer-events-none"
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
        <CloudUpload className="mb-2 size-16 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-orange-100 text-primary" />
        <span className="font-semibold text-balance">
          Drop {batch ? "resumes" : "a resume"} here or{" "}
          <span className="text-primary whitespace-nowrap">browse files</span>
        </span>
        <span className="muted">
          PDF or DOCX · 4 MiB per file{batch ? " · Up to 20 files" : ""}
        </span>
        <span className="muted">
          Up to 10 PDF pages and 15,000 characters per document
        </span>
      </button>
    </>
  );
}

const existing = new URLSearchParams(location.search).get("id");
type Selection = { file: File; error?: string };

export function Upload({ batch }: { batch: boolean }) {
  const { reports } = useReports();
  const [id, setId] = useState<string | null>(existing);
  const [files, setFiles] = useState<Selection[]>([]);
  const [issue, setIssue] = useState<Error | null>(null);
  const [progress, setProgress] = useState(0);
  const items = id
    ? reports.filter((r) => (batch ? r.batch_id : r.id) === id)
    : [];
  const work = useMutation({
    mutationFn: async () => {
      capacity(files.length);
      const group = id ?? crypto.randomUUID();
      const failed: Selection[] = [];
      for (const [i, { file }] of files.entries()) {
        setProgress(i);
        try {
          const result = await analyze(file);
          add([
            {
              ...result,
              id: batch ? crypto.randomUUID() : group,
              batch_id: batch ? group : null,
              filename: file.name,
              imported: false,
            },
          ]);
          if (!id) {
            history.replaceState(null, "", "?id=" + group);
            setId(group);
          }
        } catch (error) {
          if (error instanceof PauseBatchError) {
            failed.push(
              { file, error: error.message },
              ...files.slice(i + 1).map(({ file }) => ({ file })),
            );
            break;
          }
          failed.push({
            file,
            error: error instanceof Error ? error.message : "Analysis failed.",
          });
        }
      }
      setFiles(failed);
    },
  });
  useEffect(() => {
    if (!work.isPending) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [work.isPending]);
  function choose(selection: File[]) {
    if (!selection.length) return;
    const next = batch
      ? [...files, ...selection.map((file) => ({ file }))]
      : selection.map((file) => ({ file }));
    if (
      next.length > (batch ? 20 : 1) ||
      next.some(
        ({ file }) =>
          !file.size ||
          file.size > 4194304 ||
          file.name.length > 255 ||
          !/^.+\.(pdf|docx)$/i.test(file.name),
      )
    ) {
      setIssue(
        Error(
          "Choose " +
            (batch
              ? "up to 20 non-empty PDF or DOCX files"
              : "one non-empty PDF or DOCX file") +
            " up to 4 MiB each.",
        ),
      );
      return;
    }
    setIssue(null);
    work.reset();
    setFiles(next);
  }
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>
            {batch ? "Batch review" : id ? "Resume report" : "Upload resume"}
          </h1>
          {!id && (
            <p className="muted mt-2">
              {batch
                ? "Compare up to 20 resumes in a single ranked list."
                : "Get a score, a category breakdown and practical suggestions."}
            </p>
          )}
        </div>
        {!id && !work.isPending && !files.length && (
          <Button variant="outline" asChild>
            <a href={batch ? "/upload.html" : "/batch.html"}>
              {batch ? <UploadIcon /> : <Layers />}
              {batch ? "Single resume" : "Batch review"}
            </a>
          </Button>
        )}
        {id && !work.isPending && (
          <Button variant="outline" asChild>
            <a href={batch ? "/batch.html" : "/upload.html"}>
              {batch ? "New batch" : "Upload another"}
            </a>
          </Button>
        )}
      </div>
      <Problem error={issue ?? work.error} />
      {work.isPending ? (
        <div className="panel" role="status">
          <p className="flex items-center gap-3 font-semibold">
            <LoaderCircle className="motion-safe:animate-spin text-primary" />
            Analyzing {progress + 1} of {files.length}
          </p>
          <p className="muted my-3">{files[progress]?.file.name}</p>
          {batch && (
            <progress
              className="w-full h-2"
              aria-label="Files processed"
              value={progress}
              max={files.length || 1}
            />
          )}
          <p className="muted mt-2">
            Keep this tab open. Finished reports are added to Results as you go.
          </p>
        </div>
      ) : !id || files.length > 0 ? (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="panel space-y-5">
            {!id && <FilePicker batch={batch} choose={choose} />}
            {!!files.length && (
              <p className="text-sm font-semibold">
                {batch
                  ? files.length + " of 20 files selected"
                  : "Selected file"}
              </p>
            )}
            {files.map(({ file, error }, i) => (
              <div
                key={i}
                className="flex items-center gap-3 rounded-xl border border-stone-200 p-3"
              >
                <FileText className="text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{file.name}</p>
                  <p className="muted">
                    {Math.ceil(file.size / 1024).toLocaleString()} KiB
                  </p>
                  {error && (
                    <p role="alert" className="text-sm text-rose-700">
                      {error}
                    </p>
                  )}
                </div>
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
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-1 text-stone-500" size={19} />
              <p className="muted">
                Only analyze documents you have permission to review. Gemini
                receives resume text. Reports stay in this tab and may include
                personal information.
              </p>
            </div>
            <Button
              className="w-full"
              size="lg"
              disabled={!files.length}
              onClick={() => {
                setIssue(null);
                work.mutate();
              }}
            >
              <Sparkles />
              {files.some((f) => f.error)
                ? "Retry unfinished files"
                : batch
                  ? "Analyze batch"
                  : "Analyze resume"}
            </Button>
          </section>
          <aside className="panel">
            <h2 className="text-lg">Before you upload</h2>
            <ul className="mt-4 space-y-4">
              {[
                "Use a text-based PDF or DOCX. Scans without selectable text won’t work.",
                "Remove password protection from PDFs.",
                "Keep each resume at or below 4 MiB and within 15,000 characters.",
                ...(batch
                  ? [
                      "Keep this tab open while files are reviewed one at a time.",
                    ]
                  : []),
              ].map((tip) => (
                <li key={tip} className="muted flex gap-3">
                  <CheckCircle2 size={17} className="mt-1 text-teal-700" />
                  {tip}
                </li>
              ))}
            </ul>
            <p className="muted mt-5 border-t border-stone-200 pt-4">
              Download your results before closing this tab. A JSON export lets
              you restore them later.
            </p>
          </aside>
        </div>
      ) : (
        !items.length && (
          <p className="muted">
            This report is no longer available in this tab.
          </p>
        )
      )}
      <Reports items={items} />
    </div>
  );
}
