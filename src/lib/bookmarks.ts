/**
 * Per-account bookmarks, kept in a small JSON file on the home server
 * (next to sessions.json). Runs server-side only.
 *
 * Each account (the Hacker News username) can keep at most MAX_BOOKMARKS links.
 * A bookmark is only a link: the story id, its title and its URL.
 */
import { readFileSync, writeFileSync, renameSync, mkdirSync, existsSync } from "fs";
import { join } from "path";

export const MAX_BOOKMARKS = 5;

const DATA_DIR = process.env.DATA_DIR ?? join(process.cwd(), ".data");
const FILE = join(DATA_DIR, "bookmarks.json");

export interface Bookmark {
  id: number;
  title: string;
  url: string;
  saved_at: string;
}

type Store = Record<string, Bookmark[]>;

const key = (username: string) => username.trim().toLowerCase();

function load(): Store {
  if (!existsSync(FILE)) return {};
  try {
    const data = JSON.parse(readFileSync(FILE, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? (data as Store) : {};
  } catch {
    return {};
  }
}

function save(store: Store): void {
  if (!existsSync(DATA_DIR)) mkdirSync(DATA_DIR, { recursive: true });
  // Write a temp file, then rename it, so a crash never leaves a half-written file.
  const tmp = `${FILE}.tmp`;
  writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  renameSync(tmp, FILE);
}

export function listBookmarks(username: string): Bookmark[] {
  return load()[key(username)] ?? [];
}

export type AddResult =
  | { ok: true; bookmarks: Bookmark[] }
  | { ok: false; reason: "full"; bookmarks: Bookmark[] };

/** Adds a bookmark. Saving the same story twice is a no-op. */
export function addBookmark(username: string, entry: Omit<Bookmark, "saved_at">): AddResult {
  const store = load();
  const k = key(username);
  const list = store[k] ?? [];
  if (list.some((b) => b.id === entry.id)) return { ok: true, bookmarks: list };
  if (list.length >= MAX_BOOKMARKS) return { ok: false, reason: "full", bookmarks: list };
  const next = [...list, { ...entry, saved_at: new Date().toISOString() }];
  store[k] = next;
  save(store);
  return { ok: true, bookmarks: next };
}

export function removeBookmark(username: string, id: number): Bookmark[] {
  const store = load();
  const k = key(username);
  const list = store[k] ?? [];
  if (!list.some((b) => b.id === id)) return list;
  const next = list.filter((b) => b.id !== id);
  if (next.length) store[k] = next;
  else delete store[k];
  save(store);
  return next;
}
