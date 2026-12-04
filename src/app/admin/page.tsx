"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle,
  ClipboardList,
  FileSpreadsheet,
  Megaphone,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { cn } from "@/lib/utils";

interface AdminMetrics {
  usersCount: number;
  placesCount: number;
  buildingsCount: number;
  pendingReportsCount: number;
  activeAlertsCount: number;
}

interface AdminReport {
  id: string;
  title: string;
  type: string;
  severity: string;
  status: string;
  address: string;
  upvotes: number;
  resolutionNote: string | null;
  reporter: { name: string; email: string };
}

interface AdminAlert {
  id: string;
  title: string;
  message: string;
  level: string;
  active: boolean;
  ward: { name: string } | null;
}

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  metadataJson: string;
  createdAt: string;
  actor: { name: string; email: string };
}

interface WardRef {
  id: string;
  name: string;
  code: string;
}

const SAMPLE_PLACES_CSV = `name,category,wardCode,lat,lng,rating,priceTier,address,description,openHours,tags
Balgandharva Cultural Auditorium,ATTRACTION,WARD-01,18.5218,73.8473,4.6,1,"Jangli Maharaj Road, Shivajinagar","Historic civic auditorium hosting theater, classical concerts, and festivals.","09:00 - 22:00","theater,culture,civic"
Koregaon Artisan Roastery,DINING,WARD-02,18.5352,73.8924,4.5,2,"Lane 7, Koregaon Park","Specialty coffee roastery and solar-powered community coworking courtyard.","08:00 - 22:00","coffee,bakery,wifi"`;

const SAMPLE_HAZARDS_CSV = `title,type,severity,lat,lng,address,description
Overhead Metro Work Lane Narrowing,ROAD_CLOSURE,MEDIUM,18.5541,73.7921,"Baner-Balewadi Link Road","Left lane narrowed for elevated station girder installation."`;

