import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
} from "lucide-react";
import { signIn, type Config } from "@/lib/api";
import { Brand, Problem } from "@/components/Shared";
import { Landscape } from "@/components/Landscape";
import { Button } from "@/components/ui/button";

export function SignIn({
  config,
  error,
  retry,
}: {
  config?: Config;
  error: Error | null;
  retry: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const login = useMutation({
    mutationFn: (form: FormData) =>
      signIn(config!, String(form.get("email")), String(form.get("password"))),
  });
  return (
    <main className="grid min-h-dvh bg-white lg:grid-cols-2">
      <aside className="sky relative hidden min-h-[680px] overflow-hidden p-[5vw] text-white lg:block">
        <Brand />
        <div className="relative z-10 mt-[11vh]">
          <h2 className="text-[clamp(42px,4.5vw,78px)] leading-[1.06] font-semibold tracking-[-.055em]">
            A clearer view of
            <br />
            every résumé.
          </h2>
          <p className="mt-5 max-w-[400px] text-lg leading-7 text-indigo-50">
            Review one résumé or compare a batch with AI feedback and scores
            across five categories.
          </p>
        </div>
        <Landscape />
      </aside>
      <section className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-[400px]">
          <div className="mb-14 lg:hidden">
            <Brand />
          </div>
          <h1 className="text-4xl tracking-[-.045em]">Welcome back</h1>
          <p className="mt-3 mb-9 text-slate-500">
            Sign in to your SmartRecruit workspace.
          </p>
          <form
            className="space-y-6"
            onSubmit={(e) => {
              e.preventDefault();
              if (config) login.mutate(new FormData(e.currentTarget));
            }}
          >
            <label className="block text-sm font-semibold">
              Email address
              <span className="relative mt-2 block font-normal">
                <Mail
                  size={18}
                  className="absolute top-4 left-4 text-slate-400"
                />
                <input
                  className="field pl-11"
                  type="email"
                  name="email"
                  autoComplete="username"
                  required
                  placeholder="you@example.com"
                />
              </span>
            </label>
            <div>
              <label htmlFor="password" className="text-sm font-semibold">
                Password
              </label>
              <div className="relative mt-2">
                <LockKeyhole
                  size={18}
                  className="absolute top-4 left-4 text-slate-400"
                />
                <input
                  id="password"
                  className="field px-11"
                  type={visible ? "text" : "password"}
                  name="password"
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  className="absolute top-1.5 right-2"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </Button>
              </div>
            </div>
            <Problem error={login.error ?? error} />
            {error ? (
              <Button type="button" onClick={retry} className="w-full">
                Retry connection
              </Button>
            ) : (
              <Button
                size="lg"
                className="w-full"
                disabled={!config || login.isPending}
              >
                {login.isPending ? "Signing in…" : "Sign in"}
                <ArrowRight />
              </Button>
            )}
          </form>
          <div className="mt-9 flex items-center justify-center gap-2 border-t border-slate-200 pt-6 text-sm text-slate-500">
            <ShieldCheck size={17} />
            Access is by invitation only
          </div>
        </div>
      </section>
    </main>
  );
}
