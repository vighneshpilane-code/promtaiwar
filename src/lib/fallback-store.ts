import bcrypt from "bcryptjs";

function makeFootprint(lat: number, lng: number, dLat = 0.00035, dLng = 0.00042) {
  return JSON.stringify([
    [lat - dLat, lng - dLng],
    [lat - dLat, lng + dLng],
    [lat + dLat, lng + dLng],
    [lat + dLat, lng - dLng],
  ]);
}

export async function withDbFallback<T, F = T>(
  dbFn: () => Promise<T>,
  fallbackFn: () => F | Promise<F>
): Promise<T | F> {
  try {
    return await dbFn();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const isUnavailableDb =
      message.includes("Environment variable not found: DATABASE_URL") ||
      message.includes("Unable to open the database file") ||
      message.includes("does not exist in the current database") ||
      message.includes("PrismaClientInitializationError") ||
      message.includes("Error querying the database");

    if (isUnavailableDb || !process.env.DATABASE_URL) {
      return await fallbackFn();
    }
    throw err;
  }
}

export interface FallbackStore {
  users: {
    id: string;
    email: string;
    passwordHash: string;
    plainPasswordForDemo?: string;
    name: string;
    role: "ADMIN" | "RESIDENT" | "TOURIST";
    phone: string | null;
    locality: string | null;
    createdAt: Date;
  }[];
  wards: {
    id: string;
    name: string;
    code: string;
    description: string;
    centerLat: number;
    centerLng: number;
    areaSqKm: number;
    transitScore: number;
    healthcareScore: number;
    schoolScore: number;
    greenSpaceScore: number;
  }[];
  places: {
    id: string;
    name: string;
    category: string;
    wardId: string;
    lat: number;
    lng: number;
    rating: number;
    reviewCount: number;
    priceTier: number;
    address: string;
    description: string;
    openHours: string;
    tags: string;
    ward: { id: string; name: string; code: string };
  }[];
  buildings: {
    id: string;
    parcelCode: string;
    name: string;
    wardId: string;
    category: string;
    floors: number;
    heightMeters: number;
    builtYear: number;
    housingUnits: number;
    footprintAreaSqM: number;
    lat: number;
    lng: number;
    footprintGeoJson: string;
    structuralGrade: string;
    ward: { name: string; code: string };
  }[];
  demographics: {
    id: string;
    wardId: string;
    year: number;
    population: number;
    densityPerSqKm: number;
    medianAge: number;
    genderRatio: number;
    avgHouseholdSize: number;
    age0to17Pct: number;
    age18to35Pct: number;
    age36to59Pct: number;
    age60PlusPct: number;
    ward: { name: string; code: string; areaSqKm: number; transitScore: number };
  }[];
  hazards: {
    id: string;
    title: string;
    description: string;
    type: string;
    severity: string;
    status: string;
    lat: number;
    lng: number;
    address: string;
    upvotes: number;
    reporterId: string;
    reporterName: string;
    reporterEmail: string;
    resolutionNote: string | null;
    createdAt: Date;
    upvoterIds: string[];
  }[];
  alerts: {
    id: string;
    title: string;
    message: string;
    level: string;
    wardId: string | null;
    ward: { name: string; code: string } | null;
    active: boolean;
    createdBy: { name: string };
    createdAt: Date;
  }[];
  corridors: {
    id: string;
    name: string;
    wardId: string;
    congestionLevel: string;
    delayMinutes: number;
    avgSpeedKmh: number;
    pathGeoJson: string;
    ward: { name: string; code: string };
  }[];
  bookmarks: { id: string; userId: string; placeId: string; createdAt: Date }[];
  notifications: {
    id: string;
    userId: string;
    title: string;
    body: string;
    type: string;
    read: boolean;
    link: string | null;
    createdAt: Date;
  }[];
  auditLogs: {
    id: string;
    action: string;
    targetType: string;
    targetId: string;
    metadataJson: string;
    createdAt: Date;
    actor: { name: string; email: string };
  }[];
}

