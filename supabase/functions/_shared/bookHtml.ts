// Pure book-HTML helpers shared by the books-api function and the browser.
// The allowlist sanitizer runs on every save and again before display.

const ALLOWED_TAGS = new Set([
  "p", "br", "b", "strong", "i", "em", "u", "s", "strike", "span", "h1", "h2", "h3", "h4",
  "blockquote", "ul", "ol", "li", "a", "img", "hr", "div", "mark", "sub", "sup",
]);
const VOID_TAGS = new Set(["br", "img", "hr"]);
const STYLE_PROPS = new Set([
  "color", "background-color", "font-family", "font-size", "font-weight", "font-style",
  "text-decoration", "text-decoration-line", "text-align", "line-height", "margin-bottom",
  "margin-top", "margin-right", "margin-left", "padding-right", "padding-left",
]);
const CLASSES = new Set(["book-separator", "book-page-break"]);

function cleanStyle(value: string) {
  return value.split(";").map((part) => {
    const i = part.indexOf(":");
    if (i < 0) return "";
    const prop = part.slice(0, i).trim().toLowerCase();
    const val = part.slice(i + 1).trim();
    if (!STYLE_PROPS.has(prop)) return "";
    if (!/^[#(),.%\w\s"'-]{1,80}$/.test(val) || /url|expression|javascript/i.test(val)) return "";
    return `${prop}: ${val.replace(/"/g, "'")}`;
  }).filter(Boolean).join("; ");
}

function attr(attrs: string, name: string) {
  const m = attrs.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i"));
  return m ? (m[2] ?? m[3] ?? m[4] ?? "") : null;
}

const escAttr = (v: string) => v.replace(/&(?!(?:amp|lt|gt|quot|#\d+);)/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escapeText = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function safeUrl(v: string | null, image: boolean) {
  if (!v) return null;
  const url = v.trim();
  if (image) return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : null;
  return /^(https?:\/\/|mailto:)[^\s"'<>]+$/i.test(url) ? url : null;
}

/** Keep only formatting tags/attributes a book needs; everything else becomes harmless text or is dropped. */
export function sanitizeBookHtml(input: string): string {
  const html = String(input || "").slice(0, 400_000)
    .replace(/<(script|style|iframe|object|embed|template|svg|math)[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  const out: string[] = [];
  const tag = /<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = tag.exec(html))) {
    out.push(html.slice(last, m.index).replace(/</g, "&lt;").replace(/>/g, "&gt;"));
    last = m.index + m[0].length;
    const closing = m[1] === "/";
    let name = m[2].toLowerCase();
    if (name === "font") name = "span";
    if (!ALLOWED_TAGS.has(name)) continue;
    if (closing) { if (!VOID_TAGS.has(name)) out.push(`</${name}>`); continue; }
    const attrs = m[3] || "";
    const parts: string[] = [];
    const style = attr(attrs, "style");
    const cleaned = style ? cleanStyle(style) : "";
    if (cleaned) parts.push(`style="${escAttr(cleaned)}"`);
    const cls = (attr(attrs, "class") || "").split(/\s+/).filter((c) => CLASSES.has(c));
    if (cls.length) parts.push(`class="${cls.join(" ")}"`);
    if (name === "hr" && attr(attrs, "data-page-break") !== null) parts.push('data-page-break="true"');
    if (name === "a") {
      const href = safeUrl(attr(attrs, "href"), false);
      if (href) parts.push(`href="${escAttr(href)}" target="_blank" rel="noopener noreferrer"`);
    }
    if (name === "img") {
      const src = safeUrl(attr(attrs, "src"), true);
      if (!src) continue;
      parts.push(`src="${escAttr(src)}"`, `alt="${escAttr((attr(attrs, "alt") || "איור").slice(0, 120))}"`, 'loading="lazy"');
    }
    out.push(`<${name}${parts.length ? " " + parts.join(" ") : ""}>`);
  }
  out.push(html.slice(last).replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  return out.join("");
}

/** Plain readable text of book HTML (for search, word counts and moderation). */
export function stripTags(html: string): string {
  return String(html || "")
    .replace(/<(br|\/p|\/h\d|\/li|\/blockquote|\/div|hr[^>]*)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
}

export const countWords = (text: string) => (text.match(/[\p{L}\p{N}'’-]+/gu) || []).length;

const BLOCK = /<(p|h[1-4]|blockquote|ul|ol|div)(\s[^>]*)?>[\s\S]*?<\/\1>|<hr[^>]*>|<img[^>]*>/gi;

/** Split flat book HTML into top-level blocks; loose text becomes paragraphs. */
export function splitBlocks(html: string): string[] {
  const blocks: string[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  BLOCK.lastIndex = 0;
  const loose = (chunk: string) => {
    for (const piece of chunk.split(/<br\s*\/?>\s*<br\s*\/?>|\n{2,}/i)) if (stripTags(piece).trim()) blocks.push(`<p>${piece.trim()}</p>`);
  };
  while ((m = BLOCK.exec(html))) {
    loose(html.slice(last, m.index));
    blocks.push(m[0]);
    last = m.index + m[0].length;
  }
  loose(html.slice(last));
  return blocks;
}

export interface BookChapter { id: string; title: string; html: string }

const HEADING = /^(?:(?:CHAPTER|Chapter|STAVE|Stave|BOOK|PART)\s+(?:[IVXLCDM]+|\d+|[A-Z][a-z]+(?:-[A-Z][a-z]+)?)\b.*|[IVXLC]{1,6}\.\s+[A-Z].{0,80})$/;

/** Turn a Project Gutenberg plain-text book into chapters of escaped paragraphs. */
export function textToChapters(raw: string): BookChapter[] {
  const text = raw.replace(/\r\n/g, "\n");
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, " ").trim()).filter(Boolean);
  const chapters: { title: string; parts: string[] }[] = [];
  let current = { title: "פתיחה", parts: [] as string[] };
  for (const p of paragraphs) {
    if (p.length < 90 && HEADING.test(p)) {
      if (current.parts.join("").length > 0) chapters.push(current);
      current = { title: p.replace(/\.$/, ""), parts: [] };
    } else current.parts.push(p);
  }
  chapters.push(current);
  // Drop table-of-contents runs (headings with almost no text) and merge tiny fragments forward.
  const merged: { title: string; parts: string[] }[] = [];
  for (const c of chapters) {
    const len = c.parts.join(" ").length;
    if (len < 300 && merged.length && c !== chapters[chapters.length - 1]) { merged[merged.length - 1].parts.push(...c.parts); continue; }
    if (len === 0) continue;
    merged.push(c);
  }
  const final: { title: string; parts: string[] }[] = [];
  for (const c of merged.length ? merged : [current]) {
    // Keep very long chapters translatable and fast to page through.
    let chunk: string[] = []; let size = 0; let n = 0;
    for (const p of c.parts) {
      chunk.push(p); size += p.length;
      if (size > 60_000) { final.push({ title: n ? `${c.title} (${n + 1})` : c.title, parts: chunk }); chunk = []; size = 0; n++; }
    }
    if (chunk.length) final.push({ title: n ? `${c.title} (${n + 1})` : c.title, parts: chunk });
  }
  return final.map((c, i) => ({ id: `c${i + 1}`, title: c.title, html: c.parts.map((p) => `<p>${escapeText(p)}</p>`).join("") }));
}

/** Deterministic translation segments of one chapter (whole blocks, ~4500 characters each). */
export function segmentChapter(html: string, max = 4500): string[] {
  const segments: string[] = [];
  let cur = "";
  for (const block of splitBlocks(html)) {
    if (cur && cur.length + block.length > max) { segments.push(cur); cur = ""; }
    cur += block;
  }
  if (cur) segments.push(cur);
  return segments.length ? segments : [""];
}

export async function sha256(text: string) {
  const data = new TextEncoder().encode(text);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
