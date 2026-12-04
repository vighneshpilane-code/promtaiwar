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

  const notifications = await withDbFallback(
    () =>
      prisma.notification.findMany({
        where: { userId: session.userId },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
    () =>
      getFallbackStore().notifications.filter((n) => n.userId === session.userId)
  );

  return NextResponse.json({ notifications });
}

export async function PATCH(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const id = body.id ? String(body.id) : null;

    await withDbFallback(
      async () => {
        if (id) {
          await prisma.notification.updateMany({
            where: { id, userId: session.userId },
            data: { read: true },
          });
        } else {
          await prisma.notification.updateMany({
            where: { userId: session.userId, read: false },
            data: { read: true },
          });
        }
      },
      () => {
        getFallbackStore().notifications.forEach((n) => {
          if (n.userId === session.userId && (!id || n.id === id)) {
            n.read = true;
          }
        });
      }
    );

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Notifications PATCH error:", err);
    return NextResponse.json(
      { error: "Failed to update notifications" },
      { status: 500 }
    );
  }
}
