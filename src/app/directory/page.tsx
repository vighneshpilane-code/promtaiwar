"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  GitCompare,
  Heart,
  MapPin,
  Navigation,
  Search,
  Star,
  X,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";
import { cn, formatPriceTier, PLACE_CATEGORIES } from "@/lib/utils";

interface DirectoryPlace {
  id: string;
  name: string;
  category: string;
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
}

interface WardRef {
  id: string;
  name: string;
  code: string;
}

export default function DirectoryPage() {
  const router = useRouter();
  const { user, bookmarkPlaceIds, toggleBookmark } = useSession();

  const [places, setPlaces] = useState<DirectoryPlace[]>([]);
  const [wards, setWards] = useState<WardRef[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [wardId, setWardId] = useState("ALL");
  const [minRating, setMinRating] = useState("0");
  const [maxPriceTier, setMaxPriceTier] = useState("4");

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (category !== "ALL") params.set("category", category);
    if (wardId !== "ALL") params.set("wardId", wardId);
    if (Number(minRating) > 0) params.set("minRating", minRating);
    if (Number(maxPriceTier) < 4) params.set("maxPriceTier", maxPriceTier);

    setLoading(true);
    fetch(`/api/places?${params.toString()}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((d) => {
        setPlaces(d.places || []);
        if (d.wards) setWards(d.wards);
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [search, category, wardId, minRating, maxPriceTier]);

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((item) => item !== id);
      if (prev.length >= 3) return [...prev.slice(1), id];
      return [...prev, id];
    });
  }

  async function handleBookmark(placeId: string) {
    if (!user) {
      router.push("/login?redirect=/directory");
      return;
    }
    await toggleBookmark(placeId);
  }

  const comparedPlaces = places.filter((p) => compareIds.includes(p.id));

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">
            City Exploration & Tourism Directory
          </h1>
          <p className="text-sm text-slate-400">
            Search landmarks, dining, hospitality, hospitals, and transit nodes
            across all municipal wards.
          </p>
        </div>

        {compareIds.length > 0 && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-city-primary px-4 py-2 text-xs font-bold text-slate-950 shadow-lg"
          >
            <GitCompare className="h-4 w-4" />
            Compare Selected ({compareIds.length}/3)
          </button>
        )}
      </div>

      {/* Filters */}
      <section className="mb-6 space-y-3 rounded-xl border border-city-border bg-city-card p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search places, tags, or street address..."
              className="w-full rounded-lg border border-city-border bg-city-bg py-2 pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-city-primary focus:outline-none"
            />
          </div>

          <select
            value={wardId}
            onChange={(e) => setWardId(e.target.value)}
            className="rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-slate-200 md:col-span-3"
          >
            <option value="ALL">All Wards</option>
            {wards.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-slate-200 md:col-span-2"
          >
            <option value="0">Any Rating</option>
            <option value="4.3">★ 4.3+</option>
            <option value="4.5">★ 4.5+</option>
            <option value="4.7">★ 4.7+</option>
          </select>

          <select
            value={maxPriceTier}
            onChange={(e) => setMaxPriceTier(e.target.value)}
            className="rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-slate-200 md:col-span-2"
          >
            <option value="4">Any Price</option>
            <option value="0">Free Only</option>
            <option value="1">$ Budget & Free</option>
            <option value="2">$$ Moderate & Under</option>
            <option value="3">$$$ Upscale & Under</option>
          </select>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {["ALL", ...PLACE_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                category === cat
                  ? "bg-city-primary text-slate-950"
                  : "border border-city-border bg-city-bg text-slate-300 hover:text-white"
              )}
            >
              {cat}
            </button>
          ))}
        </div>
      </section>

      {/* Grid */}
      {loading ? (
        <div className="py-12 text-center text-sm text-slate-400">
          Loading directory results...
        </div>
      ) : places.length === 0 ? (
        <div className="rounded-xl border border-city-border bg-city-card py-12 text-center text-sm text-slate-400">
          No places matched your current filters.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {places.map((p) => {
            const bookmarked = bookmarkPlaceIds.includes(p.id);
            const compared = compareIds.includes(p.id);
            return (
              <article
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-city-border bg-city-card p-5 transition hover:border-city-primary/40"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="inline-block rounded bg-city-surface px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-city-primary">
                        {p.category}
                      </span>
                      <h2 className="mt-1.5 text-lg font-semibold text-white">
                        {p.name}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleBookmark(p.id)}
                      aria-label={bookmarked ? "Remove bookmark" : "Bookmark place"}
                      className={cn(
                        "rounded-lg border p-2 transition",
                        bookmarked
                          ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                          : "border-city-border bg-city-bg text-slate-400 hover:text-white"
                      )}
                    >
                      <Heart
                        className="h-4 w-4"
                        fill={bookmarked ? "currentColor" : "none"}
                      />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed text-slate-300">
                    {p.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                      <Star className="h-3.5 w-3.5 fill-current" />
                      {p.rating} ({p.reviewCount.toLocaleString()})
                    </span>
                    <span className="font-semibold text-emerald-400">
                      {formatPriceTier(p.priceTier)}
                    </span>
                    <span>{p.ward.name}</span>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-400">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-slate-500" />
                      <span>{p.address}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-slate-500" />
                      <span>{p.openHours}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-city-border pt-3">
                  <button
                    type="button"
                    onClick={() => toggleCompare(p.id)}
                    className={cn(
                      "flex-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                      compared
                        ? "border-city-primary bg-city-primary/15 text-city-primary"
                        : "border-city-border bg-city-bg text-slate-300 hover:text-white"
                    )}
                  >
                    {compared ? "In Compare" : "+ Compare"}
                  </button>
                  <Link
                    href={`/map?destId=${p.id}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-city-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Navigate
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* 3-Way Comparison Drawer */}
      {drawerOpen && comparedPlaces.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-city-primary/40 bg-city-bg/95 p-5 shadow-2xl backdrop-blur-md">
          <div className="mx-auto max-w-7xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-city-primary">
                Side-by-Side Place Comparison ({comparedPlaces.length}/3)
              </h2>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setCompareIds([]);
                    setDrawerOpen(false);
                  }}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="rounded p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {comparedPlaces.map((cp) => (
                <div
                  key={cp.id}
                  className="rounded-xl border border-city-border bg-city-card p-4 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">{cp.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleCompare(cp.id)}
                      className="text-slate-400 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="text-city-primary">
                    {cp.category} • {cp.ward.name}
                  </div>
                  <div>
                    Rating: ★ {cp.rating} ({cp.reviewCount.toLocaleString()}{" "}
                    reviews)
                  </div>
                  <div>Price Tier: {formatPriceTier(cp.priceTier)}</div>
                  <div>Hours: {cp.openHours}</div>
                  <div className="text-slate-400">Tags: {cp.tags}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
