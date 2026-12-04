import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";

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
    const existingReport = await prisma.hazardReport.findUnique({
      where: { id: reportId },
    });
    if (!existingReport) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const existingUpvote = await prisma.hazardUpvote.findUnique({
      where: {
        reportId_userId: { reportId, userId: session.userId },
      },
    });

    const updated = await prisma.$transaction(async (tx) => {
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

    return NextResponse.json(updated);
  } catch (err) {
    console.error("Upvote error:", err);
    return NextResponse.json(
      { error: "Failed to toggle upvote" },
      { status: 500 }
    );
  }
}
