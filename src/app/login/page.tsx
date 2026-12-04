"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { KeyRound, ShieldCheck, User, Compass } from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { cn } from "@/lib/utils";

const DEMO_ACCOUNTS = [
  {
    role: "Administrator",
    email: "admin@citylife.ai",
    pass: "Admin@123456",
    desc: "Admin Console, Report Moderation, CSV Import & Alert Broadcasts",
    icon: ShieldCheck,
    dest: "/admin",
  },
  {
    role: "Resident",
    email: "resident@citylife.ai",
    pass: "Resident@123456",
    desc: "Bookmarks, Incident Submissions, Dashboard Notifications",
    icon: User,
    dest: "/dashboard",
  },
  {
    role: "Tourist",
    email: "tourist@citylife.ai",
    pass: "Tourist@123456",
    desc: "Tour Itineraries, Favorites, Navigation",
    icon: Compass,
    dest: "/map",
  },
];

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirect = searchParams.get("redirect");
  const { refreshSession } = useSession();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"RESIDENT" | "TOURIST">("RESIDENT");
  const [locality, setLocality] = useState("Shivajinagar");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submitCredentials(
    targetEmail: string,
    targetPassword: string,
    fallbackDest = "/dashboard"
  ) {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      await refreshSession();
      router.push(redirect || fallbackDest);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "login") {
      await submitCredentials(email, password);
      return;
    }

    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role, locality }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      await refreshSession();
      router.push(redirect || "/dashboard");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Auth Card */}
        <section className="rounded-2xl border border-city-border bg-city-card p-6 sm:p-8 lg:col-span-6">
          <div className="mb-6 flex items-center justify-between">
            <h1 className="flex items-center gap-2 text-xl font-bold text-white">
              <KeyRound className="h-5 w-5 text-city-primary" />
              {mode === "login" ? "Sign In to City Life AI" : "Create Civic Account"}
            </h1>
            <div className="inline-flex rounded-lg border border-city-border bg-city-bg p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={cn(
                  "rounded-md px-3 py-1 font-medium",
                  mode === "login"
                    ? "bg-city-primary text-slate-950"
                    : "text-slate-300"
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("register")}
                className={cn(
                  "rounded-md px-3 py-1 font-medium",
                  mode === "register"
                    ? "bg-city-primary text-slate-950"
                    : "text-slate-300"
                )}
              >
                Register
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4 text-sm">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs text-slate-300">
                    Full Name
                  </label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Sharma"
                    className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Account Type
                    </label>
                    <select
                      value={role}
                      onChange={(e) =>
                        setRole(e.target.value as "RESIDENT" | "TOURIST")
                      }
                      className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
                    >
                      <option value="RESIDENT">Resident</option>
                      <option value="TOURIST">Tourist</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-slate-300">
                      Locality
                    </label>
                    <input
                      value={locality}
                      onChange={(e) => setLocality(e.target.value)}
                      className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Email Address
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="resident@citylife.ai"
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">
                Password
              </label>
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-city-primary py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50"
            >
              {loading
                ? "Please wait..."
                : mode === "login"
                ? "Sign In"
                : "Create Account"}
            </button>
          </form>
        </section>

        {/* One-Click Demo Accounts */}
        <section className="space-y-4 rounded-2xl border border-city-border bg-city-card p-6 sm:p-8 lg:col-span-6">
          <div>
            <h2 className="text-lg font-bold text-white">
              One-Click Demo Personas
            </h2>
            <p className="text-xs text-slate-400">
              Test role-based permissions immediately with pre-seeded municipal
              accounts.
            </p>
          </div>

          <div className="space-y-3">
            {DEMO_ACCOUNTS.map((acc) => {
              const Icon = acc.icon;
              return (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitCredentials(acc.email, acc.pass, acc.dest)
                  }
                  className="flex w-full items-start gap-3 rounded-xl border border-city-border bg-city-bg p-4 text-left transition hover:border-city-primary/60 hover:bg-city-surface"
                >
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-city-primary/15 text-city-primary">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-white">
                        {acc.role}
                      </span>
                      <span className="rounded bg-city-card px-2 py-0.5 font-mono text-[10px] text-city-primary">
                        {acc.email}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">{acc.desc}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl px-6 py-12 text-sm text-slate-400">
          Loading sign-in portal...
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
