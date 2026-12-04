import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

const ALERT_LEVELS = ["INFO", "WARNING", "CRITICAL"] as const;

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const message = String(body.message || "").trim();
    const level = String(body.level || "INFO").toUpperCase();
    const wardId = body.wardId && body.wardId !== "ALL" ? String(body.wardId) : null;

    if (!title || !message) {
      return NextResponse.json(
        { error: "Alert title and message are required" },
        { status: 400 }
      );
    }
    if (!ALERT_LEVELS.includes(level as (typeof ALERT_LEVELS)[number])) {
      return NextResponse.json({ error: "Invalid alert level" }, { status: 400 });
    }

    const alert = await prisma.$transaction(async (tx) => {
      const created = await tx.emergencyAlert.create({
        data: {
          title,
          message,
          level,
          wardId,
          active: true,
          createdById: session.userId,
        },
        include: { ward: { select: { name: true, code: true } } },
      });

      const users = await tx.user.findMany({ select: { id: true } });
      if (users.length > 0) {
        await tx.notification.createMany({
          data: users.map((u) => ({
            userId: u.id,
            title: `[${level}] ${title}`,
            body: message,
            type: "ALERT",
            link: "/safety",
          })),
        });
      }

      await tx.auditLog.create({
        data: {
          actorId: session.userId,
          action: "ALERT_PUBLISHED",
          targetType: "EmergencyAlert",
          targetId: created.id,
          metadataJson: JSON.stringify({ title, level, wardId }),
        },
      });

      return created;
    });

    return NextResponse.json({ alert }, { status: 201 });
  } catch (err) {
    console.error("Admin alert POST error:", err);
    return NextResponse.json(
      { error: "Failed to publish emergency alert" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const id = String(body.id || "");
    const active = Boolean(body.active);

    const updated = await prisma.emergencyAlert.update({
      where: { id },
      data: { active },
    });

    await prisma.auditLog.create({
      data: {
        actorId: session.userId,
        action: active ? "ALERT_REACTIVATED" : "ALERT_ARCHIVED",
        targetType: "EmergencyAlert",
        targetId: id,
        metadataJson: JSON.stringify({ title: updated.title, active }),
      },
    });

    return NextResponse.json({ alert: updated });
  } catch (err) {
    console.error("Admin alert PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update alert state" },
      { status: 500 }
    );
  }
}
