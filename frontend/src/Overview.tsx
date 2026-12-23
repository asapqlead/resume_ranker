import { useReports } from "@/lib/session";
import {
  ArrowRight,
  Trophy,
  Files,
  Layers,
  ChartNoAxesColumn,
  Upload,
  FolderOpen,
  FileText,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import { Landscape } from "@/components/Landscape";
import { Import } from "@/components/Reports";
import { Button } from "@/components/ui/button";

export function Overview() {
  const { reports } = useReports();
  const scores = reports.map((row) => row.overall_score);
  const recent = [...reports]
    .sort((a, b) => Date.parse(b.analysis_date) - Date.parse(a.analysis_date))
    .slice(0, 3);
  return (
    <>
      <section className="hero relative isolate overflow-hidden rounded-[22px]">
        <Landscape />
        <div className="hero-copy">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[.12em] text-primary uppercase">
            <Sparkles size={16} /> AI resume analysis
          </div>
          <h1 className="text-[clamp(1.8rem,4vw,3.25rem)] leading-[1.1] tracking-[-.055em]">
            Resume workspace
          </h1>
          <p className="mt-4 max-w-[420px] leading-relaxed text-stone-700">
            Get detailed feedback on one resume or compare up to 20 at once.
            Your reports stay in this tab.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <a href="/upload.html">
                <Upload />
                Upload resume
              </a>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a href="/batch.html">
                <Layers />
                Start batch
              </a>
            </Button>
          </div>
        </div>
      </section>
      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2>Session overview</h2>
          <a
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary hover:underline"
            href="/results.html"
          >
            View results <ArrowRight size={16} />
          </a>
        </div>
        <div className="grid gap-3 sm:grid-cols-3 lg:gap-5">
          {[
            {
              label: "Total resumes",
              value: reports.length,
              icon: Files,
              color: "bg-orange-100/75 text-orange-700",
            },
            {
              label: "Highest score",
              value: reports.length ? Math.max(...scores) : "—",
              icon: Trophy,
              color: "bg-violet-100/80 text-violet-700",
            },
            {
              label: "Average score",
              value: reports.length
                ? (scores.reduce((a, b) => a + b, 0) / reports.length).toFixed(
                    1,
                  )
                : "—",
              icon: ChartNoAxesColumn,
              color: "bg-teal-100/70 text-teal-700",
            },
          ].map(({ label, value, icon: Icon, color }) => (
            <article
              key={label}
              className="panel flex items-center gap-4 max-sm:py-3 sm:max-md:flex-col sm:max-md:items-start"
            >
              <span
                className={
                  "grid size-12 shrink-0 place-items-center rounded-2xl " +
                  color
                }
              >
                <Icon size={24} />
              </span>
              <div className="flex flex-1 items-center justify-between sm:block">
                <h3 className="text-sm font-medium text-stone-600">{label}</h3>
                <strong className="block text-3xl font-semibold tracking-tight tabular-nums sm:mt-1">
                  {value}
                  {value !== "—" && label !== "Total resumes" && (
                    <span className="ml-1 text-sm font-medium text-stone-500">
                      / 100
                    </span>
                  )}
                </strong>
              </div>
            </article>
          ))}
        </div>
      </section>
      {!!recent.length && (
        <section className="panel">
          <h2 className="mb-3">Recent reports</h2>
          {recent.map((row) => (
            <a
              key={row.id}
              className="flex items-center gap-3 border-t border-stone-100 py-4 text-sm hover:text-primary"
              href={"/upload.html?id=" + row.id}
            >
              <FileText size={20} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{row.filename}</p>
                <p className="muted">
                  {new Date(row.analysis_date).toLocaleString()}
                  {row.imported && " · Imported"}
                </p>
              </div>
              <span className="font-semibold">{row.overall_score}/100</span>
              <ChevronRight size={18} />
            </a>
          ))}
        </section>
      )}
      <section className="panel flex flex-wrap items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <span className="hidden size-12 place-items-center rounded-2xl bg-stone-100 text-stone-600 sm:grid">
            <FolderOpen />
          </span>
          <div>
            <h2 className="text-lg">Restore reports</h2>
            <p className="muted mt-1">
              Import a saved JSON export without sending it to Gemini.
            </p>
          </div>
        </div>
        <Import />
      </section>
    </>
  );
}
