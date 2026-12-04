import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { validateHazardsCsv, validatePlacesCsv } from "@/lib/csv";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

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
    const datasetType = String(body.datasetType || "PLACES").toUpperCase();
    const csvText = String(body.csvText || "");

    if (!csvText.trim()) {
      return NextResponse.json(
        { error: "CSV content is empty" },
        { status: 400 }
      );
    }

    if (datasetType === "PLACES") {
      const wards = await withDbFallback(
        () => prisma.ward.findMany({ select: { id: true, code: true, name: true } }),
        () => getFallbackStore().wards.map((w) => ({ id: w.id, code: w.code, name: w.name }))
      );
      const wardByCode = new Map(wards.map((w) => [w.code.toUpperCase(), w]));
      const { validRows, errors } = validatePlacesCsv(
        csvText,
        new Set(wardByCode.keys())
      );

      if (errors.length > 0) {
        return NextResponse.json(
          {
            error: `CSV validation failed with ${errors.length} error(s)`,
            errors,
            importedCount: 0,
          },
          { status: 400 }
        );
      }

      await withDbFallback(
        () =>
          prisma.$transaction(async (tx) => {
            await tx.place.createMany({
              data: validRows.map((r) => ({
                name: r.name,
                category: r.category,
                wardId: wardByCode.get(r.wardCode)!.id,
                lat: r.lat,
                lng: r.lng,
                rating: r.rating,
                priceTier: r.priceTier,
                address: r.address,
                description: r.description,
                openHours: r.openHours,
                tags: r.tags,
              })),
            });

            await tx.auditLog.create({
              data: {
                actorId: session.userId,
                action: "CSV_IMPORTED",
                targetType: "Place",
                targetId: `BATCH-${validRows.length}`,
                metadataJson: JSON.stringify({
                  datasetType: "PLACES",
                  importedCount: validRows.length,
                }),
              },
            });
          }),
        () => {
          const s = getFallbackStore();
          validRows.forEach((r, idx) => {
            const w = wardByCode.get(r.wardCode)!;
            s.places.push({
              id: `csv-p-${Date.now()}-${idx}`,
              name: r.name,
              category: r.category,
              wardId: w.id,
              lat: r.lat,
              lng: r.lng,
              rating: r.rating,
              reviewCount: 1,
              priceTier: r.priceTier,
              address: r.address,
              description: r.description,
              openHours: r.openHours,
              tags: r.tags,
              ward: { id: w.id, name: w.name, code: w.code },
            });
          });
          s.auditLogs.unshift({
            id: `aud-${Date.now()}`,
            action: "CSV_IMPORTED",
            targetType: "Place",
            targetId: `BATCH-${validRows.length}`,
            metadataJson: JSON.stringify({ datasetType: "PLACES", importedCount: validRows.length }),
            createdAt: new Date(),
            actor: { name: session.name, email: session.email },
          });
        }
      );

      return NextResponse.json({
        importedCount: validRows.length,
        datasetType: "PLACES",
      });
    }

    if (datasetType === "HAZARDS") {
      const { validRows, errors } = validateHazardsCsv(csvText);
      if (errors.length > 0) {
        return NextResponse.json(
          {
            error: `CSV validation failed with ${errors.length} error(s)`,
            errors,
            importedCount: 0,
          },
          { status: 400 }
        );
      }

      await withDbFallback(
        () =>
          prisma.$transaction(async (tx) => {
            await tx.hazardReport.createMany({
              data: validRows.map((r) => ({
                title: r.title,
                type: r.type,
                severity: r.severity,
                status: "VERIFIED",
                lat: r.lat,
                lng: r.lng,
                address: r.address,
                description: r.description,
                upvotes: 1,
                reporterId: session.userId,
              })),
            });

            await tx.auditLog.create({
              data: {
                actorId: session.userId,
                action: "CSV_IMPORTED",
                targetType: "HazardReport",
                targetId: `BATCH-${validRows.length}`,
                metadataJson: JSON.stringify({
                  datasetType: "HAZARDS",
                  importedCount: validRows.length,
                }),
              },
            });
          }),
        () => {
          const s = getFallbackStore();
          validRows.forEach((r, idx) => {
            s.hazards.unshift({
              id: `csv-h-${Date.now()}-${idx}`,
              title: r.title,
              type: r.type,
              severity: r.severity,
              status: "VERIFIED",
              lat: r.lat,
              lng: r.lng,
              address: r.address,
              description: r.description,
              upvotes: 1,
              reporterId: session.userId,
              reporterName: session.name,
              reporterEmail: session.email,
              resolutionNote: null,
              createdAt: new Date(),
              upvoterIds: [session.userId],
            });
          });
          s.auditLogs.unshift({
            id: `aud-${Date.now()}`,
            action: "CSV_IMPORTED",
            targetType: "HazardReport",
            targetId: `BATCH-${validRows.length}`,
            metadataJson: JSON.stringify({ datasetType: "HAZARDS", importedCount: validRows.length }),
            createdAt: new Date(),
            actor: { name: session.name, email: session.email },
          });
        }
      );

      return NextResponse.json({
        importedCount: validRows.length,
        datasetType: "HAZARDS",
      });
    }

    return NextResponse.json(
      { error: "Unsupported datasetType; expected PLACES or HAZARDS" },
      { status: 400 }
    );
  } catch (err) {
    console.error("Admin CSV import error:", err);
    return NextResponse.json(
      { error: "CSV import failed" },
      { status: 500 }
    );
  }
}
