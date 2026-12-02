"use client";

import Link from "next/link";
import NavBar from "../NavBar";
import BookmarkButton from "../BookmarkButton";
import { useAuth } from "../AuthContext";
import { useBookmarks } from "../BookmarksContext";
import { getDomain, sanitizeUrl } from "../hn";

function savedOn(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export default function SavedPage() {
  const { user, openLogin } = useAuth();
  const { bookmarks, max, ready } = useBookmarks();

  return (
    <>
      <NavBar />
      <main className="page-main">
        <div className="context">
          <span className="range-name"><b>Saved</b></span>
          <span className="count">{" "}{user && ready ? `${bookmarks.length} of ${max} links` : "—"}</span>
        </div>

        {!user && (
          <div className="empty-thread">
            <button
              type="button"
              onClick={openLogin}
              style={{ background: "none", border: "none", padding: 0, color: "inherit", font: "inherit", textDecoration: "underline", cursor: "pointer" }}
            >
              sign in
            </button>{" "}
            to save links and see them on every device
          </div>
        )}

        {user && !ready && (
          <div style={{ fontFamily: "var(--font-mono)", fontSize: 12, color: "var(--ink-4)", padding: "40px 0", textAlign: "center" }}>
            loading...
          </div>
        )}

        {user && ready && bookmarks.length === 0 && (
          <div className="empty-thread">no saved links yet — bookmark something first (up to {max})</div>
        )}

        {user && ready && bookmarks.length > 0 && (
          <div className="listA">
            {bookmarks.map((b) => {
              const href = sanitizeUrl(b.url) ?? `https://news.ycombinator.com/item?id=${b.id}`;
              const domain = getDomain(b.url);
              return (
                <div className="row" key={b.id}>
                  <span aria-hidden="true" />
                  <BookmarkButton id={b.id} title={b.title} url={b.url} className="save-btn" />
                  <div>
                    <p className="ttl">
                      <a href={href} target="_blank" rel="noopener noreferrer">{b.title}</a>
                      {domain && <span className="dom">{domain}</span>}
                    </p>
                    <div className="meta">
                      <span>saved {savedOn(b.saved_at)}</span>
                    </div>
                  </div>
                  <Link href={`/story/${b.id}`} className="cmts" aria-label="comments">
                    <b>↗</b>
                    comments
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </>
  );
}
