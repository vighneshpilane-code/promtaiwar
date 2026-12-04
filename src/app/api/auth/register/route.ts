import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import {
  AUTH_COOKIE_NAME,
  signSessionToken,
  type UserRole,
} from "@/lib/auth";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || "")
      .trim()
      .toLowerCase();
    const name = String(body.name || "").trim();
    const password = String(body.password || "");
    const phone = body.phone ? String(body.phone).trim() : null;
    const locality = body.locality ? String(body.locality).trim() : "Shivajinagar";
    const requestedRole = String(body.role || "RESIDENT").toUpperCase();
    const role: UserRole =
      requestedRole === "TOURIST" ? "TOURIST" : "RESIDENT";

    if (!email || !name || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and password (6+ chars) are required" },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await withDbFallback(
      async () => {
        const existing = await prisma.user.findUnique({ where: { email } });
        if (existing) return { conflict: true as const };

        const user = await prisma.user.create({
          data: { email, name, passwordHash, role, phone, locality },
        });
        await prisma.notification.create({
          data: {
            userId: user.id,
            title: "Welcome to City Life AI",
            body: "Your civic account is active. Explore interactive 3D maps, bookmarks, and safety alerts.",
            type: "INFO",
            link: "/map",
          },
        });
        return { conflict: false as const, user };
      },
      () => {
        const s = getFallbackStore();
        if (s.users.some((u) => u.email === email)) {
          return { conflict: true as const };
        }
        const user = {
          id: `user-${Date.now()}`,
          email,
          name,
          passwordHash,
          role,
          phone,
          locality,
          createdAt: new Date(),
        };
        s.users.push(user);
        s.notifications.unshift({
          id: `notif-${Date.now()}`,
          userId: user.id,
          title: "Welcome to City Life AI",
          body: "Your civic account is active. Explore interactive 3D maps, bookmarks, and safety alerts.",
          type: "INFO",
          read: false,
          link: "/map",
          createdAt: new Date(),
        });
        return { conflict: false as const, user };
      }
    );

    if (result.conflict) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 }
      );
    }

    const { user } = result;
    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role,
    });

    const response = NextResponse.json(
      {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          phone: user.phone,
          locality: user.locality,
        },
      },
      { status: 201 }
    );

    response.cookies.set(AUTH_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json(
      { error: "Registration failed" },
      { status: 500 }
    );
  }
}
