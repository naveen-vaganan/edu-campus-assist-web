"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { deactivateDocument, listDocuments, uploadDocument } from "@/lib/api";
import type { AdminDocument, DocType, Language, Programme, RegulationYear, UploadMetadata } from "@/lib/types";

const ACCEPTED = ".pdf,.docx,.txt,.md";
const ACCEPTED_EXT = ["pdf", "docx", "txt", "md"];

const EMPTY_META: UploadMetadata = {
  title: "",
  doc_type: "",
  programme: "",
  regulation_year: "",
  language: "",
  supersedes_doc_id: "",
};

const inputCls =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200";

function formatDate(iso?: string): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export default function AdminPanel() {
  const [docs, setDocs] = useState<AdminDocument[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [docsError, setDocsError] = useState<string | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [meta, setMeta] = useState<UploadMetadata>(EMPTY_META);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDocs(await listDocuments());
    } catch (err) {
      setDocsError(err instanceof Error ? err.message : "Could not load documents.");
    } finally {
      setLoadingDocs(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    listDocuments()
      .then((d) => {
        if (!cancelled) setDocs(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setDocsError(err instanceof Error ? err.message : "Could not load documents.");
      })
      .finally(() => {
        if (!cancelled) setLoadingDocs(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const reload = () => {
    setLoadingDocs(true);
    setDocsError(null);
    void refresh();
  };

  const activeDocs = docs.filter((d) => d.is_active);

  const onFileChange = (f: File | null) => {
    setUploadError(null);
    setUploadSuccess(null);
    if (f) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ACCEPTED_EXT.includes(ext)) {
        setUploadError("Unsupported file type. Please upload a PDF, DOCX, TXT or MD file.");
        setFile(null);
        if (fileRef.current) fileRef.current.value = "";
        return;
      }
      if (!meta.title) {
        setMeta((m) => ({ ...m, title: f.name.replace(/\.[^.]+$/, "") }));
      }
    }
    setFile(f);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadSuccess(null);
    if (!file) return setUploadError("Please choose a file to upload.");
    if (!meta.title.trim()) return setUploadError("Please enter a title.");
    if (!meta.doc_type || !meta.programme || !meta.regulation_year || !meta.language) {
      return setUploadError("Please select Doc Type, Programme, Regulation Year and Language.");
    }

    setUploading(true);
    setProgress(0);
    try {
      const result = await uploadDocument(file, { ...meta, title: meta.title.trim() }, setProgress);
      const chunkText =
        result.chunks !== undefined && !Number.isNaN(result.chunks)
          ? ` — ${result.chunks} chunk${result.chunks === 1 ? "" : "s"} indexed`
          : "";
      setUploadSuccess(`“${meta.title.trim()}” uploaded successfully${chunkText}.`);
      setFile(null);
      setMeta(EMPTY_META);
      if (fileRef.current) fileRef.current.value = "";
      reload();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  const onDeactivate = async (doc: AdminDocument) => {
    setDeactivatingId(doc.docId);
    setActionMsg(null);
    try {
      await deactivateDocument(doc.docId);
      setActionMsg(`“${doc.title}” marked inactive.`);
      setConfirmId(null);
      reload();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : "Could not deactivate the document.");
    } finally {
      setDeactivatingId(null);
    }
  };

  return (
    <div className="grid h-full min-h-0 gap-4 overflow-y-auto lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:overflow-hidden">
      {/* Upload form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:overflow-y-auto">
        <h2 className="text-base font-semibold text-slate-900">Upload document</h2>
        <p className="mt-0.5 text-xs text-slate-500">PDF, DOCX, TXT or MD. Text is extracted, chunked and indexed.</p>

        <form onSubmit={onSubmit} className="mt-4 space-y-3">
          <label className="block text-xs font-medium text-slate-600">
            File
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPTED}
              onChange={(e) => onFileChange(e.target.files?.[0] ?? null)}
              disabled={uploading}
              className="mt-1 block w-full cursor-pointer rounded-lg border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-600 file:mr-3 file:cursor-pointer file:border-0 file:bg-indigo-600 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-indigo-500"
            />
          </label>
          {file && (
            <p className="text-xs text-slate-500">
              Selected: <span className="font-medium text-slate-700">{file.name}</span> (
              {(file.size / 1024).toFixed(0)} KB)
            </p>
          )}

          <label className="block text-xs font-medium text-slate-600">
            Title
            <input
              type="text"
              value={meta.title}
              onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))}
              placeholder="e.g. R2023 Academic Regulations"
              disabled={uploading}
              className={`mt-1 ${inputCls}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium text-slate-600">
              Doc Type
              <select
                value={meta.doc_type}
                onChange={(e) => setMeta((m) => ({ ...m, doc_type: e.target.value as DocType | "" }))}
                disabled={uploading}
                className={`mt-1 ${inputCls}`}
              >
                <option value="">Select…</option>
                <option value="regulation">Regulation</option>
                <option value="syllabus">Syllabus</option>
                <option value="circular">Circular</option>
                <option value="fee">Fee</option>
                <option value="timetable">Timetable</option>
                <option value="faq">FAQ</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Programme
              <select
                value={meta.programme}
                onChange={(e) => setMeta((m) => ({ ...m, programme: e.target.value as Programme | "" }))}
                disabled={uploading}
                className={`mt-1 ${inputCls}`}
              >
                <option value="">Select…</option>
                <option value="BE-CSE">BE-CSE</option>
                <option value="UG">UG</option>
                <option value="PG">PG</option>
                <option value="ALL">ALL</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Regulation Year
              <select
                value={meta.regulation_year}
                onChange={(e) =>
                  setMeta((m) => ({ ...m, regulation_year: e.target.value as RegulationYear | "" }))
                }
                disabled={uploading}
                className={`mt-1 ${inputCls}`}
              >
                <option value="">Select…</option>
                <option value="R2023">R2023</option>
                <option value="R2019">R2019</option>
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Language
              <select
                value={meta.language}
                onChange={(e) => setMeta((m) => ({ ...m, language: e.target.value as Language | "" }))}
                disabled={uploading}
                className={`mt-1 ${inputCls}`}
              >
                <option value="">Select…</option>
                <option value="EN">EN</option>
                <option value="TA">TA</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-600">
            Supersedes document <span className="font-normal text-slate-400">(optional)</span>
            <select
              value={meta.supersedes_doc_id ?? ""}
              onChange={(e) => setMeta((m) => ({ ...m, supersedes_doc_id: e.target.value }))}
              disabled={uploading}
              className={`mt-1 ${inputCls}`}
            >
              <option value="">None</option>
              {activeDocs.map((d) => (
                <option key={d.docId} value={d.docId}>
                  {d.title} ({d.doc_type}, {d.regulation_year})
                </option>
              ))}
            </select>
            <span className="mt-1 block text-[11px] font-normal text-slate-400">
              The older document will be marked inactive once this upload is indexed.
            </span>
          </label>

          {uploading && (
            <div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>{progress < 100 ? "Uploading…" : "Processing & indexing…"}</span>
                <span>{progress}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full bg-indigo-600 transition-all ${progress >= 100 ? "animate-pulse" : ""}`}
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {uploadError && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {uploadError}
            </p>
          )}
          {uploadSuccess && (
            <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {uploadSuccess}
            </p>
          )}

          <button
            type="submit"
            disabled={uploading}
            className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Upload & index"}
          </button>
        </form>
      </section>

      {/* Documents table */}
      <section className="flex min-h-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 sm:px-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Indexed documents</h2>
            <p className="text-xs text-slate-500">
              {docs.length} document{docs.length === 1 ? "" : "s"} · {activeDocs.length} active
            </p>
          </div>
          <button
            type="button"
            onClick={reload}
            disabled={loadingDocs}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {loadingDocs ? "Refreshing…" : "Refresh"}
          </button>
        </div>

        {actionMsg && (
          <p className="border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700 sm:px-5">{actionMsg}</p>
        )}

        <div className="min-h-0 flex-1 overflow-auto">
          {docsError ? (
            <p role="alert" className="m-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {docsError}
            </p>
          ) : loadingDocs && docs.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">Loading documents…</p>
          ) : docs.length === 0 ? (
            <p className="p-6 text-center text-sm text-slate-400">No documents indexed yet. Upload one to get started.</p>
          ) : (
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="sticky top-0 bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">Title</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Programme</th>
                  <th className="px-3 py-2.5">Regulation</th>
                  <th className="px-3 py-2.5">Language</th>
                  <th className="px-3 py-2.5 text-right">Chunks</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Created</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {docs.map((d) => (
                  <tr key={d.docId} className={d.is_active ? "" : "bg-slate-50/60 text-slate-500"}>
                    <td className="max-w-[240px] px-4 py-2.5 font-medium text-slate-800">
                      <span className="block truncate" title={d.title}>
                        {d.title}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 capitalize">{d.doc_type}</td>
                    <td className="px-3 py-2.5">{d.programme}</td>
                    <td className="px-3 py-2.5">{d.regulation_year}</td>
                    <td className="px-3 py-2.5">{d.language}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{d.chunks}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
                          d.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-600 ring-slate-200"
                        }`}
                      >
                        {d.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs">{formatDate(d.created_at)}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {!d.is_active ? (
                        <span className="text-xs text-slate-400">—</span>
                      ) : confirmId === d.docId ? (
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-xs text-slate-600">Deactivate?</span>
                          <button
                            type="button"
                            onClick={() => void onDeactivate(d)}
                            disabled={deactivatingId === d.docId}
                            className="rounded-md bg-rose-600 px-2 py-1 text-xs font-medium text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            {deactivatingId === d.docId ? "…" : "Yes"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            disabled={deactivatingId === d.docId}
                            className="rounded-md border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActionMsg(null);
                            setConfirmId(d.docId);
                          }}
                          className="rounded-md border border-rose-200 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                        >
                          Deactivate
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
