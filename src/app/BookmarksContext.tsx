"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { useAuth } from "./AuthContext";

export type Bookmark = { id: number; title: string; url: string; saved_at: string };

const LEGACY_KEY = "hn-bookmarks"; // old, device-only list of story ids
const DEFAULT_MAX = 5;

type Ctx = {
  bookmarks: Bookmark[];
  max: number;
  ready: boolean;
  isSaved: (id: number) => boolean;
  toggle: (story: { id: number; title: string; url?: string }) => Promise<void>;
};

const BookmarksCtx = createContext<Ctx | null>(null);

export function BookmarksProvider({ children }: { children: ReactNode }) {
  const { user, openLogin } = useAuth();
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [max, setMax] = useState(DEFAULT_MAX);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const username = user?.username ?? null;

  const say = useCallback((text: string) => {
    setNotice(text);
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    noticeTimer.current = setTimeout(() => setNotice(""), 4000);
  }, []);

  const apply = useCallback((d: { bookmarks?: Bookmark[]; max?: number }) => {
    if (Array.isArray(d.bookmarks)) setBookmarks(d.bookmarks);
    if (typeof d.max === "number") setMax(d.max);
  }, []);

  // Load the account's list whenever the signed-in account changes.
  useEffect(() => {
    let cancelled = false;
    if (!username) {
      // Reset when the user signs out. Deferred to avoid a synchronous setState in the effect.
      Promise.resolve().then(() => {
        if (cancelled) return;
        setBookmarks([]);
        setReady(true);
      });
      return () => { cancelled = true; };
    }
    (async () => {
      try {
        const r = await fetch("/api/bookmarks", { cache: "no-store" });
        const d = await r.json();
        if (cancelled || !d.ok) return;
        apply(d);
        // One-time: bring over links saved on this device before accounts were synced.
        let legacy: number[] = [];
        try {
          const raw = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? "[]");
          if (Array.isArray(raw)) legacy = raw.map(Number).filter((n) => Number.isInteger(n) && n > 0);
        } catch {}
        if (legacy.length) {
          let latest: { bookmarks?: Bookmark[]; max?: number } = d;
          const have = new Set((d.bookmarks as Bookmark[]).map((b) => b.id));
          let room = (d.max as number) - have.size;
          for (const id of legacy) {
            if (room <= 0 || have.has(id)) continue;
            try {
              const item = await (await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`)).json();
              if (!item?.title) continue;
              const res = await fetch("/api/bookmarks", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id, title: item.title, url: item.url }),
              });
              const body = await res.json();
              if (body.ok) { latest = body; have.add(id); room--; }
            } catch {}
          }
          try { localStorage.removeItem(LEGACY_KEY); } catch {}
          if (!cancelled) apply(latest);
        }
      } catch {
        /* offline: keep what we have */
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => { cancelled = true; };
  }, [username, apply]);

  const isSaved = useCallback((id: number) => bookmarks.some((b) => b.id === id), [bookmarks]);

  const toggle = useCallback(async (story: { id: number; title: string; url?: string }) => {
    if (!username) { openLogin(); return; }
    const saved = bookmarks.some((b) => b.id === story.id);
    if (!saved && bookmarks.length >= max) {
      say(`You can save up to ${max} links. Remove one first.`);
      return;
    }
    const before = bookmarks;
    // Optimistic update, rolled back if the server says no.
    setBookmarks(saved
      ? before.filter((b) => b.id !== story.id)
      : [...before, { id: story.id, title: story.title, url: story.url ?? `https://news.ycombinator.com/item?id=${story.id}`, saved_at: new Date().toISOString() }]);
    try {
      const res = await fetch("/api/bookmarks", {
        method: saved ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(saved ? { id: story.id } : { id: story.id, title: story.title, url: story.url }),
      });
      const d = await res.json().catch(() => ({}));
      if (res.ok && d.ok) { apply(d); return; }
      setBookmarks(Array.isArray(d.bookmarks) ? d.bookmarks : before);
      if (res.status === 401) openLogin();
      else say(d.error || "Could not save. Try again.");
    } catch {
      setBookmarks(before);
      say("Could not reach the server. Try again.");
    }
  }, [username, bookmarks, max, openLogin, apply, say]);

  return (
    <BookmarksCtx.Provider value={{ bookmarks, max, ready, isSaved, toggle }}>
      {children}
      {notice && (
        <div
          role="status"
          style={{
            position: "fixed", left: "50%", bottom: 24, transform: "translateX(-50%)", zIndex: 60,
            background: "var(--bg-2, #151515)", color: "var(--ink, #eee)", border: "1px solid var(--ink-4, #444)",
            borderRadius: 8, padding: "10px 16px", fontFamily: "var(--font-mono)", fontSize: 12, maxWidth: "90vw",
          }}
        >
          {notice}
        </div>
      )}
    </BookmarksCtx.Provider>
  );
}

export function useBookmarks() {
  const v = useContext(BookmarksCtx);
  if (!v) throw new Error("useBookmarks outside BookmarksProvider");
  return v;
}
