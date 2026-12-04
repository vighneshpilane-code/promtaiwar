import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const wardId = searchParams.get("wardId")?.trim();
    const category = searchParams.get("category")?.trim().toUpperCase();
    const q = searchParams.get("q")?.trim();

    const where: Record<string, unknown> = {};
    if (wardId && wardId !== "ALL") where.wardId = wardId;
    if (category && category !== "ALL") where.category = category;
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { parcelCode: { contains: q } },
      ];
    }

    // Explicit select enforces strict data privacy (zero personal occupant fields)
    const buildings = await prisma.buildingCadastre.findMany({
      where,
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
        structuralGrade: true,
        ward: { select: { name: true, code: true } },
      },
      orderBy: { heightMeters: "desc" },
    });

    return NextResponse.json({ buildings });
  } catch (err) {
    console.error("Cadastre error:", err);
    return NextResponse.json(
      { error: "Failed to load cadastre records" },
      { status: 500 }
    );
  }
}
