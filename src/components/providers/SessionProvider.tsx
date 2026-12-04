"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "RESIDENT" | "TOURIST";
  phone: string | null;
  locality: string | null;
}

interface SessionContextValue {
  user: AuthUser | null;
  loading: boolean;
  unreadCount: number;
  bookmarkPlaceIds: string[];
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
  refreshSession: () => Promise<void>;
  logout: () => Promise<void>;
  toggleBookmark: (placeId: string) => Promise<boolean>;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [bookmarkPlaceIds, setBookmarkPlaceIds] = useState<string[]>([]);
  const [assistantOpen, setAssistantOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
        setUnreadCount(data.unreadCount ?? 0);
        setBookmarkPlaceIds(data.bookmarkPlaceIds ?? []);
      }
    } catch {
      // ignore transient errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setUnreadCount(0);
    setBookmarkPlaceIds([]);
  }, []);

  const toggleBookmark = useCallback(
    async (placeId: string): Promise<boolean> => {
      const res = await fetch("/api/bookmarks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ placeId }),
      });
      if (!res.ok) {
        return false;
      }
      const data = await res.json();
      setBookmarkPlaceIds((prev) =>
        data.bookmarked
          ? Array.from(new Set([...prev, placeId]))
          : prev.filter((id) => id !== placeId)
      );
      return true;
    },
    []
  );

  return (
    <SessionContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        bookmarkPlaceIds,
        assistantOpen,
        setAssistantOpen,
        refreshSession,
        logout,
        toggleBookmark,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession must be used inside SessionProvider");
  }
  return ctx;
}
