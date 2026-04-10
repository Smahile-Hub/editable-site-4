"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Notice = {
  kind: "error" | "success";
  message: string;
} | null;

export function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice(null);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "same-origin",
        body: JSON.stringify({ password }),
      });
      const payload = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(payload?.error ?? "Invalid password.");
      }

      setNotice({
        kind: "success",
        message: "Login successful. Redirecting to the editor...",
      });
      router.push("/admin");
      router.refresh();
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Could not sign in right now.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-[2rem] border border-slate-200/70 bg-[rgba(255,255,255,0.76)] p-8 shadow-2xl shadow-amber-950/10 backdrop-blur">
        <p className="text-xs font-semibold uppercase tracking-[0.32em] text-amber-700">
          Admin login
        </p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-slate-950">
          Enter the builder
        </h1>
        <p className="mt-4 text-sm leading-7 text-slate-600">
          This MVP uses a simple password gate. Set <code>ADMIN_PASSWORD</code>{" "}
          in <code>.env.local</code> to replace the default local password.
        </p>

        <form className="mt-8 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-slate-700">
              Password
            </span>
            <input
              autoFocus
              className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-amber-500"
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Enter admin password"
              type="password"
              value={password}
            />
          </label>

          {notice ? (
            <div
              className={[
                "rounded-2xl border px-4 py-3 text-sm",
                notice.kind === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-rose-200 bg-rose-50 text-rose-900",
              ].join(" ")}
            >
              {notice.message}
            </div>
          ) : null}

          <button
            className="w-full rounded-2xl bg-slate-950 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Signing in..." : "Open admin"}
          </button>
        </form>
      </div>
    </main>
  );
}
