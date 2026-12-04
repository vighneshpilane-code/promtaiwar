import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q")?.trim();
    const category = searchParams.get("category")?.trim().toUpperCase();
    const wardId = searchParams.get("wardId")?.trim();
    const minRating = Number(searchParams.get("minRating") || 0);
    const maxPriceTier = searchParams.get("maxPriceTier")
      ? Number(searchParams.get("maxPriceTier"))
      : undefined;

    const where: Record<string, unknown> = {};
    if (category && category !== "ALL") {
      where.category = category;
    }
    if (wardId && wardId !== "ALL") {
      where.wardId = wardId;
    }
    if (Number.isFinite(minRating) && minRating > 0) {
      where.rating = { gte: minRating };
    }
    if (maxPriceTier !== undefined && Number.isFinite(maxPriceTier)) {
      where.priceTier = { lte: maxPriceTier };
    }
    if (q) {
      where.OR = [
        { name: { contains: q } },
        { description: { contains: q } },
        { tags: { contains: q } },
        { address: { contains: q } },
      ];
    }

    const [places, wards] = await Promise.all([
      prisma.place.findMany({
        where,
        include: { ward: { select: { id: true, name: true, code: true } } },
        orderBy: [{ rating: "desc" }, { reviewCount: "desc" }],
      }),
      prisma.ward.findMany({
        select: { id: true, name: true, code: true },
        orderBy: { code: "asc" },
      }),
    ]);

    return NextResponse.json({ places, wards });
  } catch (err) {
    console.error("Places GET error:", err);
    return NextResponse.json(
      { error: "Failed to load directory places" },
      { status: 500 }
    );
  }
}
