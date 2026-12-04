import {
  Building2,
  Compass,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
} from "lucide-react";

const highlights = [
  {
    title: "Interactive 2D & 3D City Map",
    description:
      "Switch between dark, standard, and satellite layers with 3D skyline views and hazard overlays.",
    icon: MapPin,
  },
  {
    title: "Smart Route Navigation",
    description:
      "Multi-modal routing across driving, transit, cycling, and walking with hazard proximity alerts.",
    icon: Compass,
  },
  {
    title: "Housing & Building Cadastre",
    description:
      "Explore documented building footprints, architectural categories, floor counts, and housing units.",
    icon: Building2,
  },
  {
    title: "Population Analytics",
    description:
      "Inspect multi-year census trends, age cohorts, density metrics, and public service accessibility.",
    icon: Users,
  },
  {
    title: "Safety & Alerts Network",
    description:
      "Track municipal emergency broadcasts, road hazards, waterlogging, and community-verified reports.",
    icon: ShieldAlert,
  },
  {
    title: "AI City Assistant",
    description:
      "Get grounded itinerary suggestions, ward comparisons, dining ideas, and active hazard warnings.",
    icon: Sparkles,
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
      <header className="mb-12 max-w-3xl space-y-4">
        <span className="inline-flex items-center rounded-full border border-city-primary/30 bg-city-card px-3 py-1 text-xs font-medium tracking-wide text-city-primary">
          City Life AI
        </span>
        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Explore Smarter. Travel Safer. Understand Your City.
        </h1>
        <p className="text-base leading-relaxed text-slate-300 sm:text-lg">
          Unified urban intelligence platform for residents, explorers,
          municipal planners, and visitors.
        </p>
      </header>

      <section
        aria-label="Core capabilities"
        className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {highlights.map((item) => {
          const Icon = item.icon;
          return (
            <article
              key={item.title}
              className="rounded-xl border border-city-border bg-city-card p-6 transition-colors hover:border-city-primary/40 hover:bg-city-surface"
            >
              <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-city-accent/20 text-city-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mb-2 text-lg font-semibold text-white">
                {item.title}
              </h2>
              <p className="text-sm leading-relaxed text-slate-400">
                {item.description}
              </p>
            </article>
          );
        })}
      </section>
    </main>
  );
}