function buildInitialStore(): FallbackStore {
  const users: FallbackStore["users"] = [
    {
      id: "demo-admin",
      email: "admin@citylife.ai",
      passwordHash: bcrypt.hashSync("Admin@123456", 8),
      name: "Aarav Kulkarni",
      role: "ADMIN",
      phone: "+91 98230 11001",
      locality: "Shivajinagar",
      createdAt: new Date(),
    },
    {
      id: "demo-resident",
      email: "resident@citylife.ai",
      passwordHash: bcrypt.hashSync("Resident@123456", 8),
      name: "Meera Deshmukh",
      role: "RESIDENT",
      phone: "+91 98230 22002",
      locality: "Kothrud",
      createdAt: new Date(),
    },
    {
      id: "demo-tourist",
      email: "tourist@citylife.ai",
      passwordHash: bcrypt.hashSync("Tourist@123456", 8),
      name: "Liam Mercer",
      role: "TOURIST",
      phone: "+91 98230 33003",
      locality: "Koregaon Park",
      createdAt: new Date(),
    },
  ];

  const wards: FallbackStore["wards"] = [
    {
      id: "ward-01",
      name: "Shivajinagar",
      code: "WARD-01",
      description: "Administrative core with central transit interchange and civic campuses.",
      centerLat: 18.5308,
      centerLng: 73.8475,
      areaSqKm: 11.4,
      transitScore: 94,
      healthcareScore: 88,
      schoolScore: 91,
      greenSpaceScore: 68,
    },
    {
      id: "ward-02",
      name: "Koregaon Park",
      code: "WARD-02",
      description: "Tree-lined riverside cultural district known for dining and parks.",
      centerLat: 18.5362,
      centerLng: 73.8939,
      areaSqKm: 8.6,
      transitScore: 79,
      healthcareScore: 90,
      schoolScore: 84,
      greenSpaceScore: 92,
    },
    {
      id: "ward-03",
      name: "Deccan Gymkhana",
      code: "WARD-03",
      description: "Historic residential-commercial hub linking heritage precincts and metro.",
      centerLat: 18.5158,
      centerLng: 73.8414,
      areaSqKm: 9.2,
      transitScore: 91,
      healthcareScore: 89,
      schoolScore: 95,
      greenSpaceScore: 74,
    },
    {
      id: "ward-04",
      name: "Kothrud",
      code: "WARD-04",
      description: "Dense family residential ward featuring hillside trails and Metro Aqua Line.",
      centerLat: 18.5074,
      centerLng: 73.8077,
      areaSqKm: 16.8,
      transitScore: 83,
      healthcareScore: 85,
      schoolScore: 92,
      greenSpaceScore: 81,
    },
    {
      id: "ward-05",
      name: "Camp & MG Road",
      code: "WARD-05",
      description: "Cantonment heritage avenue with major hospitals and central rail access.",
      centerLat: 18.5196,
      centerLng: 73.8788,
      areaSqKm: 10.5,
      transitScore: 92,
      healthcareScore: 96,
      schoolScore: 89,
      greenSpaceScore: 76,
    },
    {
      id: "ward-06",
      name: "Baner",
      code: "WARD-06",
      description: "Fast-growing mixed-use tech corridor with expressway connectivity.",
      centerLat: 18.559,
      centerLng: 73.7868,
      areaSqKm: 15.2,
      transitScore: 72,
      healthcareScore: 82,
      schoolScore: 86,
      greenSpaceScore: 79,
    },
  ];

  const wardById = new Map(wards.map((w) => [w.id, w]));
  const rawPlaces = [
    ["p1", "Shaniwar Wada Citadel", "HISTORICAL", "ward-03", 18.5195, 73.8553, 4.7, 4820, 1, "Shaniwar Peth, Near Bajirao Road", "18th-century fortified palace complex with monumental timber gates and lotus fountains.", "09:30 - 17:30", "heritage,fort,architecture"],
    ["p2", "Aga Khan Palace & Gardens", "HISTORICAL", "ward-02", 18.5525, 73.9014, 4.8, 3910, 1, "Nagar Road, Kalyani Nagar Border", "Italianate arches and manicured riverside lawns housing historical archives.", "09:00 - 17:30", "heritage,museum,gardens"],
    ["p3", "Pataleshwar Rock-Cut Caves", "HISTORICAL", "ward-01", 18.5269, 73.8454, 4.6, 1840, 0, "Jangli Maharaj Road, Shivajinagar", "8th-century monolithic basalt shrine carved beneath the civic boulevard.", "08:30 - 17:30", "monolith,caves,free-entry"],
    ["p4", "Osho Teerth Park", "ATTRACTION", "ward-02", 18.5378, 73.8891, 4.7, 2630, 0, "Lane 1, Koregaon Park", "Serene bamboo-canopy walking park with stepped stream channels.", "06:00 - 18:00", "park,nature,walking"],
    ["p5", "Vetal Tekdi Biodiversity Trail", "ATTRACTION", "ward-04", 18.5236, 73.8169, 4.9, 5410, 0, "ARAI Hill Approach, Kothrud", "Panoramic hilltop urban forest trail offering 360-degree skyline views.", "05:30 - 20:00", "hiking,sunrise,skyline"],
    ["p6", "Raja Dinkar Kelkar Museum", "ATTRACTION", "ward-03", 18.5106, 73.8543, 4.7, 2490, 1, "Bajirao Road, Deccan", "Collection of 20,000+ traditional lamps, carvings, and folk artifacts.", "10:00 - 17:30", "museum,culture,art"],
    ["p7", "Malaka Spice Courtyard", "DINING", "ward-02", 18.5367, 73.8975, 4.6, 2870, 3, "Lane 5, Koregaon Park", "Open-air lantern-lit Pan-Asian kitchen showcasing regional curries.", "11:30 - 23:30", "asian,courtyard,dinner"],
    ["p8", "Vaishali Heritage Cafe", "DINING", "ward-03", 18.5191, 73.8414, 4.5, 6150, 1, "Fergusson College Road, Deccan", "Iconic neighborhood South Indian breakfast institution since 1951.", "07:00 - 23:00", "breakfast,coffee,budget"],
    ["p9", "Goodluck Cafe & Bakery", "DINING", "ward-03", 18.5177, 73.8416, 4.4, 5340, 1, "Fergusson College Road Junction", "Beloved heritage Irani cafe serving freshly baked brun maska and chai.", "07:30 - 23:30", "irani-cafe,bakery,chai"],
    ["p10", "Baner High Street Bistro Row", "DINING", "ward-06", 18.5637, 73.7793, 4.5, 1940, 3, "Panchshil High Street, Baner", "Modern pedestrian dining plaza with wood-fired kitchens and lounges.", "11:00 - 00:00", "bistro,rooftop,modern"],
    ["p11", "Conrad Urban Sanctuary", "HOTEL", "ward-02", 18.5364, 73.8832, 4.8, 2110, 4, "7 Mangaldas Road, Sangamvadi", "Art-deco luxury city hotel with skyline pool deck and concierge.", "24 Hours", "luxury,hotel,business"],
    ["p12", "Deccan Pavilion Boutique Stay", "HOTEL", "ward-03", 18.5142, 73.8388, 4.3, 920, 2, "Prabhat Road Lane 4, Deccan", "Walkable boutique stay steps from metro stations and cafes.", "24 Hours", "boutique,walkable,mid-range"],
    ["p13", "Ruby Hall Clinic Medical Center", "HOSPITAL", "ward-05", 18.5335, 73.8774, 4.6, 3420, 3, "40 Sassoon Road, Sangamwadi", "Multi-specialty tertiary care hospital with 24/7 Level-1 trauma dispatch.", "24 Hours", "emergency,trauma,24x7"],
    ["p14", "Sahyadri Specialty Hospital", "HOSPITAL", "ward-03", 18.5125, 73.8364, 4.6, 2150, 3, "Karve Road, Deccan", "Dedicated neurology, orthopedics, and 24-hour emergency medicine facility.", "24 Hours", "neurology,emergency,24x7"],
    ["p15", "Shivajinagar Metro Interchange", "TRANSIT", "ward-01", 18.5324, 73.8511, 4.5, 1640, 1, "Kamgar Putala, Shivajinagar", "Multimodal underground metro interchange linking Purple & feeder lines.", "06:00 - 23:00", "metro,bus,interchange"],
    ["p16", "Pune Junction Rail Terminal", "TRANSIT", "ward-05", 18.5289, 73.8744, 4.2, 8420, 1, "Station Road, Agarkar Nagar", "Primary intercity rail terminus connected to Metro Ruby Hall station.", "24 Hours", "rail,intercity,24x7"],
    ["p17", "Vanaz Metro Terminus", "TRANSIT", "ward-04", 18.5105, 73.8035, 4.6, 1120, 1, "Paud Road, Kothrud", "Elevated Aqua Line western terminus featuring EV bike docks.", "06:00 - 23:00", "metro,aqua-line,ev-dock"],
    ["p18", "Deccan Gymkhana Metro Station", "TRANSIT", "ward-03", 18.5162, 73.8435, 4.6, 1380, 1, "Sambhaji Bridge Approach, JM Road", "Riverfront elevated metro hub providing direct access to JM Road.", "06:00 - 23:00", "metro,riverfront,accessible"],
  ] as const;

  const places: FallbackStore["places"] = rawPlaces.map((r) => {
    const w = wardById.get(r[3])!;
    return {
      id: r[0],
      name: r[1],
      category: r[2],
      wardId: r[3],
      lat: r[4],
      lng: r[5],
      rating: r[6],
      reviewCount: r[7],
      priceTier: r[8],
      address: r[9],
      description: r[10],
      openHours: r[11],
      tags: r[12],
      ward: { id: w.id, name: w.name, code: w.code },
    };
  });

  const rawBuildings = [
    ["b1", "CAD-SHV-101", "Municipal Civic Tower A", "ward-01", "CIVIC", 14, 52.5, 2018, 0, 2840, 18.5314, 73.8482, "A+"],
    ["b2", "CAD-SHV-102", "Metro Plaza Commercial Annex", "ward-01", "COMMERCIAL", 11, 42.0, 2021, 0, 3120, 18.5329, 73.8504, "A+"],
    ["b3", "CAD-KP-201", "Mula Riverfront Residences", "ward-02", "RESIDENTIAL", 16, 56.0, 2020, 128, 2650, 18.5371, 73.8902, "A+"],
    ["b4", "CAD-KP-203", "Aga Khan Heritage Pavilion", "ward-02", "HERITAGE", 2, 14.0, 1892, 0, 4200, 18.5525, 73.9014, "H1"],
    ["b5", "CAD-DEC-301", "Shaniwar Heritage Precinct Block", "ward-03", "HERITAGE", 3, 16.5, 1732, 0, 6400, 18.5195, 73.8553, "H1"],
    ["b6", "CAD-DEC-303", "Sahyadri Clinical Block", "ward-03", "HEALTHCARE", 10, 38.0, 2017, 0, 2950, 18.5125, 73.8364, "A+"],
    ["b7", "CAD-KOT-401", "Paud Greenview Heights", "ward-04", "RESIDENTIAL", 18, 61.0, 2022, 192, 3400, 18.5089, 73.8058, "A+"],
    ["b8", "CAD-KOT-403", "Vanaz Eco-Transit Galleria", "ward-04", "MIXED_USE", 12, 44.0, 2023, 88, 2490, 18.5112, 73.8041, "A+"],
    ["b9", "CAD-CMP-501", "Sassoon Surgical Pavilion", "ward-05", "HEALTHCARE", 12, 46.0, 2019, 0, 3890, 18.5335, 73.8774, "A+"],
    ["b10", "CAD-CMP-503", "Central Station Trade Hub", "ward-05", "COMMERCIAL", 15, 54.0, 2021, 0, 3180, 18.5276, 73.8758, "A+"],
    ["b11", "CAD-BNR-601", "Baner Horizon Tech Tower", "ward-06", "COMMERCIAL", 22, 84.0, 2024, 0, 4600, 18.5625, 73.7812, "A+"],
    ["b12", "CAD-BNR-602", "Pancard Hills Residences", "ward-06", "RESIDENTIAL", 20, 68.0, 2023, 240, 3920, 18.5572, 73.7896, "A+"],
  ] as const;

  const buildings: FallbackStore["buildings"] = rawBuildings.map((b) => {
    const w = wardById.get(b[3])!;
    return {
      id: b[0],
      parcelCode: b[1],
      name: b[2],
      wardId: b[3],
      category: b[4],
      floors: b[5],
      heightMeters: b[6],
      builtYear: b[7],
      housingUnits: b[8],
      footprintAreaSqM: b[9],
      lat: b[10],
      lng: b[11],
      footprintGeoJson: makeFootprint(b[10], b[11]),
      structuralGrade: b[12],
      ward: { name: w.name, code: w.code },
    };
  });

  const basePop: Record<string, { p: number; g: number; ma: number; gr: number; hh: number; c: number[] }> = {
    "ward-01": { p: 142000, g: 0.08, ma: 31.4, gr: 942, hh: 3.7, c: [20.5, 36.2, 29.8, 13.5] },
    "ward-02": { p: 88000, g: 0.11, ma: 32.8, gr: 964, hh: 3.2, c: [17.4, 38.6, 30.1, 13.9] },
    "ward-03": { p: 131000, g: 0.06, ma: 34.2, gr: 971, hh: 3.5, c: [16.8, 33.4, 31.8, 18.0] },
    "ward-04": { p: 215000, g: 0.14, ma: 30.6, gr: 948, hh: 3.8, c: [21.2, 37.5, 28.9, 12.4] },
    "ward-05": { p: 119000, g: 0.07, ma: 33.5, gr: 956, hh: 3.6, c: [18.1, 34.0, 31.2, 16.7] },
    "ward-06": { p: 76000, g: 0.28, ma: 28.9, gr: 928, hh: 3.1, c: [19.6, 46.8, 25.4, 8.2] },
  };

  const demographics: FallbackStore["demographics"] = [];
  for (const w of wards) {
    const bp = basePop[w.id];
    [2010, 2015, 2020, 2025].forEach((yr, idx) => {
      const pop = Math.round(bp.p * Math.pow(1 + bp.g, idx));
      demographics.push({
        id: `demo-${w.id}-${yr}`,
        wardId: w.id,
        year: yr,
        population: pop,
        densityPerSqKm: Number((pop / w.areaSqKm).toFixed(1)),
        medianAge: Number((bp.ma + idx * 0.4).toFixed(1)),
        genderRatio: bp.gr + idx * 3,
        avgHouseholdSize: Number((bp.hh - idx * 0.08).toFixed(2)),
        age0to17Pct: bp.c[0],
        age18to35Pct: bp.c[1],
        age36to59Pct: bp.c[2],
        age60PlusPct: bp.c[3],
        ward: { name: w.name, code: w.code, areaSqKm: w.areaSqKm, transitScore: w.transitScore },
      });
    });
  }

  const hazards: FallbackStore["hazards"] = [
    {
      id: "hz-1",
      title: "Stormwater Logging at JM Road Underpass",
      description: "Standing rainwater near the northern lane exit causing slow traffic movement.",
      type: "WATERLOGGING",
      severity: "HIGH",
      status: "VERIFIED",
      lat: 18.5248,
      lng: 73.8449,
      address: "Jangli Maharaj Road, Near Balgandharva",
      upvotes: 38,
      reporterId: "demo-resident",
      reporterName: "Meera Deshmukh",
      reporterEmail: "resident@citylife.ai",
      resolutionNote: null,
      createdAt: new Date(),
      upvoterIds: ["demo-resident"],
    },
    {
      id: "hz-2",
      title: "Deep Pothole Cluster on Karve Road Flyover Ramp",
      description: "Three consecutive asphalt craters on the westbound ramp right before Nal Stop Metro.",
      type: "POTHOLE",
      severity: "HIGH",
      status: "VERIFIED",
      lat: 18.5109,
      lng: 73.8312,
      address: "Karve Road, Nal Stop Junction",
      upvotes: 29,
      reporterId: "demo-resident",
      reporterName: "Meera Deshmukh",
      reporterEmail: "resident@citylife.ai",
      resolutionNote: null,
      createdAt: new Date(),
      upvoterIds: [],
    },
    {
      id: "hz-3",
      title: "Partial Lane Closure — Utility Trenching",
      description: "Municipal fiber & drainage crew closed the left lane between Station Road and Ruby Hall.",
      type: "ROAD_CLOSURE",
      severity: "CRITICAL",
      status: "VERIFIED",
      lat: 18.5311,
      lng: 73.8752,
      address: "Sassoon Road, Outside Railway Approach",
      upvotes: 52,
      reporterId: "demo-admin",
      reporterName: "Aarav Kulkarni",
      reporterEmail: "admin@citylife.ai",
      resolutionNote: null,
      createdAt: new Date(),
      upvoterIds: [],
    },
    {
      id: "hz-4",
      title: "Non-Functional Streetlights Along Lane 5",
      description: "Six consecutive LED poles offline since last evening; low pedestrian visibility.",
      type: "STREETLIGHT",
      severity: "MEDIUM",
      status: "PENDING",
      lat: 18.5364,
      lng: 73.8955,
      address: "North Main Road & Lane 5, Koregaon Park",
      upvotes: 14,
      reporterId: "demo-tourist",
      reporterName: "Liam Mercer",
      reporterEmail: "tourist@citylife.ai",
      resolutionNote: null,
      createdAt: new Date(),
      upvoterIds: [],
    },
  ];

  const alerts: FallbackStore["alerts"] = [
    {
      id: "al-1",
      title: "Monsoon Drainage & Underpass Advisory",
      message: "Heavy rainfall expected 16:00–21:00. Avoid low-lying JM Road and Station Road underpasses; use Metro corridors.",
      level: "WARNING",
      wardId: "ward-01",
      ward: { name: "Shivajinagar", code: "WARD-01" },
      active: true,
      createdBy: { name: "Aarav Kulkarni" },
      createdAt: new Date(),
    },
    {
      id: "al-2",
      title: "Sassoon Road Utility Diversion Active",
      message: "One-way traffic diversion near Ruby Hall Clinic until 22:00 due to water-main valve replacement.",
      level: "CRITICAL",
      wardId: "ward-05",
      ward: { name: "Camp & MG Road", code: "WARD-05" },
      active: true,
      createdBy: { name: "Aarav Kulkarni" },
      createdAt: new Date(),
    },
    {
      id: "al-3",
      title: "Weekend Heritage Walk Pedestrian Zone",
      message: "Shaniwar Wada perimeter plaza operates as a pedestrian-only cultural zone Sunday 07:00–11:00.",
      level: "INFO",
      wardId: "ward-03",
      ward: { name: "Deccan Gymkhana", code: "WARD-03" },
      active: true,
      createdBy: { name: "Aarav Kulkarni" },
      createdAt: new Date(),
    },
  ];

  const corridors: FallbackStore["corridors"] = [
    {
      id: "cor-1",
      name: "JM Road — Deccan Arterial",
      wardId: "ward-01",
      congestionLevel: "HIGH",
      delayMinutes: 14,
      avgSpeedKmh: 18.5,
      pathGeoJson: JSON.stringify([[18.5322, 73.8492], [18.5269, 73.8454], [18.5202, 73.8421], [18.5162, 73.8435]]),
      ward: { name: "Shivajinagar", code: "WARD-01" },
    },
    {
      id: "cor-2",
      name: "Karve Road — Kothrud Metro Spine",
      wardId: "ward-04",
      congestionLevel: "MODERATE",
      delayMinutes: 8,
      avgSpeedKmh: 26.0,
      pathGeoJson: JSON.stringify([[18.5158, 73.8414], [18.5109, 73.8312], [18.5082, 73.8165], [18.5105, 73.8035]]),
      ward: { name: "Kothrud", code: "WARD-04" },
    },
    {
      id: "cor-3",
      name: "Sassoon Road — Central Station Link",
      wardId: "ward-05",
      congestionLevel: "SEVERE",
      delayMinutes: 19,
      avgSpeedKmh: 13.2,
      pathGeoJson: JSON.stringify([[18.5289, 73.8744], [18.5311, 73.8752], [18.5335, 73.8774], [18.5364, 73.8832]]),
      ward: { name: "Camp & MG Road", code: "WARD-05" },
    },
    {
      id: "cor-4",
      name: "Koregaon Park North Main Blvd",
      wardId: "ward-02",
      congestionLevel: "LOW",
      delayMinutes: 3,
      avgSpeedKmh: 34.8,
      pathGeoJson: JSON.stringify([[18.5366, 73.8878], [18.5364, 73.8939], [18.5367, 73.8975], [18.5458, 73.9032]]),
      ward: { name: "Koregaon Park", code: "WARD-02" },
    },
  ];

  const bookmarks: FallbackStore["bookmarks"] = [
    { id: "bm-1", userId: "demo-resident", placeId: "p5", createdAt: new Date() },
    { id: "bm-2", userId: "demo-tourist", placeId: "p1", createdAt: new Date() },
  ];

  const notifications: FallbackStore["notifications"] = [
    {
      id: "notif-1",
      userId: "demo-resident",
      title: "Hazard Report Verified",
      body: "Your report 'Stormwater Logging at JM Road Underpass' has been verified by Municipal Operations.",
      type: "MODERATION",
      read: false,
      link: "/safety",
      createdAt: new Date(),
    },
  ];

  const auditLogs: FallbackStore["auditLogs"] = [
    {
      id: "aud-1",
      action: "REPORT_VERIFIED",
      targetType: "HazardReport",
      targetId: "hz-1",
      metadataJson: JSON.stringify({ title: "Stormwater Logging at JM Road Underpass" }),
      createdAt: new Date(),
      actor: { name: "Aarav Kulkarni", email: "admin@citylife.ai" },
    },
  ];

  return {
    users,
    wards,
    places,
    buildings,
    demographics,
    hazards,
    alerts,
    corridors,
    bookmarks,
    notifications,
    auditLogs,
  };
}

const globalForFallback = globalThis as unknown as {
  cityFallbackStore?: FallbackStore;
};

export function getFallbackStore(): FallbackStore {
  if (!globalForFallback.cityFallbackStore) {
    globalForFallback.cityFallbackStore = buildInitialStore();
  }
  return globalForFallback.cityFallbackStore;
}
