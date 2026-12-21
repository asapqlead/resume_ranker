import { useReports } from "@/lib/session";
import {
  ArrowUpRight,
  Trophy,
  Files,
  Layers,
  ChartPie,
  FileUp,
} from "lucide-react";

import { Landscape } from "@/components/Landscape";
import { Import } from "@/components/Reports";
import { Button } from "@/components/ui/button";

export function Overview() {
  const { reports } = useReports();
  const scores = reports.map((row) => row.overall_score);
  return (
    <>
      <div className="sky relative isolate overflow-hidden rounded-3xl p-7 pb-36 text-white sm:p-12 sm:pb-40 md:pb-12">
        <div className="absolute inset-0 -z-10 md:-top-[82%] md:left-[42%] md:[mask-image:linear-gradient(to_right,transparent,black_32%)]">
          <Landscape />
        </div>
        <h1 className="max-w-md text-4xl tracking-tighter sm:text-5xl">
          Resume workspace
        </h1>
        <p className="mt-4 mb-7 max-w-md leading-7 text-indigo-50">
          Get feedback on a single resume or review up to 20 documents side by
          side. Results stay in this tab until you clear them or close it.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            asChild
            className="bg-white text-indigo-950 hover:bg-indigo-50"
          >
            <a href="/upload.html">
              <FileUp />
              Upload resume
            </a>
          </Button>
          <Button
            asChild
            className="border border-white/40 bg-indigo-950/30 hover:bg-indigo-950/60"
          >
            <a href="/batch.html">
              <Layers />
              Start batch
            </a>
          </Button>
        </div>
      </div>
      <div className="flex items-center justify-between">
        <h2>This session</h2>
        <Button variant="ghost" asChild>
          <a href="/results.html">
            View results <ArrowUpRight />
          </a>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total resumes", value: reports.length, icon: Files },
          {
            label: "Highest score",
            value: reports.length ? Math.max(...scores) : "—",
            icon: Trophy,
          },
          {
            label: "Average score",
            value: reports.length
              ? (scores.reduce((a, b) => a + b, 0) / reports.length).toFixed(1)
              : "—",
            icon: ChartPie,
          },
        ].map(({ label, value, icon: Icon }) => (
          <article key={label} className="panel flex items-center gap-5">
            <span className="rounded-xl bg-indigo-50 p-3 text-primary">
              <Icon />
            </span>
            <div>
              <h3 className="muted">{label}</h3>
              <strong className="text-3xl">{value ?? "—"}</strong>
            </div>
          </article>
        ))}
      </div>
      <div className="panel flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2>Restore reports</h2>
          <p className="muted">
            Open a saved JSON export without sending it to Gemini.
          </p>
        </div>
        <Import />
      </div>
    </>
  );
}
