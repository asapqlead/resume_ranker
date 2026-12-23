import mark from "@/mark.svg?inline";
import { CircleAlert } from "lucide-react";
import { extremes, type Analysis } from "@/lib/api";
export function Brand() {
  return (
    <a
      href="/"
      className="inline-flex items-center gap-2.5 text-[22px] font-bold tracking-tight"
    >
      <img src={mark} width="34" height="34" alt="" />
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
    <div className="mt-6 grid items-start gap-8 border-t border-stone-200 pt-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section className="space-y-5 min-w-0">
        <div className="flex flex-wrap items-baseline justify-between rounded-xl bg-orange-50 p-4 text-primary font-semibold">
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
                className="mt-2 block h-2 w-full"
              />
            </label>
          ))}
        </div>
      </section>
      <div className="space-y-6 min-w-0">
        {data.skills.length > 0 && (
          <section>
            <h3 className="font-semibold">Extracted skills</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {data.skills.map((skill, i) => (
                <li
                  key={i}
                  className="rounded-lg bg-teal-50 px-3 py-1.5 text-sm text-teal-900"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </section>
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
            <ul className="muted mt-2 list-decimal space-y-2 rounded-xl bg-stone-50 p-5 pl-10 marker:font-semibold marker:text-primary">
              {data.suggestions.map((tip, i) => (
                <li key={i}>{tip}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
