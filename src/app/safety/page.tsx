"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CloudSun,
  Plus,
  ShieldAlert,
  ThumbsUp,
  TrafficCone,
  X,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { cn, HAZARD_SEVERITIES, HAZARD_TYPES } from "@/lib/utils";

interface HazardItem {
  id: string;
  title: string;
  description: string;
  type: string;
  severity: string;
  status: string;
  lat: number;
  lng: number;
  address: string;
  upvotes: number;
  resolutionNote: string | null;
  reporterName: string;
  hasUpvoted: boolean;
  createdAt: string;
}

interface AlertItem {
  id: string;
  title: string;
  message: string;
  level: string;
  createdAt: string;
  ward: { name: string } | null;
}

interface CorridorItem {
  id: string;
  name: string;
  congestionLevel: string;
  delayMinutes: number;
  avgSpeedKmh: number;
  ward: { name: string };
}

const LOCATION_PRESETS = [
  { label: "Shivajinagar JM Road", lat: 18.5269, lng: 73.8454 },
  { label: "Koregaon Park Lane 5", lat: 18.5364, lng: 73.8955 },
  { label: "Deccan Karve Rd", lat: 18.5142, lng: 73.8388 },
  { label: "Kothrud Paud Rd", lat: 18.5089, lng: 73.8058 },
  { label: "Station / Sassoon Rd", lat: 18.5311, lng: 73.8752 },
  { label: "Baner High Street", lat: 18.5625, lng: 73.7812 },
];

