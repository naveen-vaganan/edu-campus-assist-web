"use client";

import { useState } from "react";
import ChatPanel from "./ChatPanel";
import AdminPanel from "./AdminPanel";

type Tab = "chat" | "admin";

const TABS: { id: Tab; label: string }[] = [
  { id: "chat", label: "Chat" },
  { id: "admin", label: "Admin" },
];

export default function AppShell() {
  const [tab, setTab] = useState<Tab>("chat");

  return (
    <div className="flex h-dvh flex-col bg-slate-100">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-lg font-bold text-white shadow-sm">
              CA
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-900 sm:text-xl">CampusAssist</h1>
              <p className="text-xs text-slate-500 sm:text-sm">
                AI Academic Helpdesk — Al-Ameen Engineering College
              </p>
            </div>
          </div>

          <nav
            role="tablist"
            aria-label="CampusAssist sections"
            className="inline-flex rounded-xl bg-slate-100 p-1 ring-1 ring-inset ring-slate-200"
          >
            {TABS.map((t) => {
              const selected = tab === t.id;
              return (
                <button
                  key={t.id}
                  role="tab"
                  type="button"
                  id={`tab-${t.id}`}
                  aria-selected={selected}
                  aria-controls={`panel-${t.id}`}
                  onClick={() => setTab(t.id)}
                  className={`min-w-[84px] rounded-lg px-4 py-1.5 text-sm font-semibold transition ${
                    selected ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-7xl flex-1 min-h-0 flex-col px-3 py-3 sm:px-6 sm:py-4">
        {/* Keep chat mounted so in-flight state survives tab switches */}
        <div
          role="tabpanel"
          id="panel-chat"
          aria-labelledby="tab-chat"
          hidden={tab !== "chat"}
          className="h-full min-h-0"
        >
          <ChatPanel />
        </div>
        <div
          role="tabpanel"
          id="panel-admin"
          aria-labelledby="tab-admin"
          hidden={tab !== "admin"}
          className="h-full min-h-0"
        >
          {tab === "admin" && <AdminPanel />}
        </div>
      </main>
    </div>
  );
}
