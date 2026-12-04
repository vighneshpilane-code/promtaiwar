"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Building2,
  CloudSun,
  Compass,
  Map,
  ShieldAlert,
  Sparkles,
  Wind,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";

interface AlertSummary {
  id: string;
  title: string;
  message: string;
  level: string;
}

interface TelemetrySummary {
  weather: {
    temperatureC: number;
    feelsLikeC: number;
    humidityPct: number;
    windKmh: number;
    condition: string;
    aqi: number;
    aqiCategory: string;
  };
  corridors: {
    id: string;
    name: string;
    congestionLevel: string;
    delayMinutes: number;
    avgSpeedKmh: number;
  }[];
}

const CAPABILITIES = [
  {
    href: "/map",
    title: "Interactive 2D & 3D Map",
    desc: "CartoDB Dark, OSM & Satellite tiles, Three.js 3D skyline rendering, and hazard-aware multimodal routing.",
    icon: Map,
  },
  {
    href: "/directory",
    title: "City Tourism Directory",
    desc: "Filter landmarks, dining, hotels, hospitals & transit with 3-way comparison and instant bookmarking.",
    icon: Compass,
  },
  {
    href: "/analytics",
    title: "Demographics & Cadastre",
    desc: "2010–2025 census visualizations, service accessibility index, and privacy-protected building footprints.",
    icon: BarChart3,
  },
  {
    href: "/safety",
    title: "Safety & Alerts Network",
    desc: "Real-time emergency broadcasts, community hazard upvoting, reporting, and corridor delay telemetry.",
    icon: ShieldAlert,
  },
  {
    href: "/analytics#cadastre",
    title: "Housing & Building Registry",
    desc: "Architectural footprints, floor heights, built years, and structural grades across municipal wards.",
    icon: Building2,
  },
  {
    href: "/login",
    title: "Resident & Admin Portals",
    desc: "One-click demo personas for Admin, Resident, and Tourist roles with notification tracking & CSV imports.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  const { setAssistantOpen } = useSession();
  const [alerts, setAlerts] = useState<AlertSummary[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetrySummary | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/api/alerts").then((r) => (r.ok ? r.json() : { alerts: [] })),
      fetch("/api/telemetry").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([alertData, telData]) => {
        setAlerts(alertData.alerts || []);
        if (telData) setTelemetry(telData);
      })
      .catch(() => {});
  }, []);

  const topAlert = alerts[0];

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {topAlert && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <div>
              <span className="mr-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                {topAlert.level}
              </span>
              <span className="font-semibold text-white">{topAlert.title}: </span>
              <span className="text-slate-300">{topAlert.message}</span>
            </div>
          </div>
          <Link
            href="/safety"
            className="text-xs font-semibold text-amber-300 hover:underline"
          >
            View all {alerts.length} alerts →
          </Link>
        </div>
      )}

      {/* Hero */}
      <section className="mb-12 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-7">
          <span className="inline-flex items-center rounded-full border border-city-primary/30 bg-city-card px-3 py-1 text-xs font-semibold tracking-wide text-city-primary">
            Explore Smarter • Travel Safer • Understand Your City
          </span>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
            Unified Smart-City Intelligence for Residents, Explorers & Planners.
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-slate-300">
            Navigate hazard-checked multimodal routes, inspect procedural 3D
            skylines, analyze 15-year ward demographics, and consult a grounded
            AI City Assistant backed by live municipal records.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/map"
              className="inline-flex items-center gap-2 rounded-lg bg-city-primary px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
            >
              Launch 2D/3D Explorer
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => setAssistantOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-city-border bg-city-card px-5 py-2.5 text-sm font-semibold text-white transition hover:border-city-primary/50"
            >
              <Sparkles className="h-4 w-4 text-city-primary" />
              Ask City Assistant
            </button>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-city-border bg-city-surface px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:text-white"
            >
              Demo Accounts
            </Link>
          </div>
        </div>

        {/* Live Telemetry Card */}
        <div className="rounded-2xl border border-city-border bg-city-card p-6 space-y-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-city-primary">
              Live Municipal Telemetry
            </h2>
            <span className="text-xs text-slate-400">Open-Meteo & Transit</span>
          </div>

          {telemetry ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-city-border bg-city-bg p-3.5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <CloudSun className="h-4 w-4 text-city-primary" />
                    Weather
                  </div>
                  <div className="mt-1 text-2xl font-bold text-white">
                    {telemetry.weather.temperatureC}°C
                  </div>
                  <div className="text-xs text-slate-400">
                    {telemetry.weather.condition} • {telemetry.weather.humidityPct}% RH
                  </div>
                </div>
                <div className="rounded-xl border border-city-border bg-city-bg p-3.5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Wind className="h-4 w-4 text-emerald-400" />
                    Air Quality
                  </div>
                  <div className="mt-1 text-2xl font-bold text-white">
                    AQI {telemetry.weather.aqi}
                  </div>
                  <div className="text-xs text-emerald-400">
                    {telemetry.weather.aqiCategory} • {telemetry.weather.windKmh} km/h
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-slate-400">
                  Major Transit Corridors
                </div>
                {telemetry.corridors.slice(0, 3).map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between rounded-lg border border-city-border bg-city-bg px-3 py-2 text-xs"
                  >
                    <span className="truncate font-medium text-slate-200">
                      {c.name}
                    </span>
                    <span className="shrink-0 font-semibold text-amber-300">
                      +{c.delayMinutes}m ({c.congestionLevel})
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-10 text-center text-xs text-slate-400">
              Loading live city telemetry...
            </div>
          )}
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {CAPABILITIES.map((cap) => {
          const Icon = cap.icon;
          return (
            <Link
              key={cap.title}
              href={cap.href}
              className="group rounded-xl border border-city-border bg-city-card p-6 transition hover:border-city-primary/50 hover:bg-city-surface"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-city-accent/20 text-city-primary">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 flex items-center justify-between text-base font-semibold text-white">
                {cap.title}
                <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-1 group-hover:text-city-primary" />
              </h3>
              <p className="text-sm leading-relaxed text-slate-400">{cap.desc}</p>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
