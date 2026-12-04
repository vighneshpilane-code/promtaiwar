"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { ComputedRoute } from "@/lib/geo";

export interface MapPlace {
  id: string;
  name: string;
  category: string;
  lat: number;
  lng: number;
  rating: number;
  address: string;
  openHours: string;
  ward: { name: string; code: string };
}

export interface MapBuilding {
  id: string;
  parcelCode: string;
  name: string;
  category: string;
  floors: number;
  heightMeters: number;
  builtYear: number;
  housingUnits: number;
  lat: number;
  lng: number;
  footprintGeoJson: string;
  ward: { name: string };
}

export interface MapHazard {
  id: string;
  title: string;
  type: string;
  severity: string;
  status: string;
  lat: number;
  lng: number;
  address: string;
  upvotes: number;
}

export interface MapCorridor {
  id: string;
  name: string;
  congestionLevel: string;
  delayMinutes: number;
  avgSpeedKmh: number;
  pathGeoJson: string;
}

export type BaseTileLayer = "dark" | "osm" | "satellite";

interface CityMap2DProps {
  center: [number, number];
  zoom?: number;
  baseLayer: BaseTileLayer;
  tiltMode: boolean;
  places: MapPlace[];
  buildings: MapBuilding[];
  hazards: MapHazard[];
  corridors: MapCorridor[];
  visibleLayers: Record<string, boolean>;
  activeRoute: ComputedRoute | null;
  userLocation: [number, number] | null;
  onSelectOrigin: (lat: number, lng: number, label: string) => void;
  onSelectDestination: (lat: number, lng: number, label: string) => void;
}

const TILE_URLS: Record<
  BaseTileLayer,
  { url: string; attribution: string; className?: string }
> = {
  dark: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
    className: "city-dark-tiles",
  },
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "&copy; OpenStreetMap contributors",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles &copy; Esri",
  },
};

const CATEGORY_COLORS: Record<string, string> = {
  ATTRACTION: "#00E5FF",
  HISTORICAL: "#F59E0B",
  DINING: "#10B981",
  HOTEL: "#A855F7",
  HOSPITAL: "#EF4444",
  TRANSIT: "#38BDF8",
};

const SEVERITY_COLORS: Record<string, string> = {
  CRITICAL: "#EF4444",
  HIGH: "#F97316",
  MEDIUM: "#F59E0B",
  LOW: "#38BDF8",
};

const CONGESTION_COLORS: Record<string, string> = {
  SEVERE: "#EF4444",
  HIGH: "#F97316",
  MODERATE: "#F59E0B",
  LOW: "#10B981",
};

