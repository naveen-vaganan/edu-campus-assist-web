import type {
  AdminDocument,
  ChatFilters,
  ChatMessage,
  ChatResponse,
  Citation,
  UploadMetadata,
  UploadResult,
} from "./types";

type Json = Record<string, unknown>;

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Returns the first defined value among the given keys. */
function pick(obj: Json, ...keys: string[]): unknown {
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

function str(v: unknown): string | undefined {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  return undefined;
}

async function readError(res: Response): Promise<string> {
  let detail = "";
  try {
    const text = await res.text();
    try {
      const data = JSON.parse(text) as unknown;
      if (isObj(data)) {
        const m = pick(data, "message", "error", "detail");
        detail = Array.isArray(m) ? m.join(", ") : (str(m) ?? "");
      } else {
        detail = text;
      }
    } catch {
      detail = text;
    }
  } catch {
    /* ignore */
  }
  detail = detail.trim().slice(0, 300);
  return `Request failed (${res.status}${res.statusText ? " " + res.statusText : ""})${detail ? ": " + detail : ""}`;
}

async function getJson(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

// ---------- Normalizers (tolerant to camelCase / snake_case and wrapped payloads) ----------

export function normalizeCitations(raw: unknown): Citation[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isObj).map((c) => {
    const page = pick(c, "page", "page_number", "pageNumber");
    const score = pick(c, "score", "similarity", "similarity_score");
    return {
      title: str(pick(c, "title", "doc_title", "docTitle", "document")) ?? "Untitled document",
      section: str(pick(c, "section", "heading", "section_heading")),
      page: typeof page === "number" || typeof page === "string" ? page : undefined,
      score: typeof score === "number" ? score : typeof score === "string" ? Number(score) : undefined,
      doc_id: str(pick(c, "doc_id", "docId")),
    };
  });
}

function normalizeChatResponse(raw: unknown): ChatResponse {
  if (typeof raw === "string") return { answer: raw, citations: [], fallback: false };
  const root = isObj(raw) ? raw : {};
  const data = isObj(root.data) ? root.data : root;
  const answer =
    str(pick(data, "answer", "response", "content", "message", "text")) ??
    "Sorry, I received an empty response.";
  const fallbackRaw = pick(data, "fallback", "is_fallback", "isFallback", "weak_retrieval");
  return {
    sessionId: str(pick(data, "sessionId", "session_id")),
    answer,
    citations: normalizeCitations(pick(data, "citations", "sources", "references")),
    fallback: fallbackRaw === true || fallbackRaw === "true",
  };
}

let msgCounter = 0;
const newId = () => `m-${Date.now()}-${msgCounter++}`;

function normalizeHistory(raw: unknown): ChatMessage[] {
  let list: unknown = raw;
  if (isObj(raw)) {
    list = pick(raw, "turns", "messages", "history", "data");
    if (isObj(list)) list = pick(list, "turns", "messages", "history");
  }
  if (!Array.isArray(list)) return [];
  const out: ChatMessage[] = [];
  for (const t of list) {
    if (!isObj(t)) continue;
    const roleRaw = str(pick(t, "role", "sender"))?.toLowerCase();
    const role = roleRaw === "user" || roleRaw === "human" ? "user" : "assistant";
    const content = str(pick(t, "content", "text", "message", "answer", "question"));
    if (content === undefined) continue;
    const fb = pick(t, "fallback", "is_fallback");
    out.push({
      id: newId(),
      role,
      content,
      citations: role === "assistant" ? normalizeCitations(pick(t, "citations", "sources")) : undefined,
      fallback: fb === true || fb === "true",
      timestamp: str(pick(t, "timestamp", "created_at", "createdAt")),
    });
  }
  return out;
}

function normalizeDocument(d: Json): AdminDocument {
  const active = pick(d, "is_active", "isActive", "active");
  const status = str(pick(d, "status"))?.toLowerCase();
  const chunks = pick(d, "chunks", "chunk_count", "chunkCount", "chunks_count", "total_chunks");
  return {
    docId: str(pick(d, "doc_id", "docId", "id", "_id")) ?? "",
    title: str(pick(d, "title", "name", "filename", "file_name")) ?? "Untitled",
    doc_type: str(pick(d, "doc_type", "docType", "type")) ?? "—",
    programme: str(pick(d, "programme", "program")) ?? "—",
    regulation_year: str(pick(d, "regulation_year", "regulationYear", "regulation")) ?? "—",
    language: str(pick(d, "language", "lang")) ?? "—",
    chunks: typeof chunks === "number" ? chunks : Number(chunks ?? 0) || 0,
    is_active:
      active !== undefined ? active === true || active === "true" : status ? status === "active" : true,
    created_at: str(pick(d, "created_at", "createdAt", "uploaded_at", "uploadedAt")),
  };
}

function normalizeDocuments(raw: unknown): AdminDocument[] {
  let list: unknown = raw;
  if (isObj(raw)) {
    list = pick(raw, "documents", "docs", "items", "data", "results");
    if (isObj(list)) list = pick(list, "documents", "docs", "items");
  }
  if (!Array.isArray(list)) return [];
  return list.filter(isObj).map(normalizeDocument);
}

function normalizeUploadResult(raw: unknown): UploadResult {
  if (!isObj(raw)) return {};
  const data = isObj(raw.data) ? raw.data : raw;
  const chunks = pick(data, "chunks", "chunk_count", "chunkCount", "chunks_created", "total_chunks");
  return {
    docId: str(pick(data, "doc_id", "docId", "id", "_id")),
    chunks: typeof chunks === "number" ? chunks : chunks !== undefined ? Number(chunks) : undefined,
    message: str(pick(data, "message")),
  };
}

// ---------- Chat API ----------

export async function sendChat(
  sessionId: string,
  question: string,
  filters: ChatFilters,
): Promise<ChatResponse> {
  const cleanFilters: Record<string, string> = {};
  for (const [k, v] of Object.entries(filters)) if (v) cleanFilters[k] = v;

  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId, question, filters: cleanFilters }),
  });
  if (!res.ok) throw new Error(await readError(res));
  return normalizeChatResponse(await getJson(res));
}

