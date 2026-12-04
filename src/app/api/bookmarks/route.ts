import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bookmarks = await prisma.bookmark.findMany({
    where: { userId: session.userId },
    include: {
      place: {
        include: { ward: { select: { name: true, code: true } } },
      },
    },
    orderBy: { createdAt: "desc" },
  });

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

    const existing = await prisma.bookmark.findUnique({
      where: {
        userId_placeId: { userId: session.userId, placeId },
      },
    });

    if (existing) {
      await prisma.bookmark.delete({ where: { id: existing.id } });
      return NextResponse.json({ bookmarked: false, placeId });
    }

    await prisma.bookmark.create({
      data: { userId: session.userId, placeId },
    });
    return NextResponse.json({ bookmarked: true, placeId }, { status: 201 });
  } catch (err) {
    console.error("Bookmark toggle error:", err);
    return NextResponse.json(
      { error: "Failed to update bookmark" },
      { status: 500 }
    );
  }
}
