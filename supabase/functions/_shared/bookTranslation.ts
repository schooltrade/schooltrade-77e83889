import { escapeText, stripTags } from "./bookHtml.ts";

export const translationInput = (title: string, html: string, segment: number) =>
  (title && segment === 0 ? `<h2>${escapeText(title)}</h2>` : "") + html;

/** Reject omissions, invented elements, and changed illustrations before saving. */
export function validTranslation(source: string, translated: string): boolean {
  if (!stripTags(translated).trim()) return false;
  const tags = (s: string) => (s.match(/<\/?[a-z][^>]*>/gi) || []).map((t) => t.replace(/\s+/g, " ").trim());
  const a = tags(source), b = tags(translated);
  return a.length === b.length && a.every((t, i) => t === b[i]);
}