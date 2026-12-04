import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await withDbFallback(
      async () => {
        const [wards, places, buildings, hazards, corridors] = await Promise.all([
          prisma.ward.findMany({ orderBy: { code: "asc" } }),
          prisma.place.findMany({
            include: { ward: { select: { name: true, code: true } } },
            orderBy: { rating: "desc" },
          }),
          prisma.buildingCadastre.findMany({
            select: {
              id: true,
              parcelCode: true,
              name: true,
              wardId: true,
              category: true,
              floors: true,
              heightMeters: true,
              builtYear: true,
              housingUnits: true,
              footprintAreaSqM: true,
              lat: true,
              lng: true,
              footprintGeoJson: true,
              structuralGrade: true,
              ward: { select: { name: true } },
            },
            orderBy: { heightMeters: "desc" },
          }),
          prisma.hazardReport.findMany({
            where: { status: { in: ["PENDING", "VERIFIED"] } },
            orderBy: { createdAt: "desc" },
          }),
          prisma.trafficCorridor.findMany({
            include: { ward: { select: { name: true } } },
          }),
        ]);
        return { wards, places, buildings, hazards, corridors };
      },
      () => {
        const s = getFallbackStore();
        return {
          wards: s.wards,
          places: s.places,
          buildings: s.buildings,
          hazards: s.hazards.filter((h) => ["PENDING", "VERIFIED"].includes(h.status)),
          corridors: s.corridors,
        };
      }
    );

    return NextResponse.json(data);
  } catch (err) {
    console.error("Map layers error:", err);
    return NextResponse.json(
      { error: "Failed to load map layers" },
      { status: 500 }
    );
  }
}
