"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Building2, Lock, ShieldCheck, Users } from "lucide-react";

interface WardMetric {
  id: string;
  name: string;
  code: string;
  areaSqKm: number;
  transitScore: number;
  healthcareScore: number;
  schoolScore: number;
  greenSpaceScore: number;
}

interface DemographicRow {
  id: string;
  wardId: string;
  year: number;
  population: number;
  densityPerSqKm: number;
  medianAge: number;
  genderRatio: number;
  avgHouseholdSize: number;
  age0to17Pct: number;
  age18to35Pct: number;
  age36to59Pct: number;
  age60PlusPct: number;
  ward: { name: string; code: string; areaSqKm: number };
}

interface CadastreBuilding {
  id: string;
  parcelCode: string;
  name: string;
  wardId: string;
  category: string;
  floors: number;
  heightMeters: number;
  builtYear: number;
  housingUnits: number;
  footprintAreaSqM: number;
  structuralGrade: string;
  ward: { name: string; code: string };
}

export default function AnalyticsPage() {
  const [wards, setWards] = useState<WardMetric[]>([]);
  const [stats, setStats] = useState<DemographicRow[]>([]);
  const [buildings, setBuildings] = useState<CadastreBuilding[]>([]);
  const [selectedWardId, setSelectedWardId] = useState("ALL");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    Promise.all([
      fetch("/api/demographics").then((r) => r.json()),
      fetch("/api/cadastre").then((r) => r.json()),
    ])
      .then(([demo, cad]) => {
        setWards(demo.wards || []);
        setStats(demo.stats || []);
        setBuildings(cad.buildings || []);
      })
      .catch(() => {});
  }, []);

  const latestStats2025 = useMemo(
    () => stats.filter((s) => s.year === 2025),
    [stats]
  );

  const populationSeries = useMemo(() => {
    const years = [2010, 2015, 2020, 2025];
    return years.map((yr) => {
      const rows = stats.filter(
        (s) =>
          s.year === yr &&
          (selectedWardId === "ALL" || s.wardId === selectedWardId)
      );
      const totalPop = rows.reduce((acc, r) => acc + r.population, 0);
      const avgDensity =
        rows.length > 0
          ? Math.round(
              rows.reduce((acc, r) => acc + r.densityPerSqKm, 0) / rows.length
            )
          : 0;
      return { year: String(yr), population: totalPop, density: avgDensity };
    });
  }, [stats, selectedWardId]);

  const cohortComparison = useMemo(() => {
    return latestStats2025.map((s) => ({
      ward: s.ward.name,
      "0-17": s.age0to17Pct,
      "18-35": s.age18to35Pct,
      "36-59": s.age36to59Pct,
      "60+": s.age60PlusPct,
    }));
  }, [latestStats2025]);

  const accessibilityRadar = useMemo(() => {
    const activeWard =
      selectedWardId === "ALL"
        ? null
        : wards.find((w) => w.id === selectedWardId);
    const avg = (key: keyof WardMetric) =>
      wards.length
        ? Math.round(
            wards.reduce((acc, w) => acc + Number(w[key]), 0) / wards.length
          )
        : 0;

    return [
      {
        metric: "Transit",
        cityAvg: avg("transitScore"),
        selected: activeWard ? activeWard.transitScore : avg("transitScore"),
      },
      {
        metric: "Healthcare",
        cityAvg: avg("healthcareScore"),
        selected: activeWard
          ? activeWard.healthcareScore
          : avg("healthcareScore"),
      },
      {
        metric: "Schools",
        cityAvg: avg("schoolScore"),
        selected: activeWard ? activeWard.schoolScore : avg("schoolScore"),
      },
      {
        metric: "Green Space",
        cityAvg: avg("greenSpaceScore"),
        selected: activeWard
          ? activeWard.greenSpaceScore
          : avg("greenSpaceScore"),
      },
    ];
  }, [wards, selectedWardId]);

  const filteredBuildings = useMemo(
    () =>
      selectedWardId === "ALL"
        ? buildings
        : buildings.filter((b) => b.wardId === selectedWardId),
    [buildings, selectedWardId]
  );

  const totalPop2025 = latestStats2025
    .filter((s) => selectedWardId === "ALL" || s.wardId === selectedWardId)
    .reduce((acc, s) => acc + s.population, 0);

  const totalHousingUnits = filteredBuildings.reduce(
    (acc, b) => acc + b.housingUnits,
    0
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Population Analytics & Building Cadastre
          </h1>
          <p className="text-sm text-slate-400">
            Census trajectory (2010–2025), public service accessibility index,
            and privacy-safe structural registry.
          </p>
        </div>

        <select
          value={selectedWardId}
          onChange={(e) => setSelectedWardId(e.target.value)}
          className="rounded-lg border border-city-border bg-city-card px-3 py-2 text-sm text-white"
        >
          <option value="ALL">All Municipal Wards</option>
          {wards.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name} ({w.code})
            </option>
          ))}
        </select>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-city-border bg-city-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Users className="h-4 w-4 text-city-primary" />
            2025 Census Population
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {totalPop2025.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-city-border bg-city-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Building2 className="h-4 w-4 text-sky-400" />
            Documented Parcels
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {filteredBuildings.length}
          </div>
        </div>
        <div className="rounded-xl border border-city-border bg-city-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            Registered Housing Units
          </div>
          <div className="mt-1.5 text-2xl font-bold text-white">
            {totalHousingUnits.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-city-border bg-city-card p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Lock className="h-4 w-4 text-amber-400" />
            Privacy Compliance
          </div>
          <div className="mt-1.5 text-sm font-semibold text-emerald-400">
            Zero Occupant PII Exposed
          </div>
        </div>
      </div>

      {/* Charts */}
      {mounted && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-city-border bg-city-card p-5 lg:col-span-7">
            <h2 className="mb-4 text-sm font-semibold text-white">
              Census Population Trajectory (2010–2025)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={populationSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="year" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#1e293b",
                      color: "#f8fafc",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="population"
                    stroke="#00E5FF"
                    fill="#00E5FF"
                    fillOpacity={0.22}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-city-border bg-city-card p-5 lg:col-span-5">
            <h2 className="mb-4 text-sm font-semibold text-white">
              Public Service Accessibility Index (0–100)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={accessibilityRadar}>
                  <PolarGrid stroke="#1e293b" />
                  <PolarAngleAxis dataKey="metric" stroke="#cbd5e1" fontSize={12} />
                  <Radar
                    name="City Average"
                    dataKey="cityAvg"
                    stroke="#38BDF8"
                    fill="#38BDF8"
                    fillOpacity={0.25}
                  />
                  <Radar
                    name="Selected Ward"
                    dataKey="selected"
                    stroke="#00E5FF"
                    fill="#00E5FF"
                    fillOpacity={0.35}
                  />
                  <Legend />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-city-border bg-city-card p-5 lg:col-span-12">
            <h2 className="mb-4 text-sm font-semibold text-white">
              2025 Age Cohort Distribution by Ward (%)
            </h2>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={cohortComparison}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="ward" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0f172a",
                      borderColor: "#1e293b",
                      color: "#f8fafc",
                    }}
                  />
                  <Legend />
                  <Bar dataKey="0-17" stackId="a" fill="#38BDF8" />
                  <Bar dataKey="18-35" stackId="a" fill="#00E5FF" />
                  <Bar dataKey="36-59" stackId="a" fill="#2563EB" />
                  <Bar dataKey="60+" stackId="a" fill="#F59E0B" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Building Cadastre Registry */}
      <section
        id="cadastre"
        className="rounded-xl border border-city-border bg-city-card p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Housing & Building Cadastre Records
            </h2>
            <p className="text-xs text-slate-400">
              Structural footprints, architectural category, floors, and housing
              unit counts. Personal occupant identities are strictly omitted.
            </p>
          </div>
          <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            Privacy Shield Active
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-city-border text-slate-400">
                <th className="py-2.5 pr-4">Parcel Code</th>
                <th className="py-2.5 pr-4">Structure Name</th>
                <th className="py-2.5 pr-4">Ward</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">Floors / Height</th>
                <th className="py-2.5 pr-4">Built</th>
                <th className="py-2.5 pr-4">Units</th>
                <th className="py-2.5">Footprint (m²)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-city-border/60 text-slate-200">
              {filteredBuildings.map((b) => (
                <tr key={b.id} className="hover:bg-city-surface/60">
                  <td className="py-2.5 pr-4 font-mono text-city-primary">
                    {b.parcelCode}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-white">
                    {b.name}
                  </td>
                  <td className="py-2.5 pr-4">{b.ward.name}</td>
                  <td className="py-2.5 pr-4">
                    <span className="rounded bg-city-bg px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                      {b.category}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4">
                    {b.floors}F • {b.heightMeters}m
                  </td>
                  <td className="py-2.5 pr-4">{b.builtYear}</td>
                  <td className="py-2.5 pr-4">{b.housingUnits}</td>
                  <td className="py-2.5">
                    {b.footprintAreaSqM.toLocaleString()}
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
