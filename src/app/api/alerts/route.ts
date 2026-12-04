import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const showAll = request.nextUrl.searchParams.get("all") === "true";
    const alerts = await prisma.emergencyAlert.findMany({
      where: showAll ? {} : { active: true },
      include: {
        ward: { select: { name: true, code: true } },
        createdBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ alerts });
  } catch (err) {
    console.error("Alerts GET error:", err);
    return NextResponse.json(
      { error: "Failed to fetch emergency alerts" },
      { status: 500 }
    );
  }
}
