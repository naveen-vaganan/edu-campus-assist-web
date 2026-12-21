"use client";

import { FormEvent, KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";
import { deleteChatSession, getChatHistory, newMessageId, sendChat } from "@/lib/api";
import { createSessionId, getOrCreateSessionId, saveSessionId } from "@/lib/session";
import type { ChatFilters, ChatMessage } from "@/lib/types";
import Sources from "./Sources";

const EMPTY_FILTERS: ChatFilters = { language: "", programme: "", regulation_year: "", doc_type: "" };

const STARTERS: { text: string; lang: "EN" | "TA" }[] = [
  { text: "What is the minimum attendance required to write the semester exams?", lang: "EN" },
  { text: "How is the CGPA calculated in R2023?", lang: "EN" },
  { text: "What are the rules for revaluation of answer scripts?", lang: "EN" },
  { text: "குறைந்தபட்ச வருகைப்பதிவு எவ்வளவு இருக்க வேண்டும்?", lang: "TA" },
  { text: "தேர்வு கட்டணம் எப்போது செலுத்த வேண்டும்?", lang: "TA" },
];

function FilterSelect<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
      >
        {options.map((o) => (
          <option key={o.value || "all"} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ChatPanel() {
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [filters, setFilters] = useState<ChatFilters>(EMPTY_FILTERS);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [resetting, setResetting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Initialise session from localStorage and load history.
  useEffect(() => {
    const id = getOrCreateSessionId();
    setSessionId(id);
    let cancelled = false;
    (async () => {
      try {
        const history = await getChatHistory(id);
        if (!cancelled) setMessages(history);
      } catch {
        if (!cancelled) setNotice("Could not load previous chat history. You can still ask questions.");
      } finally {
        if (!cancelled) setLoadingHistory(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || !sessionId || sending) return;
      setNotice(null);
      setInput("");
      setMessages((prev) => [...prev, { id: newMessageId(), role: "user", content: q }]);
      setSending(true);
      try {
        const res = await sendChat(sessionId, q, filters);
        setMessages((prev) => [
          ...prev,
          {
            id: newMessageId(),
            role: "assistant",
            content: res.answer,
            citations: res.citations,
            fallback: res.fallback,
          },
        ]);
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: newMessageId(),
            role: "assistant",
            content: err instanceof Error ? err.message : "Something went wrong. Please try again.",
            error: true,
          },
        ]);
      } finally {
        setSending(false);
        textRef.current?.focus();
      }
    },
    [sessionId, sending, filters],
  );

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void ask(input);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void ask(input);
    }
  };

  const newChat = async () => {
    if (!sessionId || resetting) return;
    setResetting(true);
    setNotice(null);
    try {
      await deleteChatSession(sessionId);
    } catch {
      setNotice("Previous session could not be cleared on the server, but a new chat was started.");
    }
    const next = createSessionId();
    saveSessionId(next);
    setSessionId(next);
    setMessages([]);
    setInput("");
    setResetting(false);
    textRef.current?.focus();
  };

  return (
    <section className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-2 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M2.628 1.601C5.028 1.206 7.49 1 10 1s4.973.206 7.372.601a.75.75 0 0 1 .628.74v2.288a2.25 2.25 0 0 1-.659 1.59l-4.682 4.683a2.25 2.25 0 0 0-.659 1.59v3.037c0 .684-.31 1.33-.844 1.757l-1.937 1.55A.75.75 0 0 1 8 18.25v-5.757a2.25 2.25 0 0 0-.659-1.591L2.659 6.22A2.25 2.25 0 0 1 2 4.629V2.34a.75.75 0 0 1 .628-.74Z"
                clipRule="evenodd"
              />
            </svg>
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-indigo-600 px-1.5 text-[11px] font-semibold text-white">
                {activeFilterCount}
              </span>
            )}
          </button>
          {sessionId && (
            <span className="hidden font-mono text-[11px] text-slate-400 sm:inline" title="Session ID">
              session {sessionId.slice(0, 8)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void newChat()}
          disabled={resetting || sending || !sessionId}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
            <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
          </svg>
          {resetting ? "Resetting…" : "New Chat"}
        </button>
      </div>

      {/* Filter bar */}
      {filtersOpen && (
        <div className="border-b border-slate-200 bg-slate-50 px-3 py-3 sm:px-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <FilterSelect
              label="Language"
              value={filters.language}
              onChange={(v) => setFilters((f) => ({ ...f, language: v }))}
              options={[
                { value: "", label: "All" },
                { value: "EN", label: "EN" },
                { value: "TA", label: "TA" },
              ]}
            />
            <FilterSelect
              label="Programme"
              value={filters.programme}
              onChange={(v) => setFilters((f) => ({ ...f, programme: v }))}
              options={[
                { value: "", label: "ALL" },
                { value: "BE-CSE", label: "BE-CSE" },
                { value: "UG", label: "UG" },
                { value: "PG", label: "PG" },
              ]}
            />
            <FilterSelect
              label="Regulation Year"
              value={filters.regulation_year}
              onChange={(v) => setFilters((f) => ({ ...f, regulation_year: v }))}
              options={[
                { value: "", label: "All" },
                { value: "R2023", label: "R2023" },
                { value: "R2019", label: "R2019" },
              ]}
            />
            <FilterSelect
              label="Doc Type"
              value={filters.doc_type}
              onChange={(v) => setFilters((f) => ({ ...f, doc_type: v }))}
              options={[
                { value: "", label: "All" },
                { value: "regulation", label: "Regulation" },
                { value: "syllabus", label: "Syllabus" },
                { value: "circular", label: "Circular" },
                { value: "fee", label: "Fee" },
                { value: "timetable", label: "Timetable" },
                { value: "faq", label: "FAQ" },
              ]}
            />
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => setFilters(EMPTY_FILTERS)}
              className="mt-2 text-xs font-medium text-indigo-700 hover:underline"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {notice && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">{notice}</div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-3 py-4 sm:px-6" aria-live="polite">
        {loadingHistory ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-400">Loading chat…</div>
        ) : messages.length === 0 ? (
          <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-2xl">
              🎓
            </div>
            <h2 className="text-lg font-semibold text-slate-900">Ask about college regulations &amp; documents</h2>
            <p className="mt-1 text-sm text-slate-500">
              Answers are generated only from indexed college documents and include source citations.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {STARTERS.map((s) => (
                <button
                  key={s.text}
                  type="button"
                  onClick={() => void ask(s.text)}
                  lang={s.lang === "TA" ? "ta" : "en"}
                  className="rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 shadow-sm transition hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-800"
                >
                  <span className="mr-1.5 rounded bg-slate-100 px-1 text-[10px] font-semibold text-slate-500">
                    {s.lang}
                  </span>
                  {s.text}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto flex max-w-3xl flex-col gap-4">
            {messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-indigo-600 px-4 py-2.5 text-sm text-white shadow-sm sm:max-w-[75%]">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div key={m.id} className="flex justify-start">
                  <div className="max-w-[92%] sm:max-w-[80%]">
                    <div
                      className={`whitespace-pre-wrap rounded-2xl rounded-bl-md px-4 py-2.5 text-sm shadow-sm ${
                        m.error
                          ? "border border-rose-200 bg-rose-50 text-rose-800"
                          : "border border-slate-200 bg-slate-50 text-slate-800"
                      }`}
                    >
                      {m.content}
                    </div>
                    {m.fallback && !m.error && (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                        Not found in college documents
                      </span>
                    )}
                    {!m.error && m.citations && <Sources citations={m.citations} />}
                  </div>
                </div>
              ),
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-md border border-slate-200 bg-slate-50 px-4 py-3 shadow-sm">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                  <span className="sr-only">CampusAssist is thinking…</span>
                </div>
              </div>
            )}
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form onSubmit={onSubmit} className="border-t border-slate-200 bg-white px-3 py-3 sm:px-4">
        <div className="mx-auto flex max-w-3xl items-end gap-2">
          <textarea
            ref={textRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            rows={1}
            placeholder="Ask a question in English or தமிழ்… (Enter to send, Shift+Enter for new line)"
            className="max-h-40 min-h-[44px] flex-1 resize-y rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 shadow-sm placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <button
            type="submit"
            disabled={!input.trim() || sending || !sessionId}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Send
            <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
              <path d="M3.105 2.288a.75.75 0 0 0-.826.95l1.414 4.926A1.5 1.5 0 0 0 5.135 9.25h6.115a.75.75 0 0 1 0 1.5H5.135a1.5 1.5 0 0 0-1.442 1.086l-1.414 4.926a.75.75 0 0 0 .826.95 28.897 28.897 0 0 0 15.293-7.155.75.75 0 0 0 0-1.114A28.897 28.897 0 0 0 3.105 2.288Z" />
            </svg>
          </button>
        </div>
        <p className="mx-auto mt-1.5 max-w-3xl text-[11px] text-slate-400">
          CampusAssist can make mistakes. Verify fee and exam-eligibility details with the college office.
        </p>
      </form>
    </section>
  );
}