export default function SafetyPage() {
  const router = useRouter();
  const { user } = useSession();

  const [reports, setReports] = useState<HazardItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [corridors, setCorridors] = useState<CorridorItem[]>([]);
  const [weatherText, setWeatherText] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("POTHOLE");
  const [severity, setSeverity] = useState("MEDIUM");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("18.5269");
  const [lng, setLng] = useState("73.8454");
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams();
    if (statusFilter !== "ALL") params.set("status", statusFilter);

    const [hazRes, alertRes, telRes] = await Promise.all([
      fetch(`/api/hazards?${params.toString()}`, { cache: "no-store" }),
      fetch("/api/alerts", { cache: "no-store" }),
      fetch("/api/telemetry", { cache: "no-store" }),
    ]);

    if (hazRes.ok) {
      const hd = await hazRes.json();
      setReports(hd.reports || []);
    }
    if (alertRes.ok) {
      const ad = await alertRes.json();
      setAlerts(ad.alerts || []);
    }
    if (telRes.ok) {
      const td = await telRes.json();
      setCorridors(td.corridors || []);
      if (td.weather) {
        setWeatherText(
          `${td.weather.temperatureC}°C • ${td.weather.condition} • AQI ${td.weather.aqi} (${td.weather.aqiCategory})`
        );
      }
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleUpvote(id: string) {
    if (!user) {
      router.push("/login?redirect=/safety");
      return;
    }
    const res = await fetch(`/api/hazards/${id}/upvote`, { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setReports((prev) =>
        prev.map((r) =>
          r.id === id
            ? { ...r, upvotes: data.upvotes, hasUpvoted: data.hasUpvoted }
            : r
        )
      );
    }
  }

  async function handleSubmitHazard(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/hazards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description,
          type,
          severity,
          address,
          lat: Number(lat),
          lng: Number(lng),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data.error || "Failed to submit hazard report");
        return;
      }
      setModalOpen(false);
      setTitle("");
      setDescription("");
      setAddress("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Safety, Municipal Alerts & Traffic Telemetry
          </h1>
          <p className="text-sm text-slate-400">
            Track official city broadcasts, road damage, waterlogging, and
            live corridor delays.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) {
              router.push("/login?redirect=/safety");
              return;
            }
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-city-primary px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
        >
          <Plus className="h-4 w-4" />
          Report Road Hazard
        </button>
      </div>

      {/* Active Municipal Alerts */}
      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wider text-amber-300">
          <ShieldAlert className="h-4 w-4" />
          Active Municipal Broadcasts ({alerts.length})
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {alerts.map((a) => (
            <div
              key={a.id}
              className={cn(
                "rounded-xl border p-4 space-y-1.5",
                a.level === "CRITICAL"
                  ? "border-red-500/50 bg-red-500/10"
                  : a.level === "WARNING"
                  ? "border-amber-500/50 bg-amber-500/10"
                  : "border-sky-500/40 bg-sky-500/10"
              )}
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase">
                <span
                  className={
                    a.level === "CRITICAL"
                      ? "text-red-300"
                      : a.level === "WARNING"
                      ? "text-amber-300"
                      : "text-sky-300"
                  }
                >
                  {a.level}
                </span>
                <span className="text-slate-400">
                  {a.ward?.name || "City-Wide"}
                </span>
              </div>
              <h3 className="text-sm font-semibold text-white">{a.title}</h3>
              <p className="text-xs leading-relaxed text-slate-300">
                {a.message}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Hazard Reports Feed */}
        <section className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-white">
              Community Hazard Reports ({reports.length})
            </h2>
            <div className="flex gap-1.5 text-xs">
              {["ALL", "PENDING", "VERIFIED", "RESOLVED"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 font-medium",
                    statusFilter === st
                      ? "bg-city-primary text-slate-950"
                      : "border border-city-border bg-city-card text-slate-300"
                  )}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {reports.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-city-border bg-city-card p-4 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-bold uppercase">
                      <span className="rounded bg-city-surface px-2 py-0.5 text-city-primary">
                        {r.type}
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5",
                          r.severity === "CRITICAL" || r.severity === "HIGH"
                            ? "bg-red-500/20 text-red-300"
                            : "bg-amber-500/20 text-amber-300"
                        )}
                      >
                        {r.severity}
                      </span>
                      <span
                        className={cn(
                          "rounded px-2 py-0.5",
                          r.status === "RESOLVED"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : r.status === "VERIFIED"
                            ? "bg-sky-500/20 text-sky-300"
                            : "bg-slate-700 text-slate-200"
                        )}
                      >
                        {r.status}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold text-white">
                      {r.title}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleUpvote(r.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition",
                      r.hasUpvoted
                        ? "border-city-primary bg-city-primary/15 text-city-primary"
                        : "border-city-border bg-city-bg text-slate-300 hover:text-white"
                    )}
                  >
                    <ThumbsUp className="h-3.5 w-3.5" />
                    <span>{r.upvotes}</span>
                  </button>
                </div>

                <p className="text-xs text-slate-300">{r.description}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                  <span>Location: {r.address}</span>
                  <span>Reported by {r.reporterName}</span>
                </div>
                {r.resolutionNote && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Resolution: {r.resolutionNote}</span>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>

        {/* Corridor Traffic & Meteo Sidebar */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-city-border bg-city-card p-4 space-y-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <CloudSun className="h-4 w-4 text-city-primary" />
              Meteorological Telemetry
            </h3>
            <p className="text-xs text-slate-300">
              {weatherText || "Connecting to Open-Meteo..."}
            </p>
          </div>

          <div className="rounded-xl border border-city-border bg-city-card p-4 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
              <TrafficCone className="h-4 w-4 text-amber-400" />
              Transit Corridor Congestion
            </h3>
            <div className="space-y-2.5">
              {corridors.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-city-border bg-city-bg p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{c.name}</span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-bold",
                        c.congestionLevel === "SEVERE"
                          ? "bg-red-500/20 text-red-300"
                          : c.congestionLevel === "HIGH"
                          ? "bg-orange-500/20 text-orange-300"
                          : c.congestionLevel === "MODERATE"
                          ? "bg-amber-500/20 text-amber-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      )}
                    >
                      {c.congestionLevel}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>{c.ward.name}</span>
                    <span>
                      {c.avgSpeedKmh} km/h • +{c.delayMinutes}m delay
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Report Hazard Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-city-border bg-city-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <AlertTriangle className="h-4 w-4 text-amber-400" />
                Submit Civic Hazard Report
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {submitError && (
              <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
                {submitError}
              </div>
            )}

            <form onSubmit={handleSubmitHazard} className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-slate-300">Title</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Waterlogging near Metro Gate 2"
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-300">Type</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                  >
                    {HAZARD_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Severity</label>
                  <select
                    value={severity}
                    onChange={(e) => setSeverity(e.target.value)}
                    className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                  >
                    {HAZARD_SEVERITIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-300">
                  Quick Location Preset
                </label>
                <select
                  onChange={(e) => {
                    const preset = LOCATION_PRESETS.find(
                      (p) => p.label === e.target.value
                    );
                    if (preset) {
                      setLat(String(preset.lat));
                      setLng(String(preset.lng));
                      if (!address) setAddress(preset.label);
                    }
                  }}
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-slate-200"
                >
                  <option value="">Choose preset coordinates...</option>
                  {LOCATION_PRESETS.map((p) => (
                    <option key={p.label} value={p.label}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-slate-300">Address</label>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street or landmark"
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-slate-300">Latitude</label>
                  <input
                    required
                    type="number"
                    step="0.0001"
                    value={lat}
                    onChange={(e) => setLat(e.target.value)}
                    className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-slate-300">Longitude</label>
                  <input
                    required
                    type="number"
                    step="0.0001"
                    value={lng}
                    onChange={(e) => setLng(e.target.value)}
                    className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-slate-300">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe lane blockage, visibility, or hazard depth..."
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-city-border px-4 py-2 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-city-primary px-4 py-2 text-xs font-bold text-slate-950 disabled:opacity-50"
                >
                  {submitting ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
