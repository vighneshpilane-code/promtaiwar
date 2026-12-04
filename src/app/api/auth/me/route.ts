import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  AUTH_COOKIE_NAME,
  getSession,
  signSessionToken,
  type UserRole,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ user: null, unreadCount: 0, bookmarkPlaceIds: [] });
    }

    const [user, unreadCount, bookmarks] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: {
          id: true,
          email: true,
          name: true,
          role: true,
          phone: true,
          locality: true,
          createdAt: true,
        },
      }),
      prisma.notification.count({
        where: { userId: session.userId, read: false },
      }),
      prisma.bookmark.findMany({
        where: { userId: session.userId },
        select: { placeId: true },
      }),
    ]);

    if (!user) {
      return NextResponse.json({ user: null, unreadCount: 0, bookmarkPlaceIds: [] });
    }

    return NextResponse.json({
      user,
      unreadCount,
      bookmarkPlaceIds: bookmarks.map((b) => b.placeId),
    });
  } catch {
    return NextResponse.json({ user: null, unreadCount: 0, bookmarkPlaceIds: [] });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const name = body.name ? String(body.name).trim() : undefined;
    const phone = body.phone !== undefined ? String(body.phone).trim() : undefined;
    const locality =
      body.locality !== undefined ? String(body.locality).trim() : undefined;
    const currentPassword = body.currentPassword
      ? String(body.currentPassword)
      : undefined;
    const newPassword = body.newPassword ? String(body.newPassword) : undefined;

    const user = await prisma.user.findUnique({ where: { id: session.userId } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let passwordHashUpdate: string | undefined;
    if (newPassword) {
      if (newPassword.length < 6) {
        return NextResponse.json(
          { error: "New password must be at least 6 characters" },
          { status: 400 }
        );
      }
      if (!currentPassword) {
        return NextResponse.json(
          { error: "Current password is required to set a new password" },
          { status: 400 }
        );
      }
      const matches = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!matches) {
        return NextResponse.json(
          { error: "Current password is incorrect" },
          { status: 400 }
        );
      }
      passwordHashUpdate = await bcrypt.hash(newPassword, 10);
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(name ? { name } : {}),
        ...(phone !== undefined ? { phone: phone || null } : {}),
        ...(locality !== undefined ? { locality: locality || null } : {}),
        ...(passwordHashUpdate ? { passwordHash: passwordHashUpdate } : {}),
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        phone: true,
        locality: true,
      },
    });

    const token = await signSessionToken({
      userId: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role as UserRole,
    });

    const response = NextResponse.json({ user: updated });
    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error("Profile update error:", err);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
