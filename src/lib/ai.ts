import { prisma } from "@/lib/prisma";
import { getFallbackStore, withDbFallback } from "@/lib/fallback-store";

export interface AssistantResponse {
  reply: string;
  mode: "gemini" | "grounded-local";
  citations: {
    places: string[];
    wards: string[];
    hazards: string[];
  };
}

export async function generateCityAssistantReply(
  prompt: string
): Promise<AssistantResponse> {
  const [wards, places, hazards, alerts, latestStats] = await withDbFallback(
    () =>
      Promise.all([
        prisma.ward.findMany({ orderBy: { code: "asc" } }),
        prisma.place.findMany({
          include: { ward: { select: { name: true } } },
          orderBy: { rating: "desc" },
        }),
        prisma.hazardReport.findMany({
          where: { status: { in: ["VERIFIED", "PENDING"] } },
          orderBy: { upvotes: "desc" },
        }),
        prisma.emergencyAlert.findMany({
          where: { active: true },
          orderBy: { createdAt: "desc" },
        }),
        prisma.demographicStat.findMany({
          where: { year: 2025 },
          include: { ward: { select: { name: true, areaSqKm: true, transitScore: true } } },
          orderBy: { densityPerSqKm: "desc" },
        }),
      ]),
    () => {
      const s = getFallbackStore();
      return [
        s.wards,
        s.places,
        s.hazards.filter((h) => ["VERIFIED", "PENDING"].includes(h.status)),
        s.alerts.filter((a) => a.active),
        s.demographics
          .filter((d) => d.year === 2025)
          .sort((a, b) => b.densityPerSqKm - a.densityPerSqKm),
      ] as const;
    }
  );

  const groundedContext = {
    wards: wards.map((w) => ({
      name: w.name,
      code: w.code,
      transitScore: w.transitScore,
      healthcareScore: w.healthcareScore,
      greenSpaceScore: w.greenSpaceScore,
    })),
    demographics2025: latestStats.map((s) => ({
      ward: s.ward.name,
      population: s.population,
      densityPerSqKm: s.densityPerSqKm,
      medianAge: s.medianAge,
    })),
    topPlaces: places.slice(0, 14).map((p) => ({
      name: p.name,
      category: p.category,
      ward: p.ward.name,
      rating: p.rating,
      priceTier: p.priceTier,
      openHours: p.openHours,
    })),
    activeHazards: hazards.map((h) => ({
      title: h.title,
      type: h.type,
      severity: h.severity,
      status: h.status,
      address: h.address,
    })),
    activeAlerts: alerts.map((a) => ({
      title: a.title,
      level: a.level,
      message: a.message,
    })),
  };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`;
      const res = await fetch(geminiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `You are City Life AI, a grounded smart-city assistant. Answer strictly using the municipal database JSON below. Highlight active hazards/alerts whenever recommending routes or districts.\n\nMUNICIPAL_CONTEXT:\n${JSON.stringify(
                    groundedContext
                  )}\n\nUSER_QUESTION:\n${prompt}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0.35, maxOutputTokens: 550 },
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const text =
          json?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? "";
        if (text) {
          return {
            reply: text,
            mode: "gemini",
            citations: {
              places: places.slice(0, 4).map((p) => p.name),
              wards: wards.slice(0, 3).map((w) => w.name),
              hazards: hazards.slice(0, 3).map((h) => h.title),
            },
          };
        }
      }
    } catch {
      // Fall back to deterministic grounded synthesis
    }
  }

  // Deterministic grounded municipal synthesis
  const q = prompt.toLowerCase();
  const hazardCitations = hazards.slice(0, 3).map((h) => h.title);

  if (q.includes("tour") || q.includes("itinerary") || q.includes("1-day") || q.includes("visit")) {
    const heritage = places.filter((p) => p.category === "HISTORICAL").slice(0, 2);
    const attraction = places.find((p) => p.category === "ATTRACTION");
    const dining = places.filter((p) => p.category === "DINING").slice(0, 2);
    const lines = [
      "Here is a grounded 1-Day City Life AI Itinerary based on top-rated municipal spots:",
      `- Morning (${heritage[0]?.openHours || "09:30"}): Start at **${heritage[0]?.name}** (${heritage[0]?.ward.name}, ★ ${heritage[0]?.rating}) and explore nearby **${heritage[1]?.name ?? "Pataleshwar Caves"}**.`,
      `- Lunch: Stop at **${dining[1]?.name ?? dining[0]?.name}** (${dining[1]?.ward.name ?? dining[0]?.ward.name}, ★ ${dining[1]?.rating ?? dining[0]?.rating}).`,
      `- Afternoon / Sunset: Head to **${attraction?.name}** (${attraction?.ward.name}, ★ ${attraction?.rating}) for skyline views.`,
      `- Dinner: Wrap up at **${dining[0]?.name}** (${dining[0]?.ward.name}).`,
      "",
      hazards.length > 0
        ? `Safety Note: Watch for active hazard **${hazards[0].title}** (${hazards[0].severity}) at ${hazards[0].address}.`
        : "No active road hazards reported along major corridors.",
    ];
    return {
      reply: lines.join("\n"),
      mode: "grounded-local",
      citations: {
        places: [...heritage, attraction, ...dining]
          .filter(Boolean)
          .map((p) => p!.name),
        wards: ["Deccan Gymkhana", "Koregaon Park", "Kothrud"],
        hazards: hazardCitations,
      },
    };
  }

  if (q.includes("density") || q.includes("ward") || q.includes("population") || q.includes("compare")) {
    const topDensity = latestStats.slice(0, 3);
    const lowestDensity = latestStats[latestStats.length - 1];
    const lines = [
      "2025 Municipal Ward Density & Accessibility Comparison:",
      ...topDensity.map(
        (s) =>
          `- **${s.ward.name}**: ${s.population.toLocaleString()} residents (${Math.round(
            s.densityPerSqKm
          ).toLocaleString()} / km²), median age ${s.medianAge}, transit score ${
            s.ward.transitScore
          }/100.`
      ),
      lowestDensity
        ? `- Lowest density ward: **${lowestDensity.ward.name}** at ${Math.round(
            lowestDensity.densityPerSqKm
          ).toLocaleString()} / km² (population ${lowestDensity.population.toLocaleString()}).`
        : "",
    ].filter(Boolean);
    return {
      reply: lines.join("\n"),
      mode: "grounded-local",
      citations: {
        places: [],
        wards: latestStats.map((s) => s.ward.name),
        hazards: [],
      },
    };
  }

  if (q.includes("hazard") || q.includes("alert") || q.includes("safe") || q.includes("traffic") || q.includes("rain") || q.includes("water")) {
    const lines = [
      `Active Municipal Advisories (${alerts.length}) & Road Hazards (${hazards.length}):`,
      ...alerts.map((a) => `- [${a.level}] **${a.title}**: ${a.message}`),
      ...hazards
        .slice(0, 4)
        .map(
          (h) =>
            `- [${h.severity} • ${h.status}] **${h.title}** at ${h.address} (${h.upvotes} upvotes)`
        ),
    ];
    return {
      reply: lines.join("\n"),
      mode: "grounded-local",
      citations: {
        places: [],
        wards: wards.slice(0, 3).map((w) => w.name),
        hazards: hazards.slice(0, 4).map((h) => h.title),
      },
    };
  }

  if (q.includes("food") || q.includes("dining") || q.includes("eat") || q.includes("restaurant") || q.includes("cafe") || q.includes("hospital") || q.includes("metro")) {
    const targetCategory = q.includes("hospital")
      ? "HOSPITAL"
      : q.includes("metro") || q.includes("transit")
      ? "TRANSIT"
      : "DINING";
    const matched = places.filter((p) => p.category === targetCategory).slice(0, 4);
    const lines = [
      `Top grounded ${targetCategory.toLowerCase()} options in the city:`,
      ...matched.map(
        (p) =>
          `- **${p.name}** (${p.ward.name}) — ★ ${p.rating} • ${p.openHours} • ${p.address}`
      ),
    ];
    return {
      reply: lines.join("\n"),
      mode: "grounded-local",
      citations: {
        places: matched.map((p) => p.name),
        wards: Array.from(new Set(matched.map((p) => p.ward.name))),
        hazards: hazardCitations.slice(0, 1),
      },
    };
  }

  // General grounded summary
  const topPlaces = places.slice(0, 3);
  return {
    reply: [
      `City Life AI currently tracks **${wards.length} municipal wards**, **${places.length} curated directory places**, and **${hazards.length} active hazard reports**.`,
      `Top-rated highlights right now: ${topPlaces
        .map((p) => `${p.name} (★ ${p.rating})`)
        .join(", ")}.`,
      alerts[0]
        ? `Active ${alerts[0].level} Alert: ${alerts[0].title} — ${alerts[0].message}`
        : "",
      "Ask me for a 1-day tour, ward density comparison, top dining/hospitals, or active road hazards!",
    ]
      .filter(Boolean)
      .join("\n\n"),
    mode: "grounded-local",
    citations: {
      places: topPlaces.map((p) => p.name),
      wards: wards.slice(0, 3).map((w) => w.name),
      hazards: hazardCitations.slice(0, 2),
    },
  };
}