export default function AdminPage() {
  const { user } = useSession();
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [alerts, setAlerts] = useState<AdminAlert[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [wards, setWards] = useState<WardRef[]>([]);
  const [noteById, setNoteById] = useState<Record<string, string>>({});

  // Broadcast form
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertLevel, setAlertLevel] = useState("WARNING");
  const [alertWardId, setAlertWardId] = useState("ALL");

  // CSV Import state
  const [datasetType, setDatasetType] = useState<"PLACES" | "HAZARDS">("PLACES");
  const [csvText, setCsvText] = useState(SAMPLE_PLACES_CSV);
  const [csvFeedback, setCsvFeedback] = useState<{
    ok: boolean;
    message: string;
    errors?: { row: number; field: string; message: string }[];
  } | null>(null);

  const loadOverview = useCallback(async () => {
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMetrics(data.metrics);
      setReports(data.reports || []);
      setAlerts(data.alerts || []);
      setAuditLogs(data.auditLogs || []);
      setWards(data.wards || []);
    }
  }, []);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      loadOverview();
    }
  }, [user, loadOverview]);

  async function moderateReport(
    id: string,
    status: "VERIFIED" | "RESOLVED" | "REJECTED"
  ) {
    const res = await fetch(`/api/admin/reports/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        resolutionNote: noteById[id] || undefined,
      }),
    });
    if (res.ok) {
      await loadOverview();
    }
  }

  async function publishAlert(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: alertTitle,
        message: alertMessage,
        level: alertLevel,
        wardId: alertWardId,
      }),
    });
    if (res.ok) {
      setAlertTitle("");
      setAlertMessage("");
      await loadOverview();
    }
  }

  async function toggleAlertActive(id: string, active: boolean) {
    await fetch("/api/admin/alerts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, active: !active }),
    });
    await loadOverview();
  }

  async function handleCsvImport(e: React.FormEvent) {
    e.preventDefault();
    setCsvFeedback(null);
    const res = await fetch("/api/admin/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ datasetType, csvText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCsvFeedback({
        ok: false,
        message: data.error || "CSV import failed",
        errors: data.errors,
      });
      return;
    }
    setCsvFeedback({
      ok: true,
      message: `Successfully validated and imported ${data.importedCount} ${data.datasetType} record(s).`,
    });
    await loadOverview();
  }

  if (!user || user.role !== "ADMIN") {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-400">
        Administrator authorization required...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-white">
            <ShieldCheck className="h-6 w-6 text-amber-400" />
            Municipal Admin Console
          </h1>
          <p className="text-sm text-slate-400">
            Moderate civic incident reports, publish emergency alerts, import
            validated CSV datasets, and inspect audit logs.
          </p>
        </div>
      </div>

      {/* System Metrics */}
      {metrics && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {[
            { label: "Total Users", val: metrics.usersCount },
            { label: "Directory Places", val: metrics.placesCount },
            { label: "Cadastre Parcels", val: metrics.buildingsCount },
            { label: "Pending Moderation", val: metrics.pendingReportsCount },
            { label: "Active Broadcasts", val: metrics.activeAlertsCount },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-city-border bg-city-card p-4"
            >
              <div className="text-xs text-slate-400">{m.label}</div>
              <div className="mt-1 text-2xl font-bold text-white">{m.val}</div>
            </div>
          ))}
        </div>
      )}

      {/* Incident Moderation Queue */}
      <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-4">
        <h2 className="text-base font-semibold text-white">
          Incident Report Moderation Queue
        </h2>
        <div className="space-y-3">
          {reports.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-city-border bg-city-bg p-4 space-y-2.5 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="mr-2 rounded bg-city-surface px-2 py-0.5 text-[10px] font-bold text-city-primary">
                    {r.status}
                  </span>
                  <span className="font-semibold text-sm text-white">
                    {r.title}
                  </span>
                  <span className="ml-2 text-slate-400">
                    ({r.type} • {r.severity})
                  </span>
                </div>
                <span className="text-slate-400">
                  Reporter: {r.reporter.name} ({r.reporter.email})
                </span>
              </div>

              <div className="text-slate-400">
                Address: {r.address} • Community Upvotes: {r.upvotes}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={noteById[r.id] ?? r.resolutionNote ?? ""}
                  onChange={(e) =>
                    setNoteById((prev) => ({ ...prev, [r.id]: e.target.value }))
                  }
                  placeholder="Optional dispatch / resolution note..."
                  className="min-w-[220px] flex-1 rounded-lg border border-city-border bg-city-card px-3 py-1.5 text-white"
                />
                <button
                  type="button"
                  onClick={() => moderateReport(r.id, "VERIFIED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-3 py-1.5 font-semibold text-sky-300 hover:bg-sky-500/30"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verify & Dispatch
                </button>
                <button
                  type="button"
                  onClick={() => moderateReport(r.id, "RESOLVED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-emerald-500/30"
                >
                  <CheckCircle className="h-3.5 w-3.5" />
                  Resolve
                </button>
                <button
                  type="button"
                  onClick={() => moderateReport(r.id, "REJECTED")}
                  className="inline-flex items-center gap-1 rounded-lg bg-red-500/20 px-3 py-1.5 font-semibold text-red-300 hover:bg-red-500/30"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Emergency Broadcast Publisher */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-4 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Megaphone className="h-4 w-4 text-amber-400" />
            Emergency Broadcast Publisher
          </h2>

          <form onSubmit={publishAlert} className="space-y-3 text-xs">
            <input
              required
              value={alertTitle}
              onChange={(e) => setAlertTitle(e.target.value)}
              placeholder="Broadcast headline"
              className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={alertLevel}
                onChange={(e) => setAlertLevel(e.target.value)}
                className="rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
              >
                <option value="INFO">INFO</option>
                <option value="WARNING">WARNING</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
              <select
                value={alertWardId}
                onChange={(e) => setAlertWardId(e.target.value)}
                className="rounded-lg border border-city-border bg-city-bg px-3 py-2 text-white"
              >
                <option value="ALL">City-Wide</option>
                {wards.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={alertMessage}
              onChange={(e) => setAlertMessage(e.target.value)}
              placeholder="Public advisory instructions..."
              className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-amber-400 py-2 font-bold text-slate-950 hover:bg-amber-300"
            >
              Publish Broadcast Alert
            </button>
          </form>

          <div className="space-y-2 border-t border-city-border pt-3 text-xs">
            {alerts.map((a) => (
              <div
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-city-border bg-city-bg px-3 py-2"
              >
                <div className="truncate">
                  <span className="mr-1.5 font-bold text-amber-300">
                    [{a.level}]
                  </span>
                  <span className="text-white">{a.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => toggleAlertActive(a.id, a.active)}
                  className={cn(
                    "shrink-0 rounded px-2 py-0.5 text-[10px] font-semibold",
                    a.active
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-700 text-slate-400"
                  )}
                >
                  {a.active ? "Active" : "Archived"}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* CSV Dataset Importer */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <FileSpreadsheet className="h-4 w-4 text-city-primary" />
              CSV Dataset Importer (Schema Validated)
            </h2>
            <div className="flex gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setDatasetType("PLACES");
                  setCsvText(SAMPLE_PLACES_CSV);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-medium",
                  datasetType === "PLACES"
                    ? "bg-city-primary text-slate-950"
                    : "border border-city-border text-slate-300"
                )}
              >
                Places Sample
              </button>
              <button
                type="button"
                onClick={() => {
                  setDatasetType("HAZARDS");
                  setCsvText(SAMPLE_HAZARDS_CSV);
                }}
                className={cn(
                  "rounded-lg px-2.5 py-1 font-medium",
                  datasetType === "HAZARDS"
                    ? "bg-city-primary text-slate-950"
                    : "border border-city-border text-slate-300"
                )}
              >
                Hazards Sample
              </button>
            </div>
          </div>

          <form onSubmit={handleCsvImport} className="space-y-3 text-xs">
            <textarea
              rows={7}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full rounded-lg border border-city-border bg-city-bg p-3 font-mono text-xs text-slate-200"
            />
            <div className="flex items-center justify-between">
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (file) setCsvText(await file.text());
                }}
                className="text-xs text-slate-400 file:mr-3 file:rounded-lg file:border-0 file:bg-city-surface file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white"
              />
              <button
                type="submit"
                className="rounded-lg bg-city-primary px-4 py-2 font-bold text-slate-950 hover:bg-cyan-300"
              >
                Validate & Import CSV
              </button>
            </div>
          </form>

          {csvFeedback && (
            <div
              className={cn(
                "rounded-lg border p-3 text-xs space-y-1",
                csvFeedback.ok
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-red-500/40 bg-red-500/10 text-red-300"
              )}
            >
              <div className="font-semibold">{csvFeedback.message}</div>
              {csvFeedback.errors?.map((err, idx) => (
                <div key={idx}>
                  Row {err.row} ({err.field}): {err.message}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Audit Log Inspector */}
      <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-base font-semibold text-white">
          <ClipboardList className="h-4 w-4 text-city-primary" />
          Municipal Audit Logs
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-city-border text-slate-400">
                <th className="py-2 pr-4">Action</th>
                <th className="py-2 pr-4">Actor</th>
                <th className="py-2 pr-4">Target</th>
                <th className="py-2 pr-4">Metadata</th>
                <th className="py-2">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-city-border/60 text-slate-300">
              {auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 pr-4 font-mono font-semibold text-city-primary">
                    {log.action}
                  </td>
                  <td className="py-2 pr-4">{log.actor.name}</td>
                  <td className="py-2 pr-4">
                    {log.targetType} ({log.targetId.slice(0, 10)})
                  </td>
                  <td className="py-2 pr-4 font-mono text-[11px] text-slate-400">
                    {log.metadataJson}
                  </td>
                  <td className="py-2 text-slate-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
