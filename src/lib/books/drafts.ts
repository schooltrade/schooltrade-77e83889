import type { BookChapter } from "./format";

export interface StudioDraft {
  id: string; bookId?: string; title: string; author: string; description: string; genre: string; language: string; age: string;
  font: string; cover: string; coverUrl?: string; isPublic: boolean; chapters: BookChapter[]; savedAt: number;
}
const rid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
export const newDraft = (author: string): StudioDraft => ({ id: rid(), title: "", author, description: "", genre: "adventure", language: "he", age: "9-12", font: "'Heebo'", cover: "midnight", isPublic: true, chapters: [{ id: rid(), title: "פרק 1", html: "" }], savedAt: 0 });
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const textToHtml = (text: string) => text.split(/\n{2,}/).filter((p) => p.trim()).map((p) => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");

/** Drafts written with the previous plain-text editor are carried over, never dropped. */
export function migrateLegacyDrafts(raw: unknown, author: string): StudioDraft[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((d) => d && (String(d.title || "").trim() || String(d.content || "").trim())).map((d) => ({
    ...newDraft(author), title: String(d.title || ""), isPublic: d.visibility !== "private",
    chapters: [{ id: rid(), title: "פרק 1", html: textToHtml(String(d.content || "")) }], savedAt: Number(d.savedAt) || 0,
  }));
}
