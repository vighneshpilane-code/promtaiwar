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

  const bookmarks = await withDbFallback(
    () =>
      prisma.bookmark.findMany({
        where: { userId: session.userId },
        include: {
          place: {
            include: { ward: { select: { name: true, code: true } } },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
    () => {
      const s = getFallbackStore();
      return s.bookmarks
        .filter((b) => b.userId === session.userId)
        .map((b) => ({
          ...b,
          place: s.places.find((p) => p.id === b.placeId)!,
        }))
        .filter((b) => Boolean(b.place));
    }
  );

  return NextResponse.json({ bookmarks });
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to bookmark places" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const placeId = String(body.placeId || "").trim();
    if (!placeId) {
      return NextResponse.json({ error: "placeId is required" }, { status: 400 });
    }

    const result = await withDbFallback(
      async () => {
        const existing = await prisma.bookmark.findUnique({
          where: { userId_placeId: { userId: session.userId, placeId } },
        });
        if (existing) {
          await prisma.bookmark.delete({ where: { id: existing.id } });
          return { bookmarked: false, placeId };
        }
        await prisma.bookmark.create({
          data: { userId: session.userId, placeId },
        });
        return { bookmarked: true, placeId };
      },
      () => {
        const s = getFallbackStore();
        const idx = s.bookmarks.findIndex(
          (b) => b.userId === session.userId && b.placeId === placeId
        );
        if (idx >= 0) {
          s.bookmarks.splice(idx, 1);
          return { bookmarked: false, placeId };
        }
        s.bookmarks.unshift({
          id: `bm-${Date.now()}`,
          userId: session.userId,
          placeId,
          createdAt: new Date(),
        });
        return { bookmarked: true, placeId };
      }
    );

    return NextResponse.json(result, { status: result.bookmarked ? 201 : 200 });
  } catch (err) {
    console.error("Bookmark toggle error:", err);
    return NextResponse.json(
      { error: "Failed to update bookmark" },
      { status: 500 }
    );
  }
}
