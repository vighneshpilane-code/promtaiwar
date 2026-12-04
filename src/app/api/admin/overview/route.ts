import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const data = await withDbFallback(
      async () => {
        const [
          usersCount,
          placesCount,
          buildingsCount,
          pendingReportsCount,
          activeAlertsCount,
          reports,
          alerts,
          auditLogs,
          wards,
        ] = await Promise.all([
          prisma.user.count(),
          prisma.place.count(),
          prisma.buildingCadastre.count(),
          prisma.hazardReport.count({ where: { status: "PENDING" } }),
          prisma.emergencyAlert.count({ where: { active: true } }),
          prisma.hazardReport.findMany({
            include: { reporter: { select: { name: true, email: true } } },
            orderBy: [{ createdAt: "desc" }],
          }),
          prisma.emergencyAlert.findMany({
            include: { ward: { select: { name: true, code: true } } },
            orderBy: { createdAt: "desc" },
          }),
          prisma.auditLog.findMany({
            include: { actor: { select: { name: true, email: true } } },
            orderBy: { createdAt: "desc" },
            take: 40,
          }),
          prisma.ward.findMany({
            select: { id: true, name: true, code: true },
            orderBy: { code: "asc" },
          }),
        ]);

        return {
          metrics: {
            usersCount,
            placesCount,
            buildingsCount,
            pendingReportsCount,
            activeAlertsCount,
          },
          reports,
          alerts,
          auditLogs,
          wards,
        };
      },
      () => {
        const s = getFallbackStore();
        return {
          metrics: {
            usersCount: s.users.length,
            placesCount: s.places.length,
            buildingsCount: s.buildings.length,
            pendingReportsCount: s.hazards.filter((h) => h.status === "PENDING").length,
            activeAlertsCount: s.alerts.filter((a) => a.active).length,
          },
          reports: s.hazards.map((h) => ({
            ...h,
            reporter: { name: h.reporterName, email: h.reporterEmail },
          })),
          alerts: s.alerts,
          auditLogs: s.auditLogs,
          wards: s.wards.map((w) => ({ id: w.id, name: w.name, code: w.code })),
        };
      }
    );

    return NextResponse.json(data);
  } catch (err) {
    console.error("Admin overview error:", err);
    return NextResponse.json(
      { error: "Failed to load admin console data" },
      { status: 500 }
    );
  }
}
