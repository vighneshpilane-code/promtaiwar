import { NextResponse, type NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  AUTH_COOKIE_NAME,
  getSession,
  signSessionToken,
  type UserRole,
} from "@/lib/auth";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    if (!session) {
      return NextResponse.json({ user: null, unreadCount: 0, bookmarkPlaceIds: [] });
    }

    const data = await withDbFallback(
      async () => {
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
        return { user, unreadCount, bookmarkPlaceIds: bookmarks.map((b) => b.placeId) };
      },
      () => {
        const s = getFallbackStore();
        const found = s.users.find((u) => u.id === session.userId);
        if (!found) return { user: null, unreadCount: 0, bookmarkPlaceIds: [] };
        return {
          user: {
            id: found.id,
            email: found.email,
            name: found.name,
            role: found.role,
            phone: found.phone,
            locality: found.locality,
            createdAt: found.createdAt,
          },
          unreadCount: s.notifications.filter(
            (n) => n.userId === session.userId && !n.read
          ).length,
          bookmarkPlaceIds: s.bookmarks
            .filter((b) => b.userId === session.userId)
            .map((b) => b.placeId),
        };
      }
    );

    if (!data.user) {
      return NextResponse.json({ user: null, unreadCount: 0, bookmarkPlaceIds: [] });
    }

    return NextResponse.json(data);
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

    if (newPassword && newPassword.length < 6) {
      return NextResponse.json(
        { error: "New password must be at least 6 characters" },
        { status: 400 }
      );
    }
    if (newPassword && !currentPassword) {
      return NextResponse.json(
        { error: "Current password is required to set a new password" },
        { status: 400 }
      );
    }

    const outcome = await withDbFallback(
      async () => {
        const user = await prisma.user.findUnique({ where: { id: session.userId } });
        if (!user) return { error: "User not found", status: 404 as const };

        let passwordHashUpdate: string | undefined;
        if (newPassword && currentPassword) {
          const matches = await bcrypt.compare(currentPassword, user.passwordHash);
          if (!matches) {
            return { error: "Current password is incorrect", status: 400 as const };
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
        return { user: updated, status: 200 as const };
      },
      async () => {
        const user = getFallbackStore().users.find((u) => u.id === session.userId);
        if (!user) return { error: "User not found", status: 404 as const };
        if (newPassword && currentPassword) {
          const matches = await bcrypt.compare(currentPassword, user.passwordHash);
          if (!matches) {
            return { error: "Current password is incorrect", status: 400 as const };
          }
          user.passwordHash = await bcrypt.hash(newPassword, 10);
        }
        if (name) user.name = name;
        if (phone !== undefined) user.phone = phone || null;
        if (locality !== undefined) user.locality = locality || null;
        return {
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            phone: user.phone,
            locality: user.locality,
          },
          status: 200 as const,
        };
      }
    );

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const updated = outcome.user;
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
