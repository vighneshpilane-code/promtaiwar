import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const session = await getSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "Please sign in to upvote hazard reports" },
      { status: 401 }
    );
  }

  const reportId = params.id;

  try {
    const result = await withDbFallback(
      async () => {
        const existingReport = await prisma.hazardReport.findUnique({
          where: { id: reportId },
        });
        if (!existingReport) return null;

        const existingUpvote = await prisma.hazardUpvote.findUnique({
          where: { reportId_userId: { reportId, userId: session.userId } },
        });

        return prisma.$transaction(async (tx) => {
          if (existingUpvote) {
            await tx.hazardUpvote.delete({ where: { id: existingUpvote.id } });
            const report = await tx.hazardReport.update({
              where: { id: reportId },
              data: { upvotes: { decrement: 1 } },
            });
            return { upvotes: Math.max(0, report.upvotes), hasUpvoted: false };
          }
          await tx.hazardUpvote.create({
            data: { reportId, userId: session.userId },
          });
          const report = await tx.hazardReport.update({
            where: { id: reportId },
            data: { upvotes: { increment: 1 } },
          });
          return { upvotes: report.upvotes, hasUpvoted: true };
        });
      },
      () => {
        const report = getFallbackStore().hazards.find((h) => h.id === reportId);
        if (!report) return null;
        const idx = report.upvoterIds.indexOf(session.userId);
        if (idx >= 0) {
          report.upvoterIds.splice(idx, 1);
          report.upvotes = Math.max(0, report.upvotes - 1);
          return { upvotes: report.upvotes, hasUpvoted: false };
        }
        report.upvoterIds.push(session.userId);
        report.upvotes += 1;
        return { upvotes: report.upvotes, hasUpvoted: true };
      }
    );

    if (!result) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("Upvote error:", err);
    return NextResponse.json(
      { error: "Failed to toggle upvote" },
      { status: 500 }
    );
  }
}
