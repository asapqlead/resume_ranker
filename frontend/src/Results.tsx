import { useRef, useState } from "react";
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { FileText, Trash2, X } from "lucide-react";
import {
  apiResponse,
  request,
  analyze,
  confirmUpload,
  type Resume,
  type Analysis,
} from "@/lib/api";
import { Problem, Report } from "@/components/Shared";
import { Button } from "@/components/ui/button";

function Details({ row }: { row: Resume }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const { data, error, isPending } = useQuery({
    queryKey: ["details", row.id],
    queryFn: () => request<{ analysis: Analysis }>("/resumes/" + row.id),
    enabled: open,
  });
  return (
    <>
      <Button
        size="sm"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        View details
      </Button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby={"title-" + row.id}
        className="panel fixed m-auto max-h-[85dvh] w-[92vw] max-w-xl"
      >
        <div className="flex items-start justify-between gap-2">
          <h2 id={"title-" + row.id}>{row.filename}</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </Button>
        </div>
        {isPending && <p role="status">Loading report…</p>}
        <Problem error={error} />
        {data?.analysis && <Report data={data.analysis} />}
      </dialog>
    </>
  );
}

function Result({ row }: { row: Resume }) {
  const client = useQueryClient();
  const action = useMutation({
    mutationFn: async (remove: boolean) => {
      if (remove) await apiResponse("/resumes/" + row.id, "DELETE");
      else if (row.status === "uploading") await confirmUpload(row.id);
      else await analyze(row.id);
    },
    onSettled: () => client.invalidateQueries({ queryKey: ["resumes"] }),
  });
  return (
    <article className="py-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <FileText className="text-primary" />
          <div className="min-w-0">
            <h3 className="font-semibold">{row.filename}</h3>
            <p className="muted">
              {new Date(row.upload_date).toLocaleString()} ·{" "}
              <span className="capitalize">{row.status}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {row.batch_id && (
            <Button asChild variant="ghost" size="sm">
              <a href={"/batch.html?id=" + encodeURIComponent(row.batch_id)}>
                View batch
              </a>
            </Button>
          )}
          {row.is_analyzed ? (
            <>
              <strong className="mr-2 text-primary">{row.score}/100</strong>
              <Details row={row} />
            </>
          ) : (
            row.status !== "deleting" && (
              <Button
                size="sm"
                variant="outline"
                disabled={action.isPending}
                onClick={() => action.mutate(false)}
              >
                {action.isPending
                  ? "Working…"
                  : row.status === "uploading"
                    ? "Check upload"
                    : "Analyze"}
              </Button>
            )
          )}
          <Button
            size={row.status === "deleting" ? "sm" : "icon"}
            variant="destructive"
            disabled={action.isPending}
            aria-label={"Delete " + row.filename}
            onClick={() => {
              if (confirm("Delete this file and its analysis?"))
                action.mutate(true);
            }}
          >
            <Trash2 />
            {row.status === "deleting" ? "Retry deletion" : null}
          </Button>
        </div>
      </div>
      <Problem error={action.error} />
    </article>
  );
}
export function Results() {
  const [filter, setFilter] = useState("All");
  const records = useInfiniteQuery({
    queryKey: ["resumes"],
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      request<Resume[]>("/resumes?offset=" + pageParam),
    getNextPageParam: (last, _pages, offset) =>
      last.length === 50 ? offset + last.length : undefined,
  });
  const rows = records.data?.pages
    .flat()
    .filter(
      (row) => filter === "All" || row.is_analyzed === (filter === "Analyzed"),
    );
  return (
    <>
      <h1>Results</h1>
      <section className="panel">
        <div className="mb-2 flex flex-wrap gap-1">
          {["All", "Analyzed", "Unfinished"].map((option) => (
            <Button
              key={option}
              variant={filter === option ? "default" : "ghost"}
              size="sm"
              aria-pressed={filter === option}
              onClick={() => setFilter(option)}
            >
              {option}
            </Button>
          ))}
        </div>
        <Problem error={records.error} />
        {records.isPending && <p role="status">Loading results…</p>}
        <div className="divide-y divide-slate-200">
          {rows?.map((row) => (
            <Result row={row} key={row.id} />
          ))}
        </div>
        {rows?.length === 0 && (
          <p className="muted py-10 text-center">
            {records.hasNextPage
              ? "No matches in the loaded results."
              : "No résumés in this view."}
          </p>
        )}
        {records.hasNextPage && (
          <Button
            variant="outline"
            disabled={records.isFetching}
            onClick={() => records.fetchNextPage()}
          >
            Load more
          </Button>
        )}
      </section>
    </>
  );
}
