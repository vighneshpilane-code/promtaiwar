"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Box,
  Compass,
  Layers,
  LocateFixed,
  Navigation,
  Route,
} from "lucide-react";
import type {
  BaseTileLayer,
  MapBuilding,
  MapCorridor,
  MapHazard,
  MapPlace,
} from "@/components/map/CityMap2D";
import { Skyline3DCanvas } from "@/components/map/Skyline3DCanvas";
import type { ComputedRoute, TravelMode } from "@/lib/geo";
import { cn } from "@/lib/utils";

const CityMap2D = dynamic(
  () => import("@/components/map/CityMap2D").then((m) => m.CityMap2D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full items-center justify-center rounded-xl border border-city-border bg-city-card text-sm text-slate-400">
        Initializing interactive map engine...
      </div>
    ),
  }
);

interface WardOption {
  id: string;
  name: string;
  code: string;
  centerLat: number;
  centerLng: number;
}

const LAYER_TOGGLES = [
  { key: "ATTRACTION", label: "Attractions & Heritage" },
  { key: "DINING", label: "Dining" },
  { key: "HOTEL", label: "Hotels" },
  { key: "HOSPITAL", label: "Hospitals" },
  { key: "TRANSIT", label: "Transit" },
  { key: "BUILDINGS", label: "3D Buildings" },
  { key: "HAZARDS", label: "Road Hazards" },
  { key: "CORRIDORS", label: "Traffic Corridors" },
];

const TRAVEL_MODES: { mode: TravelMode; label: string }[] = [
  { mode: "DRIVING", label: "Driving" },
  { mode: "TRANSIT", label: "Transit" },
  { mode: "CYCLING", label: "Cycling" },
  { mode: "WALKING", label: "Walking" },
];

