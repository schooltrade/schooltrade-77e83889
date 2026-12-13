import { splitBlocks, stripTags, countWords, sanitizeBookHtml, type BookChapter } from "../../../supabase/functions/_shared/bookHtml";
export { splitBlocks, stripTags, countWords, sanitizeBookHtml, type BookChapter };

export interface BookPage { chapter: number; firstBlock: number; html: string; chapterStart: boolean; words: number }

const sentenceSplit = (block: string, budget: number): string[] => {
  const m = block.match(/^<(p|blockquote|div)(\s[^>]*)?>([\s\S]*)<\/\1>$/i);
  if (!m || stripTags(block).length <= budget) return [block];
  const [, tag, attrs = "", inner] = m;
  const parts = inner.split(/(?<=[.!?…׃])\s+/);
  const out: string[] = []; let cur = "";
  for (const s of parts) {
    if (cur && stripTags(cur + s).length > budget) { out.push(`<${tag}${attrs}>${cur}</${tag}>`); cur = ""; }
    cur += (cur ? " " : "") + s;
  }
  if (cur) out.push(`<${tag}${attrs}>${cur}</${tag}>`);
  return out;
};

/** Characters per page for the reader's current text size and width. */
export const pageBudget = (fontSize: number, width: "narrow" | "normal" | "wide", lineHeight: number) =>
  Math.round(1350 * Math.pow(18 / fontSize, 2) * (width === "narrow" ? 0.78 : width === "wide" ? 1.22 : 1) * (1.7 / lineHeight));

/** Lay chapters out as pages of whole blocks; chapters and page breaks always start a new page. */
export function paginate(chapters: { title: string; html: string }[], budget: number): BookPage[] {
  const pages: BookPage[] = [];
  chapters.forEach((ch, ci) => {
    const blocks = splitBlocks(ch.html);
    let html = ""; let size = 0; let first = 0; let start = true; let words = 0;
    const flush = (next: number) => {
      if (html || start) pages.push({ chapter: ci, firstBlock: first, html, chapterStart: start, words });
      html = ""; size = 0; first = next; start = false; words = 0;
    };
    if (start) size += 220; // chapter heading space
    blocks.forEach((block, bi) => {
      if (/^<hr[^>]*data-page-break/i.test(block)) { flush(bi + 1); return; }
      const weight = /^<img/i.test(block) ? budget * 0.55 : /^<h[1-4]/i.test(block) ? stripTags(block).length * 1.8 + 80 : stripTags(block).length + 40;
      for (const piece of weight > budget ? sentenceSplit(block, budget * 0.8) : [block]) {
        const w = /^<img/i.test(piece) ? budget * 0.55 : stripTags(piece).length + 40;
        if (html && size + w > budget) flush(bi);
        html += piece; size += w; words += countWords(stripTags(piece));
      }
    });
    flush(blocks.length);
  });
  return pages;
}

/** Index of the page that contains a saved (chapter, block) position. */
export function pageForPosition(pages: BookPage[], chapter: number, block: number) {
  let found = 0;
  pages.forEach((p, i) => { if (p.chapter < chapter || (p.chapter === chapter && p.firstBlock <= block)) found = i; });
  return found;
}

export const minutesFor = (words: number) => Math.max(1, Math.round(words / 160));

export const READER_THEMES = [
  { id: "paper", label: "נייר לבן" },
  { id: "cream", label: "קרם חם" },
  { id: "sepia", label: "ספיה" },
  { id: "dark", label: "קריאת לילה" },
  { id: "midnight", label: "כחול חצות" },
] as const;

export const BOOK_FONTS = [
  { id: "'Heebo'", label: "היבו — מודרני", kind: "sans" },
  { id: "'Rubik'", label: "רוביק — מעוגל", kind: "sans" },
  { id: "'Frank Ruhl Libre'", label: "פרנק רוהל — ספר קלאסי", kind: "serif" },
  { id: "'David Libre'", label: "דוד — קלאסי", kind: "serif" },
  { id: "'Lora'", label: "Lora — English serif", kind: "serif" },
  { id: "'Amatic SC'", label: "אמטיק — כתב יד", kind: "hand" },
  { id: "'Suez One'", label: "סואץ — כותרות", kind: "display" },
] as const;

export const TEXT_COLORS = [
  { id: "#ca8a04", label: "צהוב" }, { id: "#16a34a", label: "ירוק" }, { id: "#2563eb", label: "כחול" },
  { id: "#db2777", label: "ורוד" }, { id: "#7c3aed", label: "סגול" }, { id: "#ea580c", label: "כתום" },
];
export const MARKER_COLORS = [
  { id: "#fde68a", label: "צהוב" }, { id: "#bbf7d0", label: "ירוק" }, { id: "#bfdbfe", label: "כחול" },
  { id: "#fbcfe8", label: "ורוד" }, { id: "#ddd6fe", label: "סגול" }, { id: "#fed7aa", label: "כתום" },
];

export const COVER_STYLES = ["midnight", "sky", "rose", "amber", "violet", "sea", "forest", "orange"] as const;
