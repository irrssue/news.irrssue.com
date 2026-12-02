import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/session";
import { addBookmark, listBookmarks, removeBookmark, MAX_BOOKMARKS } from "@/lib/bookmarks";

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser callers carry no Origin; the session cookie is still required
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function cleanUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2000) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const notSignedIn = () => NextResponse.json({ ok: false, error: "Not authenticated" }, { status: 401 });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return notSignedIn();
  return NextResponse.json({ ok: true, max: MAX_BOOKMARKS, bookmarks: listBookmarks(user.hn_username) });
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "Bad origin" }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return notSignedIn();

  let id: number, title: string, url: string | null;
  try {
    const body = await req.json();
    id = Number(body.id);
    title = typeof body.title === "string" ? body.title.trim().slice(0, 300) : "";
    url = cleanUrl(body.url);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (!Number.isInteger(id) || id <= 0 || !title) {
    return NextResponse.json({ ok: false, error: "Invalid bookmark" }, { status: 400 });
  }
  // Stories without an outside link (Ask HN and the like) point to their Hacker News page.
  const link = url ?? `https://news.ycombinator.com/item?id=${id}`;

  const result = addBookmark(user.hn_username, { id, title, url: link });
  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: `You can save up to ${MAX_BOOKMARKS} links. Remove one first.`, max: MAX_BOOKMARKS, bookmarks: result.bookmarks },
      { status: 409 }
    );
  }
  return NextResponse.json({ ok: true, max: MAX_BOOKMARKS, bookmarks: result.bookmarks });
}

export async function DELETE(req: NextRequest) {
  if (!sameOrigin(req)) return NextResponse.json({ ok: false, error: "Bad origin" }, { status: 403 });
  const user = await getSessionUser();
  if (!user) return notSignedIn();

  let id: number;
  try {
    id = Number((await req.json()).id);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ ok: false, error: "Invalid id" }, { status: 400 });
  }
  return NextResponse.json({ ok: true, max: MAX_BOOKMARKS, bookmarks: removeBookmark(user.hn_username, id) });
}
