import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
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

    return NextResponse.json({
      wards,
      places,
      buildings,
      hazards,
      corridors,
    });
  } catch (err) {
    console.error("Map layers error:", err);
    return NextResponse.json(
      { error: "Failed to load map layers" },
      { status: 500 }
    );
  }
}
