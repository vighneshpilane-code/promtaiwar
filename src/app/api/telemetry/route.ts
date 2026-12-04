import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCityWeatherTelemetry } from "@/lib/weather";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const latParam = Number(request.nextUrl.searchParams.get("lat") || 18.5204);
    const lngParam = Number(request.nextUrl.searchParams.get("lng") || 73.8567);

    const [weather, corridors] = await Promise.all([
      getCityWeatherTelemetry(
        Number.isFinite(latParam) ? latParam : 18.5204,
        Number.isFinite(lngParam) ? lngParam : 73.8567
      ),
      prisma.trafficCorridor.findMany({
        include: { ward: { select: { name: true, code: true } } },
        orderBy: { delayMinutes: "desc" },
      }),
    ]);

    return NextResponse.json({ weather, corridors });
  } catch (err) {
    console.error("Telemetry error:", err);
    return NextResponse.json(
      { error: "Failed to load telemetry" },
      { status: 500 }
    );
  }
}
