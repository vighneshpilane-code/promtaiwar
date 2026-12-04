import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

const ALLOWED_STATUSES = ["VERIFIED", "RESOLVED", "REJECTED", "PENDING"] as const;

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const status = String(body.status || "").toUpperCase();
    const resolutionNote = body.resolutionNote
      ? String(body.resolutionNote).trim()
      : null;

    if (!ALLOWED_STATUSES.includes(status as (typeof ALLOWED_STATUSES)[number])) {
      return NextResponse.json(
        { error: "Invalid moderation status" },
        { status: 400 }
      );
    }

    const updated = await withDbFallback(
      async () => {
        const existing = await prisma.hazardReport.findUnique({
          where: { id: params.id },
        });
        if (!existing) return null;

        return prisma.$transaction(async (tx) => {
          const report = await tx.hazardReport.update({
            where: { id: params.id },
            data: {
              status,
              resolutionNote: resolutionNote ?? existing.resolutionNote,
            },
          });

          await tx.notification.create({
            data: {
              userId: existing.reporterId,
              title: `Report ${status}: ${existing.title}`,
              body:
                resolutionNote ||
                `Municipal operations updated your hazard report status to ${status}.`,
              type: "MODERATION",
              link: "/safety",
            },
          });

          await tx.auditLog.create({
            data: {
              actorId: session.userId,
              action: `REPORT_${status}`,
              targetType: "HazardReport",
              targetId: existing.id,
              metadataJson: JSON.stringify({
                title: existing.title,
                previousStatus: existing.status,
                newStatus: status,
                resolutionNote,
              }),
            },
          });

          return report;
        });
      },
      () => {
        const s = getFallbackStore();
        const item = s.hazards.find((h) => h.id === params.id);
        if (!item) return null;
        const prev = item.status;
        item.status = status;
        if (resolutionNote !== null) item.resolutionNote = resolutionNote;

        s.notifications.unshift({
          id: `notif-${Date.now()}`,
          userId: item.reporterId,
          title: `Report ${status}: ${item.title}`,
          body:
            resolutionNote ||
            `Municipal operations updated your hazard report status to ${status}.`,
          type: "MODERATION",
          read: false,
          link: "/safety",
          createdAt: new Date(),
        });

        s.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          action: `REPORT_${status}`,
          targetType: "HazardReport",
          targetId: item.id,
          metadataJson: JSON.stringify({
            title: item.title,
            previousStatus: prev,
            newStatus: status,
            resolutionNote,
          }),
          createdAt: new Date(),
          actor: { name: session.name, email: session.email },
        });
        return item;
      }
    );

    if (!updated) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json({ report: updated });
  } catch (err) {
    console.error("Admin report moderation error:", err);
    return NextResponse.json(
      { error: "Failed to moderate report" },
      { status: 500 }
    );
  }
}
