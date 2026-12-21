// Shared types for the CampusAssist API contract (NestJS backend).

export type Language = "EN" | "TA";
export type Programme = "BE-CSE" | "UG" | "PG" | "ALL";
export type RegulationYear = "R2023" | "R2019";
export type DocType = "regulation" | "syllabus" | "circular" | "fee" | "timetable" | "faq";

/** Filters chosen in the chat filter bar. Empty string means "no filter". */
export interface ChatFilters {
  language: "" | Language;
  programme: "" | Programme;
  regulation_year: "" | RegulationYear;
  doc_type: "" | DocType;
}

export interface Citation {
  title: string;
  section?: string;
  page?: number | string;
  score?: number;
  doc_id?: string;
}

export interface ChatResponse {
  sessionId?: string;
  answer: string;
  citations: Citation[];
  fallback: boolean;
}

export type Role = "user" | "assistant";

export interface ChatMessage {
  id: string;
  role: Role;
  content: string;
  citations?: Citation[];
  fallback?: boolean;
  error?: boolean;
  timestamp?: string;
}

export interface AdminDocument {
  docId: string;
  title: string;
  doc_type: string;
  programme: string;
  regulation_year: string;
  language: string;
  chunks: number;
  is_active: boolean;
  created_at?: string;
}

export interface UploadResult {
  docId?: string;
  chunks?: number;
  message?: string;
}

export interface UploadMetadata {
  title: string;
  doc_type: DocType | "";
  programme: Programme | "";
  regulation_year: RegulationYear | "";
  language: Language | "";
  supersedes_doc_id?: string;
}