export function CityMap2D({
  center,
  zoom = 13,
  baseLayer,
  tiltMode,
  places,
  buildings,
  hazards,
  corridors,
  visibleLayers,
  activeRoute,
  userLocation,
  onSelectOrigin,
  onSelectDestination,
}: CityMap2DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileRef = useRef<L.TileLayer | null>(null);
  const overlayGroupRef = useRef<L.LayerGroup | null>(null);
  const callbacksRef = useRef({ onSelectOrigin, onSelectDestination });
  callbacksRef.current = { onSelectOrigin, onSelectDestination };

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
    });

    const tileCfg = TILE_URLS[baseLayer];
    const tile = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: 19,
      className: tileCfg.className || "",
    }).addTo(map);

    const group = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileRef.current = tile;
    overlayGroupRef.current = group;

    const resizeTimer = setTimeout(() => map.invalidateSize(), 150);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      tileRef.current = null;
      overlayGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setView(center, zoom, { animate: true });
  }, [center, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileRef.current) {
      map.removeLayer(tileRef.current);
    }
    const tileCfg = TILE_URLS[baseLayer];
    tileRef.current = L.tileLayer(tileCfg.url, {
      attribution: tileCfg.attribution,
      maxZoom: 19,
      className: tileCfg.className || "",
    }).addTo(map);
    tileRef.current.bringToBack();
  }, [baseLayer]);

  useEffect(() => {
    const group = overlayGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // 1. Traffic Corridors
    if (visibleLayers.CORRIDORS) {
      for (const c of corridors) {
        try {
          const pts = JSON.parse(c.pathGeoJson) as [number, number][];
          const color = CONGESTION_COLORS[c.congestionLevel] || "#38BDF8";
          L.polyline(pts, {
            color,
            weight: 5,
            opacity: 0.72,
            dashArray: c.congestionLevel === "SEVERE" ? "6 6" : undefined,
          })
            .bindPopup(
              `<div class="text-xs space-y-1">
                <div class="font-semibold text-white">${c.name}</div>
                <div>Congestion: <span style="color:${color};font-weight:700">${c.congestionLevel}</span></div>
                <div>Avg Speed: ${c.avgSpeedKmh} km/h • Delay: +${c.delayMinutes} min</div>
              </div>`
            )
            .addTo(group);
        } catch {
          // skip malformed corridor geometry
        }
      }
    }

    // 2. Building Cadastre Footprints
    if (visibleLayers.BUILDINGS) {
      for (const b of buildings) {
        try {
          const coords = JSON.parse(b.footprintGeoJson) as [number, number][];
          L.polygon(coords, {
            color: "#38BDF8",
            weight: 1.5,
            fillColor: "#0ea5e9",
            fillOpacity: 0.28,
          })
            .bindPopup(
              `<div class="text-xs space-y-1">
                <div class="font-semibold text-white">${b.name}</div>
                <div class="text-slate-300">${b.parcelCode} • ${b.category}</div>
                <div>${b.floors} floors (${b.heightMeters}m) • Built ${b.builtYear}</div>
                ${b.housingUnits > 0 ? `<div>Housing Units: ${b.housingUnits}</div>` : ""}
              </div>`
            )
            .addTo(group);
        } catch {
          // skip malformed polygon
        }
      }
    }

    // 3. Places
    for (const p of places) {
      const catKey =
        p.category === "HISTORICAL" ? "ATTRACTION" : p.category;
      if (!visibleLayers[p.category] && !visibleLayers[catKey]) continue;

      const color = CATEGORY_COLORS[p.category] || "#00E5FF";
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: 7,
        color: "#080c16",
        weight: 2,
        fillColor: color,
        fillOpacity: 0.95,
      });

      const popupEl = document.createElement("div");
      popupEl.className = "space-y-2 text-xs min-w-[190px]";
      popupEl.innerHTML = `
        <div class="font-semibold text-sm text-white">${p.name}</div>
        <div class="text-slate-300">${p.category} • ${p.ward.name} • ★ ${p.rating}</div>
        <div class="text-slate-400">${p.address}</div>
        <div class="flex gap-2 pt-1">
          <button data-action="origin" class="rounded bg-slate-700 px-2 py-1 text-[11px] font-medium text-white hover:bg-slate-600">Set Origin</button>
          <button data-action="dest" class="rounded bg-cyan-500 px-2 py-1 text-[11px] font-semibold text-slate-950 hover:bg-cyan-400">Navigate Here</button>
        </div>
      `;

      popupEl
        .querySelector('[data-action="origin"]')
        ?.addEventListener("click", () => {
          callbacksRef.current.onSelectOrigin(p.lat, p.lng, p.name);
        });
      popupEl
        .querySelector('[data-action="dest"]')
        ?.addEventListener("click", () => {
          callbacksRef.current.onSelectDestination(p.lat, p.lng, p.name);
        });

      marker.bindPopup(popupEl).addTo(group);
    }

    // 4. Hazards
    if (visibleLayers.HAZARDS) {
      for (const h of hazards) {
        const color = SEVERITY_COLORS[h.severity] || "#F59E0B";
        L.circleMarker([h.lat, h.lng], {
          radius: 9,
          color,
          weight: 2.5,
          fillColor: color,
          fillOpacity: 0.35,
        })
          .bindPopup(
            `<div class="text-xs space-y-1">
              <div class="font-bold text-amber-300">⚠ ${h.title}</div>
              <div>Type: ${h.type} • Severity: <span style="color:${color};font-weight:700">${h.severity}</span></div>
              <div>Status: ${h.status} • Upvotes: ${h.upvotes}</div>
              <div class="text-slate-400">${h.address}</div>
            </div>`
          )
          .addTo(group);
      }
    }

    // 5. User Geolocation Pin
    if (userLocation) {
      L.circleMarker(userLocation, {
        radius: 8,
        color: "#ffffff",
        weight: 2.5,
        fillColor: "#2563EB",
        fillOpacity: 1,
      })
        .bindPopup("<div class='text-xs font-semibold text-white'>Your Current Location</div>")
        .addTo(group);
    }

    // 6. Active Calculated Route & Hazard Proximity Rings
    if (activeRoute && activeRoute.geometry.length >= 2) {
      const poly = L.polyline(activeRoute.geometry, {
        color: "#00E5FF",
        weight: 5,
        opacity: 0.92,
      }).addTo(group);

      const start = activeRoute.geometry[0];
      const end = activeRoute.geometry[activeRoute.geometry.length - 1];

      L.circleMarker(start, {
        radius: 8,
        color: "#fff",
        weight: 2,
        fillColor: "#10B981",
        fillOpacity: 1,
      })
        .bindPopup("<div class='text-xs font-semibold text-emerald-300'>Route Origin</div>")
        .addTo(group);

      L.circleMarker(end, {
        radius: 8,
        color: "#fff",
        weight: 2,
        fillColor: "#EF4444",
        fillOpacity: 1,
      })
        .bindPopup("<div class='text-xs font-semibold text-red-300'>Route Destination</div>")
        .addTo(group);

      for (const hz of activeRoute.hazardsAlongRoute) {
        L.circle([hz.lat, hz.lng], {
          radius: 220,
          color: "#EF4444",
          weight: 1.5,
          fillColor: "#EF4444",
          fillOpacity: 0.14,
        }).addTo(group);
      }

      mapRef.current?.fitBounds(poly.getBounds(), { padding: [45, 45] });
    }
  }, [
    places,
    buildings,
    hazards,
    corridors,
    visibleLayers,
    activeRoute,
    userLocation,
  ]);

  return (
    <div
      className="relative h-full w-full overflow-hidden rounded-xl border border-city-border bg-city-bg"
      style={{
        perspective: tiltMode ? "1100px" : undefined,
      }}
    >
      <div
        ref={containerRef}
        className="h-full w-full transition-transform duration-500"
        style={{
          transform: tiltMode
            ? "rotateX(28deg) scale(1.12) translateY(-4%)"
            : "none",
          transformOrigin: "center center",
        }}
      />
    </div>
  );
}
