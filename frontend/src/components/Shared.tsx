import { FileCheck2, CircleAlert } from "lucide-react";
import { extremes, type Analysis } from "@/lib/api";
export function Brand() {
  return (
    <a
      href="/"
      className="inline-flex items-center gap-2.5 text-[22px] font-bold tracking-tight"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary text-white shadow-sm">
        <FileCheck2 size={24} />
      </span>{" "}
      SmartRecruit
    </a>
  );
}
export function Problem({ error }: { error: Error | null }) {
  return (
    error && (
      <div
        role="alert"
        className="my-4 flex items-start gap-2 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"
      >
        <CircleAlert size={18} />
        <p>{error.message}</p>
      </div>
    )
  );
}
export function Report({ data }: { data: Analysis }) {
  return (
    <div className="mt-5 space-y-6">
      <div className="flex items-baseline justify-between rounded-xl bg-indigo-50 p-4 text-indigo-800">
        Overall score{" "}
        <strong className="text-2xl">{data.overall_score}/100</strong>
      </div>
      <p className="muted">{extremes(data)}</p>
      <div className="space-y-3">
        {Object.entries(data.category_scores).map(([name, value]) => (
          <label className="block text-sm capitalize" key={name}>
            {name.replaceAll("_", " ")}
            <span className="float-right font-semibold">{value}/100</span>
            <progress
              value={value}
              max="100"
              className="mt-1 block h-2 w-full"
            />
          </label>
        ))}
      </div>
      {data.skills.length > 0 && (
        <p className="muted">Extracted skills · {data.skills.join(" · ")}</p>
      )}
      <div>
        <h3 className="mb-2 font-semibold">Feedback</h3>
        <p className="muted whitespace-pre-line">{data.feedback}</p>
      </div>
      {(data.experience.length > 0 || data.education.length > 0) && (
        <details>
          <summary className="font-semibold">Extracted excerpts</summary>
          {[
            { label: "Experience", lines: data.experience },
            { label: "Education", lines: data.education },
          ].map(
            ({ label, lines }) =>
              lines.length > 0 && (
                <div key={label} className="mt-3">
                  <h4 className="text-sm font-semibold">{label}</h4>
                  <ul className="muted list-disc pl-5">
                    {lines.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </details>
      )}
      {data.suggestions.length > 0 && (
        <div>
          <h3 className="font-semibold">Suggestions</h3>
          <ul className="muted mt-2 list-disc space-y-2 pl-5">
            {data.suggestions.map((tip, i) => (
              <li key={i}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
