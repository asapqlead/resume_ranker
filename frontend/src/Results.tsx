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
        <section className="panel space-y-4 text-center">
          <h2>No reports in this tab</h2>
          <Button asChild>
            <a href="/upload.html">Analyze a résumé</a>
          </Button>
        </section>
      )}
    </>
  );
}
