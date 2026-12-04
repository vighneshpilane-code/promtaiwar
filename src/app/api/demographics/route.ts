import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await withDbFallback(
      async () => {
        const [wards, stats] = await Promise.all([
          prisma.ward.findMany({ orderBy: { code: "asc" } }),
          prisma.demographicStat.findMany({
            include: { ward: { select: { name: true, code: true, areaSqKm: true } } },
            orderBy: [{ year: "asc" }, { ward: { code: "asc" } }],
          }),
        ]);
        return { wards, stats };
      },
      () => {
        const s = getFallbackStore();
        return { wards: s.wards, stats: s.demographics };
      }
    );

    return NextResponse.json(data);
  } catch (err) {
    console.error("Demographics error:", err);
    return NextResponse.json(
      { error: "Failed to load demographic analytics" },
      { status: 500 }
    );
  }
}
