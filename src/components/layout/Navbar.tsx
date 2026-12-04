"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  CloudSun,
  Compass,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map,
  Menu,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { cn } from "@/lib/utils";

interface QuickWeather {
  temperatureC: number;
  condition: string;
  aqi: number;
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, unreadCount, logout, setAssistantOpen } = useSession();
  const [weather, setWeather] = useState<QuickWeather | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    fetch("/api/telemetry")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.weather) setWeather(d.weather);
      })
      .catch(() => {});
  }, []);

  const navItems = [
    { href: "/", label: "Overview", icon: Compass },
    { href: "/map", label: "2D/3D Map", icon: Map },
    { href: "/directory", label: "Directory", icon: Compass },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/safety", label: "Safety", icon: ShieldAlert },
  ];

  async function handleLogout() {
    await logout();
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-40 border-b border-city-border bg-city-bg/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-city-primary to-city-accent text-slate-950 font-bold shadow-lg shadow-city-primary/20">
              CL
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold tracking-wide text-white">
                City Life AI
              </span>
              <span className="hidden text-[10px] uppercase tracking-widest text-city-primary sm:block">
                Smart Urban OS
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-1 lg:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-city-surface text-city-primary border border-city-primary/30"
                      : "text-slate-300 hover:bg-city-card hover:text-white"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}

            {user && (
              <Link
                href="/dashboard"
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname === "/dashboard"
                    ? "bg-city-surface text-city-primary border border-city-primary/30"
                    : "text-slate-300 hover:bg-city-card hover:text-white"
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
            )}

            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                className={cn(
                  "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  pathname === "/admin"
                    ? "bg-amber-500/20 text-amber-300 border border-amber-400/40"
                    : "text-amber-300/90 hover:bg-amber-500/10"
                )}
              >
                <ShieldCheck className="h-4 w-4" />
                Admin
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-2.5">
          {weather && (
            <div className="hidden items-center gap-2 rounded-lg border border-city-border bg-city-card px-3 py-1.5 text-xs text-slate-300 xl:flex">
              <CloudSun className="h-4 w-4 text-city-primary" />
              <span className="font-semibold text-white">
                {weather.temperatureC}°C
              </span>
              <span className="text-slate-400">{weather.condition}</span>
              <span className="rounded bg-city-surface px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                AQI {weather.aqi}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setAssistantOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-city-primary/40 bg-city-primary/10 px-3 py-1.5 text-xs font-semibold text-city-primary transition hover:bg-city-primary/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>AI Assistant</span>
          </button>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/dashboard"
                className="relative flex items-center gap-2 rounded-lg border border-city-border bg-city-card px-2.5 py-1.5 text-xs text-slate-200 hover:border-city-primary/40"
              >
                <Bell className="h-3.5 w-3.5 text-city-electric" />
                <span className="max-w-[110px] truncate font-medium">
                  {user.name}
                </span>
                <span className="rounded bg-city-surface px-1.5 py-0.5 text-[10px] font-semibold text-city-primary">
                  {user.role}
                </span>
                {unreadCount > 0 && (
                  <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-city-danger px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="rounded-lg border border-city-border bg-city-card p-2 text-slate-400 hover:border-red-500/40 hover:text-red-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-city-accent px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-500"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Sign In</span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-lg border border-city-border p-1.5 text-slate-300 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-city-border bg-city-card px-4 py-3 lg:hidden">
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-city-surface"
              >
                {item.label}
              </Link>
            ))}
            {user && (
              <Link
                href="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-slate-200 hover:bg-city-surface"
              >
                Dashboard ({unreadCount} unread)
              </Link>
            )}
            {user?.role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm text-amber-300 hover:bg-amber-500/10"
              >
                Municipal Admin Console
              </Link>
            )}
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  handleLogout();
                }}
                className="mt-1 rounded-lg border border-red-500/30 px-3 py-2 text-left text-sm text-red-400"
              >
                Sign Out ({user.email})
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
