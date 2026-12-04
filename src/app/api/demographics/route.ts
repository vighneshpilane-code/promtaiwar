import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [wards, stats] = await Promise.all([
      prisma.ward.findMany({ orderBy: { code: "asc" } }),
      prisma.demographicStat.findMany({
        include: { ward: { select: { name: true, code: true, areaSqKm: true } } },
        orderBy: [{ year: "asc" }, { ward: { code: "asc" } }],
      }),
    ]);

    return NextResponse.json({ wards, stats });
  } catch (err) {
    console.error("Demographics error:", err);
    return NextResponse.json(
      { error: "Failed to load demographic analytics" },
      { status: 500 }
    );
  }
}
