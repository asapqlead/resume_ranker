import { useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useIsMutating,
} from "@tanstack/react-query";
import {
  LayoutGrid,
  Upload as UploadIcon,
  Layers,
  ChartColumn,
  Trash2,
  CircleHelp,
  X,
  ShieldCheck,
} from "lucide-react";
import { clear, useReports } from "@/lib/session";
import { Brand } from "@/components/Shared";
import { Button } from "@/components/ui/button";
import { Overview } from "./Overview";
import { Results } from "./Results";
import { Upload } from "./Upload";
import "./style.css";
const pages = [
  { href: "/", name: "Overview", icon: LayoutGrid },
  { href: "/upload.html", name: "Upload", icon: UploadIcon },
  { href: "/batch.html", name: "Batch review", icon: Layers },
  { href: "/results.html", name: "Results", icon: ChartColumn },
];
const path = location.pathname.replace("/index.html", "/");
const client = new QueryClient({
  defaultOptions: {
    mutations: { retry: false, networkMode: "always", gcTime: 0 },
  },
});
// Restored history entries must not show reports cleared on a later page.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) location.reload();
});
function App() {
  const { reports, warning } = useReports();
  const [session, setSession] = useState(0);
  const help = useRef<HTMLDialogElement>(null);
  const busy = useIsMutating() > 0;
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="shell flex flex-wrap items-center justify-between gap-y-1 max-lg:pt-3">
          <Brand />
          <nav
            className="order-last flex w-full justify-between gap-1 lg:order-none lg:w-auto lg:gap-7"
            aria-label="Main"
          >
            {pages.map(({ href, name, icon: Icon }) => (
              <a
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="nav-link"
              >
                <Icon size={18} />
                {name}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-1 sm:gap-3">
            <Button
              aria-label="Workspace help"
              title="Workspace help"
              size="icon"
              variant="ghost"
              onClick={() => help.current?.showModal()}
              className="[&_svg]:size-5"
            >
              <CircleHelp />
            </Button>
            <span className="h-5 border-l border-stone-200" />
            <Button
              className="max-sm:size-11 max-sm:px-0"
              aria-label="Clear session"
              title="Clear session"
              size="sm"
              variant="ghost"
              disabled={busy || (!reports.length && !warning)}
              onClick={() => {
                if (
                  confirm(
                    "Clear all SmartRecruit results from this tab? Download a JSON copy first if you want to restore them.",
                  )
                ) {
                  clear();
                  setSession((n) => n + 1);
                }
              }}
            >
              <Trash2 />
              <span className="max-sm:sr-only">Clear session</span>
            </Button>
          </div>
        </div>
      </header>
      <dialog
        ref={help}
        aria-labelledby="guide"
        className="panel m-auto w-[min(92%,30rem)] space-y-5 text-stone-900"
      >
        <div className="flex items-center justify-between">
          <h2 id="guide">Workspace help</h2>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Close help"
            onClick={() => help.current?.close()}
          >
            <X />
          </Button>
        </div>
        {[
          [
            "Review a resume",
            "Upload a text-based PDF or DOCX, then select Analyze resume. Batch review accepts up to 20 files. Keep the tab open until analysis finishes.",
          ],
          [
            "Understand scores",
            "Each report covers completeness, technical skills, experience, education and presentation. Scores measure document quality only.",
          ],
          [
            "Save your work",
            "Reports are stored in this tab. Export JSON from Results to restore them later, CSV for a spreadsheet or PDF for reading.",
          ],
          [
            "Protect personal data",
            "Gemini receives resume text that may include personal information. Review only documents you have permission to use. Clear session removes reports from this tab and leaves downloads intact.",
          ],
        ].map(([title, body]) => (
          <section key={title}>
            <h3 className="font-semibold">{title}</h3>
            <p className="muted mt-1">{body}</p>
          </section>
        ))}
      </dialog>
      <main
        key={session}
        className="shell space-y-6 py-6 md:space-y-8 md:py-10"
      >
        {warning && (
          <p role="alert" className="rounded-xl bg-amber-100 p-4">
            {warning}
          </p>
        )}
        {path === "/results.html" ? (
          <Results />
        ) : path === "/upload.html" || path === "/batch.html" ? (
          <Upload batch={path === "/batch.html"} />
        ) : (
          <Overview />
        )}
        <footer className="flex items-center justify-center gap-2 border-t border-stone-200 pt-6 text-[13px] leading-5 text-stone-600">
          <ShieldCheck size={17} />
          Scores reflect resume quality only. Hiring decisions require human
          review.
        </footer>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <App />
  </QueryClientProvider>,
);
