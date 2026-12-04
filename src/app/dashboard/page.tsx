"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Heart,
  Navigation,
  ShieldAlert,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useSession } from "@/components/providers/SessionProvider";

interface SavedBookmark {
  id: string;
  placeId: string;
  place: {
    id: string;
    name: string;
    category: string;
    rating: number;
    address: string;
    ward: { name: string };
  };
}

interface MyReport {
  id: string;
  title: string;
  type: string;
  severity: string;
  status: string;
  address: string;
  upvotes: number;
  resolutionNote: string | null;
}

interface NotificationItem {
  id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  createdAt: string;
}

export default function DashboardPage() {
  const { user, refreshSession, toggleBookmark } = useSession();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [locality, setLocality] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [reports, setReports] = useState<MyReport[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const loadDashboard = useCallback(async () => {
    const [bmRes, repRes, notifRes] = await Promise.all([
      fetch("/api/bookmarks", { cache: "no-store" }),
      fetch("/api/hazards?mine=true", { cache: "no-store" }),
      fetch("/api/notifications", { cache: "no-store" }),
    ]);

    if (bmRes.ok) setBookmarks((await bmRes.json()).bookmarks || []);
    if (repRes.ok) setReports((await repRes.json()).reports || []);
    if (notifRes.ok) setNotifications((await notifRes.json()).notifications || []);
  }, []);

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
      setLocality(user.locality || "");
      loadDashboard();
    }
  }, [user, loadDashboard]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        locality,
        ...(newPassword ? { currentPassword, newPassword } : {}),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setProfileErr(data.error || "Update failed");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setProfileMsg("Profile updated successfully.");
    await refreshSession();
  }

  async function handleMarkAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    await Promise.all([loadDashboard(), refreshSession()]);
  }

  async function handleRemoveBookmark(placeId: string) {
    await toggleBookmark(placeId);
    await loadDashboard();
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-400">
        Loading your dashboard...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white">
            Resident & Visitor Dashboard
          </h1>
          <p className="text-sm text-slate-400">
            Signed in as {user.name} ({user.role}) • {user.email}
          </p>
        </div>
        {user.role === "ADMIN" && (
          <Link
            href="/admin"
            className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            Open Admin Console →
          </Link>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Profile Form */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-4 lg:col-span-5">
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <UserCheck className="h-4 w-4 text-city-primary" />
            Profile & Security
          </h2>

          {profileMsg && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-xs text-emerald-300">
              {profileMsg}
            </div>
          )}
          {profileErr && (
            <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-2.5 text-xs text-red-300">
              {profileErr}
            </div>
          )}

          <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block text-slate-400">Full Name</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-slate-400">Phone</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">Locality</label>
                <input
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
                />
              </div>
            </div>

            <div className="border-t border-city-border pt-3 space-y-2">
              <div className="font-semibold text-slate-300">
                Change Password (Optional)
              </div>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password"
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (6+ characters)"
                className="w-full rounded-lg border border-city-border bg-city-bg px-3 py-2 text-sm text-white"
              />
            </div>

            <button
              type="submit"
              className="w-full rounded-lg bg-city-primary py-2 text-xs font-bold text-slate-950 hover:bg-cyan-300"
            >
              Save Profile Changes
            </button>
          </form>
        </section>

        {/* Notifications */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Bell className="h-4 w-4 text-city-primary" />
              In-App Notification Center
            </h2>
            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-city-primary hover:underline"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              Mark all read
            </button>
          </div>

          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-400">No notifications yet.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-lg border p-3 text-xs ${
                    n.read
                      ? "border-city-border bg-city-bg text-slate-400"
                      : "border-city-primary/40 bg-city-surface text-slate-200"
                  }`}
                >
                  <div className="flex items-center justify-between font-semibold">
                    <span className="text-white">{n.title}</span>
                    {!n.read && (
                      <span className="rounded bg-city-primary/20 px-1.5 py-0.5 text-[10px] text-city-primary">
                        NEW
                      </span>
                    )}
                  </div>
                  <p className="mt-1">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Saved Favorites */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Heart className="h-4 w-4 text-rose-400" />
              Saved Favorites ({bookmarks.length})
            </h2>
            <Link
              href="/directory"
              className="text-xs text-city-primary hover:underline"
            >
              Browse Directory →
            </Link>
          </div>
          {bookmarks.length === 0 ? (
            <p className="text-xs text-slate-400">
              No saved places yet. Heart any place in the Directory.
            </p>
          ) : (
            <div className="space-y-2.5">
              {bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-city-border bg-city-bg p-3 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">
                      {bm.place.name}
                    </div>
                    <div className="text-slate-400">
                      {bm.place.category} • {bm.place.ward.name} • ★{" "}
                      {bm.place.rating}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/map?destId=${bm.place.id}`}
                      className="rounded border border-city-border p-1.5 text-city-primary hover:bg-city-surface"
                      title="Navigate on map"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleRemoveBookmark(bm.place.id)}
                      className="rounded border border-city-border p-1.5 text-slate-400 hover:text-red-400"
                      title="Remove bookmark"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Submitted Civic Reports */}
        <section className="rounded-xl border border-city-border bg-city-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              My Submitted Civic Reports ({reports.length})
            </h2>
            <Link
              href="/safety"
              className="text-xs text-city-primary hover:underline"
            >
              Submit Report →
            </Link>
          </div>
          {reports.length === 0 ? (
            <p className="text-xs text-slate-400">
              You have not submitted any hazard reports yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {reports.map((r) => (
                <div
                  key={r.id}
                  className="rounded-lg border border-city-border bg-city-bg p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">{r.title}</span>
                    <span className="rounded bg-city-surface px-2 py-0.5 text-[10px] font-bold text-city-primary">
                      {r.status}
                    </span>
                  </div>
                  <div className="text-slate-400">
                    {r.type} • {r.severity} • {r.address} • {r.upvotes} upvotes
                  </div>
                  {r.resolutionNote && (
                    <div className="text-emerald-300">
                      Note: {r.resolutionNote}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
