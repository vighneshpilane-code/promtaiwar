export type TravelMode = "DRIVING" | "TRANSIT" | "CYCLING" | "WALKING";

export interface LatLng {
  lat: number;
  lng: number;
}

export interface HazardPoint {
  id: string;
  title: string;
  type: string;
  severity: string;
  status: string;
  lat: number;
  lng: number;
  address: string;
}

export interface RouteHazardWarning extends HazardPoint {
  distanceMeters: number;
}

export interface RouteStep {
  instruction: string;
  distanceKm: number;
  durationMin: number;
}

export interface ComputedRoute {
  mode: TravelMode;
  distanceKm: number;
  durationMinutes: number;
  geometry: [number, number][];
  steps: RouteStep[];
  hazardsAlongRoute: RouteHazardWarning[];
}

const EARTH_RADIUS_KM = 6371;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function pointToSegmentMeters(
  p: LatLng,
  v: LatLng,
  w: LatLng
): number {
  // Approximate local planar projection (valid for city-scale distances)
  const cosLat = Math.cos(toRad((v.lat + w.lat) / 2));
  const vx = v.lng * cosLat * 111320;
  const vy = v.lat * 110540;
  const wx = w.lng * cosLat * 111320;
  const wy = w.lat * 110540;
  const px = p.lng * cosLat * 111320;
  const py = p.lat * 110540;

  const dx = wx - vx;
  const dy = wy - vy;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    return Math.hypot(px - vx, py - vy);
  }
  const t = Math.max(0, Math.min(1, ((px - vx) * dx + (py - vy) * dy) / lenSq));
  const projX = vx + t * dx;
  const projY = vy + t * dy;
  return Math.hypot(px - projX, py - projY);
}

const MODE_CONFIG: Record<
  TravelMode,
  { speedKmh: number; detourFactor: number; label: string }
> = {
  DRIVING: { speedKmh: 26, detourFactor: 1.28, label: "Drive" },
  TRANSIT: { speedKmh: 29, detourFactor: 1.35, label: "Metro / Bus" },
  CYCLING: { speedKmh: 16, detourFactor: 1.22, label: "Cycle" },
  WALKING: { speedKmh: 4.8, detourFactor: 1.18, label: "Walk" },
};

function bearingLabel(from: LatLng, to: LatLng): string {
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const ns = Math.abs(dLat) > 0.002 ? (dLat > 0 ? "north" : "south") : "";
  const ew = Math.abs(dLng) > 0.002 ? (dLng > 0 ? "east" : "west") : "";
  const dir = `${ns}${ns && ew ? "-" : ""}${ew}`;
  return dir || "ahead";
}

export function computeSmartRoute(
  origin: LatLng,
  destination: LatLng,
  mode: TravelMode,
  activeHazards: HazardPoint[],
  originLabel = "Origin",
  destinationLabel = "Destination",
  proximityThresholdMeters = 550
): ComputedRoute {
  const cfg = MODE_CONFIG[mode];
  const straightKm = Math.max(0.25, haversineKm(origin, destination));
  const distanceKm = Number((straightKm * cfg.detourFactor).toFixed(2));

  // Generate smooth arterial curve waypoints between origin and destination
  const segments = 6;
  const dLat = destination.lat - origin.lat;
  const dLng = destination.lng - origin.lng;
  // Perpendicular offset creates realistic urban corridor bend rather than straight line
  const curveScale = mode === "WALKING" ? 0.06 : 0.12;
  const geometry: [number, number][] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const arc = Math.sin(t * Math.PI) * curveScale;
    const lat = Number((origin.lat + dLat * t + dLng * arc * 0.45).toFixed(6));
    const lng = Number((origin.lng + dLng * t - dLat * arc * 0.45).toFixed(6));
    geometry.push([lat, lng]);
  }

  // Scan hazards along each segment
  const hazardsAlongRoute: RouteHazardWarning[] = [];
  for (const h of activeHazards) {
    if (h.status === "RESOLVED" || h.status === "REJECTED") continue;
    let minMeters = Infinity;
    for (let i = 0; i < geometry.length - 1; i++) {
      const dist = pointToSegmentMeters(
        { lat: h.lat, lng: h.lng },
        { lat: geometry[i][0], lng: geometry[i][1] },
        { lat: geometry[i + 1][0], lng: geometry[i + 1][1] }
      );
      if (dist < minMeters) minMeters = dist;
    }
    if (minMeters <= proximityThresholdMeters) {
      hazardsAlongRoute.push({
        ...h,
        distanceMeters: Math.round(minMeters),
      });
    }
  }
  hazardsAlongRoute.sort((a, b) => a.distanceMeters - b.distanceMeters);

  // Add slight delay penalty if hazards impact driving/cycling
  const hazardPenaltyMin =
    mode === "DRIVING" || mode === "CYCLING"
      ? hazardsAlongRoute.length * 3
      : hazardsAlongRoute.length * 1;

  const baseMinutes = (distanceKm / cfg.speedKmh) * 60;
  const transitOverhead = mode === "TRANSIT" ? 6 : 0;
  const durationMinutes = Math.max(
    2,
    Math.round(baseMinutes + transitOverhead + hazardPenaltyMin)
  );

  const dir = bearingLabel(origin, destination);
  const leg1Km = Number((distanceKm * 0.25).toFixed(2));
  const leg2Km = Number((distanceKm * 0.5).toFixed(2));
  const leg3Km = Number(Math.max(0.05, distanceKm - leg1Km - leg2Km).toFixed(2));

  const steps: RouteStep[] = [
    {
      instruction: `Depart ${originLabel} heading ${dir} via nearest arterial link.`,
      distanceKm: leg1Km,
      durationMin: Math.max(1, Math.round(durationMinutes * 0.25)),
    },
    {
      instruction:
        mode === "TRANSIT"
          ? `Board Metro / Feeder corridor toward ${destinationLabel} interchange.`
          : `Continue ${cfg.label.toLowerCase()} along primary corridor toward ${destinationLabel}.`,
      distanceKm: leg2Km,
      durationMin: Math.max(1, Math.round(durationMinutes * 0.5)),
    },
    {
      instruction: `Approach ${destinationLabel} and arrive at destination entrance.`,
      distanceKm: leg3Km,
      durationMin: Math.max(1, Math.round(durationMinutes * 0.25)),
    },
  ];

  return {
    mode,
    distanceKm,
    durationMinutes,
    geometry,
    steps,
    hazardsAlongRoute,
  };
}
