import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { computeSmartRoute, type TravelMode } from "@/lib/geo";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

const ALLOWED_MODES: TravelMode[] = ["DRIVING", "TRANSIT", "CYCLING", "WALKING"];

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const origin = body.origin as { lat?: number; lng?: number; label?: string };
    const destination = body.destination as {
      lat?: number;
      lng?: number;
      label?: string;
    };
    const requestedMode = String(body.mode || "DRIVING").toUpperCase() as TravelMode;
    const mode: TravelMode = ALLOWED_MODES.includes(requestedMode)
      ? requestedMode
      : "DRIVING";

    if (
      !origin ||
      !destination ||
      !Number.isFinite(origin.lat) ||
      !Number.isFinite(origin.lng) ||
      !Number.isFinite(destination.lat) ||
      !Number.isFinite(destination.lng)
    ) {
      return NextResponse.json(
        { error: "Valid origin and destination coordinates are required" },
        { status: 400 }
      );
    }

    const activeHazards = await withDbFallback(
      () =>
        prisma.hazardReport.findMany({
          where: { status: { in: ["PENDING", "VERIFIED"] } },
          select: {
            id: true,
            title: true,
            type: true,
            severity: true,
            status: true,
            lat: true,
            lng: true,
            address: true,
          },
        }),
      () =>
        getFallbackStore().hazards.filter((h) =>
          ["PENDING", "VERIFIED"].includes(h.status)
        )
    );

    const route = computeSmartRoute(
      { lat: origin.lat!, lng: origin.lng! },
      { lat: destination.lat!, lng: destination.lng! },
      mode,
      activeHazards,
      origin.label || "Origin",
      destination.label || "Destination"
    );

    return NextResponse.json({ route });
  } catch (err) {
    console.error("Smart route error:", err);
    return NextResponse.json(
      { error: "Failed to calculate route" },
      { status: 500 }
    );
  }
}
