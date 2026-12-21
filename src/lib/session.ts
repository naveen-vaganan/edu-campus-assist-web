const KEY = "campusassist.sessionId";

export function createSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `s-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Returns the stored session id, creating and saving one if none exists. */
export function getOrCreateSessionId(): string {
  try {
    const existing = window.localStorage.getItem(KEY);
    if (existing) return existing;
    const id = createSessionId();
    window.localStorage.setItem(KEY, id);
    return id;
  } catch {
    return createSessionId();
  }
}

export function saveSessionId(id: string): void {
  try {
    window.localStorage.setItem(KEY, id);
  } catch {
    /* storage unavailable */
  }
}
