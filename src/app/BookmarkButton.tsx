"use client";

import { useBookmarks } from "./BookmarksContext";

export default function BookmarkButton({
  id,
  title,
  url,
  className,
}: {
  id: number;
  title: string;
  url?: string;
  className?: string;
}) {
  const { isSaved, toggle: toggleBookmark } = useBookmarks();
  const saved = isSaved(id);

  function toggle(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    void toggleBookmark({ id, title, url });
  }

  return (
    <button
      onClick={toggle}
      aria-label={saved ? "Remove bookmark" : "Bookmark"}
      data-saved={saved ? "true" : "false"}
      className={className}
      style={className ? undefined : {
        background: "none",
        border: "none",
        padding: 0,
        cursor: "pointer",
        color: saved ? "var(--ink-2)" : "var(--ink-4)",
        display: "flex",
        alignItems: "center",
        transition: "color 0.15s",
        lineHeight: 1,
      }}
    >
      <svg
        width="13"
        height="16"
        viewBox="0 0 13 16"
        fill={saved ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1 1h11v13.5L6.5 11 1 14.5V1z" />
      </svg>
    </button>
  );
}