function MapExplorerContent() {
  const searchParams = useSearchParams();
  const destIdParam = searchParams.get("destId");

  const [wards, setWards] = useState<WardOption[]>([]);
  const [places, setPlaces] = useState<MapPlace[]>([]);
  const [buildings, setBuildings] = useState<MapBuilding[]>([]);
  const [hazards, setHazards] = useState<MapHazard[]>([]);
  const [corridors, setCorridors] = useState<MapCorridor[]>([]);
  const [loading, setLoading] = useState(true);

  const [viewMode, setViewMode] = useState<"2D" | "TILT" | "3D_SKYLINE">("2D");
  const [baseLayer, setBaseLayer] = useState<BaseTileLayer>("dark");
  const [center, setCenter] = useState<[number, number]>([18.5246, 73.8553]);
  const [zoom, setZoom] = useState(13);
  const [selectedWardId, setSelectedWardId] = useState("ALL");
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>({
    ATTRACTION: true,
    HISTORICAL: true,
    DINING: true,
    HOTEL: true,
    HOSPITAL: true,
    TRANSIT: true,
    BUILDINGS: true,
    HAZARDS: true,
    CORRIDORS: true,
  });

  // Routing State
  const [originId, setOriginId] = useState("");
  const [destId, setDestId] = useState("");
  const [customOrigin, setCustomOrigin] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [customDest, setCustomDest] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [travelMode, setTravelMode] = useState<TravelMode>("DRIVING");
  const [activeRoute, setActiveRoute] = useState<ComputedRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  useEffect(() => {
    fetch("/api/map/layers")
      .then((r) => r.json())
      .then((data) => {
        setWards(data.wards || []);
        setPlaces(data.places || []);
        setBuildings(data.buildings || []);
        setHazards(data.hazards || []);
        setCorridors(data.corridors || []);
        if (data.places?.length >= 2) {
          setOriginId(data.places[0].id);
          const matchedDest = destIdParam
            ? data.places.find((p: MapPlace) => p.id === destIdParam)
            : data.places.find((p: MapPlace) => p.category === "HOSPITAL") ||
              data.places[1];
          setDestId(matchedDest?.id || data.places[1].id);
        }
      })
      .finally(() => setLoading(false));
  }, [destIdParam]);

  const originResolved = useMemo(() => {
    if (customOrigin) return customOrigin;
    const p = places.find((item) => item.id === originId);
    return p ? { lat: p.lat, lng: p.lng, label: p.name } : null;
  }, [customOrigin, originId, places]);

  const destResolved = useMemo(() => {
    if (customDest) return customDest;
    const p = places.find((item) => item.id === destId);
    return p ? { lat: p.lat, lng: p.lng, label: p.name } : null;
  }, [customDest, destId, places]);

  async function handleCalculateRoute() {
    if (!originResolved || !destResolved) return;
    setRouteLoading(true);
    try {
      const res = await fetch("/api/map/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          origin: originResolved,
          destination: destResolved,
          mode: travelMode,
        }),
      });
      const data = await res.json();
      if (data.route) {
        setActiveRoute(data.route);
        setViewMode("2D");
      }
    } finally {
      setRouteLoading(false);
    }
  }

  function handleLocateMe() {
    if (!navigator.geolocation) {
      setGeoStatus("Geolocation unsupported; choose a locality ward below.");
      return;
    }
    setGeoStatus("Requesting browser location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [
          pos.coords.latitude,
          pos.coords.longitude,
        ];
        setUserLocation(coords);
        setCenter(coords);
        setZoom(14);
        setCustomOrigin({
          lat: coords[0],
          lng: coords[1],
          label: "My Current Location",
        });
        setGeoStatus("Location locked and set as route origin.");
      },
      () => {
        setGeoStatus(
          "Location permission declined. Use the Locality Selector fallback."
        );
      },
      { timeout: 6000 }
    );
  }

  function handleWardChange(wardId: string) {
    setSelectedWardId(wardId);
    if (wardId === "ALL") {
      setCenter([18.5246, 73.8553]);
      setZoom(13);
      return;
    }
    const w = wards.find((item) => item.id === wardId);
    if (w) {
      setCenter([w.centerLat, w.centerLng]);
      setZoom(15);
    }
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Interactive 2D & 3D City Explorer
          </h1>
          <p className="text-sm text-slate-400">
            Switch map projections, inspect cadastre footprints, and calculate
            hazard-aware multimodal routes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-city-border bg-city-card p-1 text-xs">
            <button
              type="button"
              onClick={() => setViewMode("2D")}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium transition",
                viewMode === "2D"
                  ? "bg-city-primary text-slate-950"
                  : "text-slate-300 hover:text-white"
              )}
            >
              2D Map
            </button>
            <button
              type="button"
              onClick={() => setViewMode("TILT")}
              className={cn(
                "rounded-md px-3 py-1.5 font-medium transition",
                viewMode === "TILT"
                  ? "bg-city-primary text-slate-950"
                  : "text-slate-300 hover:text-white"
              )}
            >
              3D Tilt
            </button>
            <button
              type="button"
              onClick={() => setViewMode("3D_SKYLINE")}
              className={cn(
                "inline-flex items-center gap-1 rounded-md px-3 py-1.5 font-medium transition",
                viewMode === "3D_SKYLINE"
                  ? "bg-city-primary text-slate-950"
                  : "text-slate-300 hover:text-white"
              )}
            >
              <Box className="h-3.5 w-3.5" />
              3D Skyline
            </button>
          </div>

          {viewMode !== "3D_SKYLINE" && (
            <select
              value={baseLayer}
              onChange={(e) => setBaseLayer(e.target.value as BaseTileLayer)}
              className="rounded-lg border border-city-border bg-city-card px-3 py-2 text-xs text-slate-200 focus:border-city-primary focus:outline-none"
              aria-label="Map tile style"
            >
              <option value="dark">City Dark Mode (OSM)</option>
              <option value="osm">OpenStreetMap Standard</option>
              <option value="satellite">Satellite Imagery</option>
            </select>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Sidebar: Controls & Smart Route */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Locality & Geolocation */}
          <section className="rounded-xl border border-city-border bg-city-card p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Compass className="h-4 w-4 text-city-primary" />
                Locality & Geolocation
              </h2>
              <button
                type="button"
                onClick={handleLocateMe}
                className="inline-flex items-center gap-1 rounded-lg border border-city-primary/40 bg-city-primary/10 px-2.5 py-1 text-xs font-medium text-city-primary hover:bg-city-primary/20"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                Locate Me
              </button>
            </div>
            <select
              value={selectedWardId}
              onChange={(e) => handleWardChange(e.target.value)}
              className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-xs text-white focus:border-city-primary focus:outline-none"
              aria-label="Fallback locality selector"
            >
              <option value="ALL">All Wards (City Overview)</option>
              {wards.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
            {geoStatus && (
              <p className="text-[11px] text-slate-400">{geoStatus}</p>
            )}
          </section>

          {/* Smart Route Calculator */}
          <section className="rounded-xl border border-city-border bg-city-card p-4 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Route className="h-4 w-4 text-city-primary" />
              Smart Route & Hazard Scanner
            </h2>

            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-slate-400">
                Origin
              </label>
              <select
                value={customOrigin ? "__CUSTOM__" : originId}
                onChange={(e) => {
                  setCustomOrigin(null);
                  setOriginId(e.target.value);
                }}
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-xs text-white"
              >
                {customOrigin && (
                  <option value="__CUSTOM__">{customOrigin.label}</option>
                )}
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.ward.name})
                  </option>
                ))}
              </select>

              <label className="block text-[11px] font-medium text-slate-400">
                Destination
              </label>
              <select
                value={customDest ? "__CUSTOM__" : destId}
                onChange={(e) => {
                  setCustomDest(null);
                  setDestId(e.target.value);
                }}
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-xs text-white"
              >
                {customDest && (
                  <option value="__CUSTOM__">{customDest.label}</option>
                )}
                {places.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.ward.name})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {TRAVEL_MODES.map((m) => (
                <button
                  key={m.mode}
                  type="button"
                  onClick={() => setTravelMode(m.mode)}
                  className={cn(
                    "rounded-lg border px-2 py-1.5 text-[11px] font-medium transition",
                    travelMode === m.mode
                      ? "border-city-primary bg-city-primary/15 text-city-primary"
                      : "border-city-border bg-city-bg text-slate-300 hover:text-white"
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleCalculateRoute}
              disabled={routeLoading || loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-city-primary px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-50"
            >
              <Navigation className="h-3.5 w-3.5" />
              {routeLoading ? "Calculating..." : "Calculate Smart Route"}
            </button>

            {activeRoute && (
              <div className="space-y-2.5 rounded-lg border border-city-border bg-city-bg p-3 text-xs">
                <div className="flex items-center justify-between border-b border-city-border pb-2">
                  <span className="font-semibold text-white">
                    {activeRoute.distanceKm} km • {activeRoute.durationMinutes} min
                  </span>
                  <span className="rounded bg-city-surface px-2 py-0.5 text-[10px] font-semibold text-city-primary">
                    {activeRoute.mode}
                  </span>
                </div>

                {activeRoute.hazardsAlongRoute.length > 0 ? (
                  <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>
                        {activeRoute.hazardsAlongRoute.length} Hazard(s) Detected
                        Along Route
                      </span>
                    </div>
                    {activeRoute.hazardsAlongRoute.map((hz) => (
                      <div key={hz.id} className="text-[11px] text-amber-200/90">
                        • {hz.title} ({hz.severity}, {hz.distanceMeters}m from
                        path)
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-300">
                    No active road hazards detected along this corridor.
                  </div>
                )}

                <ol className="space-y-1.5 text-[11px] text-slate-300">
                  {activeRoute.steps.map((s, idx) => (
                    <li key={idx}>
                      <span className="font-semibold text-city-primary">
                        {idx + 1}.
                      </span>{" "}
                      {s.instruction}{" "}
                      <span className="text-slate-500">
                        ({s.distanceKm} km, {s.durationMin}m)
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {/* Layer Switches */}
          <section className="rounded-xl border border-city-border bg-city-card p-4 space-y-2.5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-city-primary" />
              Interactive Layers
            </h2>
            <div className="grid grid-cols-2 gap-2">
              {LAYER_TOGGLES.map((layer) => {
                const active = Boolean(visibleLayers[layer.key]);
                return (
                  <button
                    key={layer.key}
                    type="button"
                    onClick={() =>
                      setVisibleLayers((prev) => ({
                        ...prev,
                        [layer.key]: !prev[layer.key],
                      }))
                    }
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-left text-[11px] font-medium transition",
                      active
                        ? "border-city-primary/50 bg-city-surface text-white"
                        : "border-city-border bg-city-bg text-slate-500"
                    )}
                  >
                    {active ? "● " : "○ "}
                    {layer.label}
                  </button>
                );
              })}
            </div>
          </section>
        </aside>

        {/* Main Map Canvas */}
        <section className="h-[640px] lg:col-span-8">
          {viewMode === "3D_SKYLINE" ? (
            <Skyline3DCanvas
              buildings={buildings}
              centerLat={center[0]}
              centerLng={center[1]}
            />
          ) : (
            <CityMap2D
              center={center}
              zoom={zoom}
              baseLayer={baseLayer}
              tiltMode={viewMode === "TILT"}
              places={places}
              buildings={buildings}
              hazards={hazards}
              corridors={corridors}
              visibleLayers={visibleLayers}
              activeRoute={activeRoute}
              userLocation={userLocation}
              onSelectOrigin={(lat, lng, label) =>
                setCustomOrigin({ lat, lng, label })
              }
              onSelectDestination={(lat, lng, label) =>
                setCustomDest({ lat, lng, label })
              }
            />
          )}
        </section>
      </div>
    </main>
  );
}

export default function MapPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-6 py-12 text-sm text-slate-400">
          Loading City Map Explorer...
        </div>
      }
    >
      <MapExplorerContent />
    </Suspense>
  );
}
