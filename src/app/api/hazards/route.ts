import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { HAZARD_SEVERITIES, HAZARD_TYPES } from "@/lib/utils";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const session = await getSession(request);
    const { searchParams } = request.nextUrl;
    const status = searchParams.get("status")?.trim().toUpperCase();
    const type = searchParams.get("type")?.trim().toUpperCase();
    const mine = searchParams.get("mine") === "true";

    if (mine && !session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formatted = await withDbFallback(
      async () => {
        const where: Record<string, unknown> = {};
        if (status && status !== "ALL") where.status = status;
        if (type && type !== "ALL") where.type = type;
        if (mine && session) where.reporterId = session.userId;

        const reports = await prisma.hazardReport.findMany({
          where,
          include: {
            reporter: { select: { name: true, role: true } },
            upvoteRecords: session
              ? { where: { userId: session.userId }, select: { id: true } }
              : false,
          },
          orderBy: [{ createdAt: "desc" }],
        });

        return reports.map((r) => ({
          id: r.id,
          title: r.title,
          description: r.description,
          type: r.type,
          severity: r.severity,
          status: r.status,
          lat: r.lat,
          lng: r.lng,
          address: r.address,
          upvotes: r.upvotes,
          resolutionNote: r.resolutionNote,
          createdAt: r.createdAt,
          reporterName: r.reporter.name,
          hasUpvoted: Array.isArray(r.upvoteRecords) && r.upvoteRecords.length > 0,
        }));
      },
      () => {
        return getFallbackStore().hazards
          .filter((r) => {
            if (status && status !== "ALL" && r.status !== status) return false;
            if (type && type !== "ALL" && r.type !== type) return false;
            if (mine && session && r.reporterId !== session.userId) return false;
            return true;
          })
          .map((r) => ({
            id: r.id,
            title: r.title,
            description: r.description,
            type: r.type,
            severity: r.severity,
            status: r.status,
            lat: r.lat,
            lng: r.lng,
            address: r.address,
            upvotes: r.upvotes,
            resolutionNote: r.resolutionNote,
            createdAt: r.createdAt,
            reporterName: r.reporterName,
            hasUpvoted: session ? r.upvoterIds.includes(session.userId) : false,
          }));
      }
    );

    return NextResponse.json({ reports: formatted });
  } catch (err) {
    console.error("Hazards GET error:", err);
    return NextResponse.json(
      { error: "Failed to load hazard reports" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to submit a hazard report" },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const title = String(body.title || "").trim();
    const description = String(body.description || "").trim();
    const type = String(body.type || "OTHER").toUpperCase();
    const severity = String(body.severity || "MEDIUM").toUpperCase();
    const address = String(body.address || "").trim();
    const lat = Number(body.lat);
    const lng = Number(body.lng);

    if (!title || !description || !address) {
      return NextResponse.json(
        { error: "Title, description, and address are required" },
        { status: 400 }
      );
    }
    if (!HAZARD_TYPES.includes(type as (typeof HAZARD_TYPES)[number])) {
      return NextResponse.json({ error: "Invalid hazard type" }, { status: 400 });
    }
    if (!HAZARD_SEVERITIES.includes(severity as (typeof HAZARD_SEVERITIES)[number])) {
      return NextResponse.json({ error: "Invalid severity" }, { status: 400 });
    }
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "Valid coordinates are required" },
        { status: 400 }
      );
    }

    const report = await withDbFallback(
      async () => {
        const created = await prisma.hazardReport.create({
          data: {
            title,
            description,
            type,
            severity,
            status: "PENDING",
            lat,
            lng,
            address,
            upvotes: 1,
            reporterId: session.userId,
          },
        });
        await prisma.hazardUpvote.create({
          data: { reportId: created.id, userId: session.userId },
        });
        return created;
      },
      () => {
        const item = {
          id: `hz-${Date.now()}`,
          title,
          description,
          type,
          severity,
          status: "PENDING",
          lat,
          lng,
          address,
          upvotes: 1,
          reporterId: session.userId,
          reporterName: session.name,
          reporterEmail: session.email,
          resolutionNote: null,
          createdAt: new Date(),
          upvoterIds: [session.userId],
        };
        getFallbackStore().hazards.unshift(item);
        return item;
      }
    );

    return NextResponse.json({ report }, { status: 201 });
  } catch (err) {
    console.error("Hazards POST error:", err);
    return NextResponse.json(
      { error: "Failed to create hazard report" },
      { status: 500 }
    );
  }
}
