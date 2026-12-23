import { Files, Upload, Layers } from "lucide-react";
import { Import, Reports } from "@/components/Reports";
import { useReports } from "@/lib/session";
import { Button } from "@/components/ui/button";
export function Results() {
  const { reports } = useReports();
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1>Results</h1>
          <p className="muted mt-2">
            Download reports before closing this tab. Import a JSON export to
            restore them.
          </p>
        </div>
        <Import />
      </div>
      {reports.length ? (
        <Reports items={reports} manage />
      ) : (
        <section className="panel flex flex-col items-center gap-4 text-center !py-16">
          <Files className="mb-2 size-16 rounded-2xl bg-orange-50 p-4 text-primary" />
          <h2>No reports yet</h2>
          <p className="muted max-w-sm">
            Review a resume to see its score and feedback here, or import a
            saved SmartRecruit JSON file.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <a href="/upload.html">
                <Upload />
                Upload resume
              </a>
            </Button>
            <Button variant="outline" asChild>
              <a href="/batch.html">
                <Layers />
                Start batch
              </a>
            </Button>
          </div>
        </section>
      )}
    </>
  );
}