export async function getChatHistory(sessionId: string): Promise<ChatMessage[]> {
  const res = await fetch(`/api/chat/${encodeURIComponent(sessionId)}`, { cache: "no-store" });
  if (res.status === 404) return [];
  if (!res.ok) throw new Error(await readError(res));
  return normalizeHistory(await getJson(res));
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  const res = await fetch(`/api/chat/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(await readError(res));
}

// ---------- Admin API ----------

export async function listDocuments(): Promise<AdminDocument[]> {
  const res = await fetch("/api/admin/documents", { cache: "no-store" });
  if (!res.ok) throw new Error(await readError(res));
  return normalizeDocuments(await getJson(res));
}

export async function deactivateDocument(docId: string): Promise<void> {
  const res = await fetch(`/api/admin/documents/${encodeURIComponent(docId)}/deactivate`, {
    method: "PATCH",
  });
  if (!res.ok) throw new Error(await readError(res));
}

/** Uploads a document with progress reporting (XHR is used because fetch has no upload progress). */
export function uploadDocument(
  file: File,
  meta: UploadMetadata,
  onProgress?: (percent: number) => void,
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    form.append("file", file);
    form.append("title", meta.title);
    if (meta.doc_type) form.append("doc_type", meta.doc_type);
    if (meta.programme) form.append("programme", meta.programme);
    if (meta.regulation_year) form.append("regulation_year", meta.regulation_year);
    if (meta.language) form.append("language", meta.language);
    if (meta.supersedes_doc_id) form.append("supersedes_doc_id", meta.supersedes_doc_id);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/admin/documents");
    xhr.responseType = "text";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      let parsed: unknown = xhr.responseText;
      try {
        parsed = xhr.responseText ? JSON.parse(xhr.responseText) : null;
      } catch {
        /* keep text */
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve(normalizeUploadResult(parsed));
      } else {
        let detail = "";
        if (isObj(parsed)) {
          const m = pick(parsed, "message", "error", "detail");
          detail = Array.isArray(m) ? m.join(", ") : (str(m) ?? "");
        } else if (typeof parsed === "string") {
          detail = parsed;
        }
        reject(new Error(`Upload failed (${xhr.status})${detail ? ": " + detail.slice(0, 300) : ""}`));
      }
    };
    xhr.onerror = () => reject(new Error("Upload failed: network error."));
    xhr.onabort = () => reject(new Error("Upload cancelled."));
    xhr.send(form);
  });
}

export { newId as newMessageId };
