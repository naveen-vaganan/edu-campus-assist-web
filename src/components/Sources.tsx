"use client";

import { useState } from "react";
import type { Citation } from "@/lib/types";

function scoreLabel(score?: number): string | null {
  if (score === undefined || Number.isNaN(score)) return null;
  // Scores may arrive as 0–1 similarity or already as a percentage.
  const pct = score <= 1 ? score * 100 : score;
  return `${pct.toFixed(0)}%`;
}

function scoreTone(score?: number): string {
  if (score === undefined) return "bg-slate-100 text-slate-600";
  const s = score <= 1 ? score : score / 100;
  if (s >= 0.75) return "bg-emerald-50 text-emerald-700 ring-emerald-200";
  if (s >= 0.55) return "bg-amber-50 text-amber-700 ring-amber-200";
  return "bg-rose-50 text-rose-700 ring-rose-200";
}

export default function Sources({ citations }: { citations: Citation[] }) {
  const [open, setOpen] = useState(false);
  if (!citations.length) return null;

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
      >
        <svg
          className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-90" : ""}`}
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.168 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
            clipRule="evenodd"
          />
        </svg>
        Sources ({citations.length})
      </button>
      {open && (
        <ol className="mt-1.5 space-y-1.5">
          {citations.map((c, i) => {
            const label = scoreLabel(c.score);
            return (
              <li
                key={`${c.doc_id ?? c.title}-${i}`}
                className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800">
                    <span className="mr-1 text-slate-400">[{i + 1}]</span>
                    {c.title}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    {c.section ? <span>Section: {c.section}</span> : <span>Section: —</span>}
                    <span className="mx-1.5">·</span>
                    <span>Page: {c.page ?? "—"}</span>
                  </p>
                </div>
                {label && (
                  <span
                    title="Similarity score"
                    className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[11px] ring-1 ring-inset ${scoreTone(c.score)}`}
                  >
                    {label}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
