import { createRoot } from "react-dom/client";
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { LayoutDashboard, FileUp, Layers, Files, LogOut } from "lucide-react";
import { request, signOut, token, type Config } from "@/lib/api";
import { Brand } from "@/components/Shared";
import { Button } from "@/components/ui/button";
import { SignIn } from "./SignIn";
import { Overview } from "./Overview";
import { Results } from "./Results";
import { Upload } from "./Upload";
import "./style.css";

const pages = [
  { href: "/", name: "Overview", icon: LayoutDashboard },
  { href: "/upload.html", name: "Upload", icon: FileUp },
  { href: "/batch.html", name: "Batch review", icon: Layers },
  { href: "/results.html", name: "Results", icon: Files },
];
const path = location.pathname.replace("/index.html", "/");
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
// History can restore a page rendered under an earlier session.
window.addEventListener("pageshow", (event) => {
  if (event.persisted && token !== sessionStorage.getItem("recruit-token"))
    location.reload();
});
function App() {
  const config = useQuery({
    queryKey: ["config"],
    queryFn: () => request<Config>("/config"),
    staleTime: Infinity,
  });
  const logout = useMutation({ mutationFn: signOut });
  if (token && config.isPending)
    return (
      <p className="p-10" role="status">
        Opening workspace…
      </p>
    );
  if (!token || !config.data)
    return (
      <SignIn
        config={config.data}
        error={config.error}
        retry={config.refetch}
      />
    );
  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-y-3 px-4 pt-4 md:px-8 lg:py-4">
          <Brand />
          <nav
            className="order-last flex w-full justify-between gap-1 pb-2 lg:order-none lg:w-auto lg:pb-0"
            aria-label="Main"
          >
            {pages.map(({ href, name, icon: Icon }) => (
              <a
                key={href}
                href={href}
                aria-current={path === href ? "page" : undefined}
                className="flex items-center gap-2 rounded-lg px-1.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 aria-current:bg-indigo-50 aria-current:text-primary sm:px-4 sm:text-sm"
              >
                <Icon size={17} className="hidden sm:block" />
                {name}
              </a>
            ))}
          </nav>
          <Button
            variant="ghost"
            disabled={logout.isPending}
            onClick={() => logout.mutate(config.data)}
          >
            <LogOut />
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-7 px-4 py-9 md:px-8 md:py-12">
        {path === "/results.html" ? (
          <Results />
        ) : path === "/upload.html" || path === "/batch.html" ? (
          <Upload config={config.data} batch={path === "/batch.html"} />
        ) : (
          <Overview />
        )}
        <footer className="border-t border-slate-200 pt-5 text-center text-xs leading-5 text-slate-500">
          Scores reflect résumé quality only. Hiring decisions require human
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
