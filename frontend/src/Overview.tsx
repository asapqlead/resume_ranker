import { useQuery } from "@tanstack/react-query";
import {
  ArrowUpRight,
  FileCheck,
  Files,
  Layers,
  ChartPie,
  FileUp,
} from "lucide-react";
import { request } from "@/lib/api";
import { Landscape } from "@/components/Landscape";
import { Problem } from "@/components/Shared";
import { Button } from "@/components/ui/button";

interface Stats {
  total_resumes: number;
  analyzed_resumes: number;
  analysis_rate: number;
}
export function Overview() {
  const stats = useQuery({
    queryKey: ["stats"],
    queryFn: () => request<Stats>("/stats"),
  });
  const data = stats.data;
  return (
    <>
      <div className="sky relative isolate overflow-hidden rounded-3xl p-7 pb-36 text-white sm:p-12 sm:pb-40 md:pb-12">
        <div className="absolute inset-0 -z-10 md:-top-[82%] md:left-[42%] md:[mask-image:linear-gradient(to_right,transparent,black_32%)]">
          <Landscape />
        </div>
        <h1 className="max-w-md text-4xl tracking-tighter sm:text-5xl">
          Résumé workspace
        </h1>
        <p className="mt-4 mb-7 max-w-md leading-7 text-indigo-50">
          Get feedback on a single résumé or review up to 20 documents side by
          side.
        </p>
        <div className="flex flex-wrap gap-3">
          <Button
            asChild
            className="bg-white text-indigo-950 hover:bg-indigo-50"
          >
            <a href="/upload.html">
              <FileUp />
              Upload résumé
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
        <h2>Your activity</h2>
        <Button variant="ghost" asChild>
          <a href="/results.html">
            View results <ArrowUpRight />
          </a>
        </Button>
      </div>
      <Problem error={stats.error} />
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: "Total résumés", value: data?.total_resumes, icon: Files },
          { label: "Analyzed", value: data?.analyzed_resumes, icon: FileCheck },
          {
            label: "Analysis rate",
            value: data && Math.round(data.analysis_rate) + "%",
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
    </>
  );
}
