// Encouraging, non-competitive reading statistics computed from the reader's own shelf.
export interface ShelfState {
  book_key: string; status: "none" | "reading" | "finished" | "want"; favorite: boolean; saved: boolean;
  collections: string[]; position: { chapter?: number; block?: number; page?: number }; bookmarks: Bookmark[];
  highlights: Highlight[]; pages_read: number; progress: number; book_meta: { title?: string; author?: string; genres?: string[]; coverUrl?: string; coverStyle?: string };
  started_at?: string | null; finished_at?: string | null; last_read_at?: string | null; updated_at?: string;
}
export interface Bookmark { id: string; chapter: number; block: number; label: string; createdAt: string }
export interface Highlight { id: string; chapter: number; block: number; text: string; color: string; note: string; createdAt: string }

/** Longest run of consecutive reading days ending today or yesterday. */
export function readingStreak(days: string[], today: string): number {
  const set = new Set(days);
  const d = new Date(`${today}T00:00:00Z`);
  if (!set.has(today)) d.setUTCDate(d.getUTCDate() - 1);
  let n = 0;
  while (set.has(d.toISOString().slice(0, 10))) { n++; d.setUTCDate(d.getUTCDate() - 1); }
  return n;
}

export interface Achievement { id: string; label: string; detail: string; earned: boolean; progress: number }

export function readingStats(states: ShelfState[], days: string[], today: string) {
  const finished = states.filter((s) => s.status === "finished");
  const genres = new Set(finished.flatMap((s) => s.book_meta?.genres || []));
  const pages = states.reduce((n, s) => n + (s.pages_read || 0), 0);
  const highlights = states.reduce((n, s) => n + (s.highlights?.length || 0), 0);
  const streak = readingStreak(days, today);
  const a = (id: string, label: string, detail: string, value: number, goal: number): Achievement => ({ id, label, detail, earned: value >= goal, progress: Math.min(1, value / goal) });
  const achievements = [
    a("first-page", "הדף הראשון", "התחלתם לקרוא ספר", states.filter((s) => s.pages_read > 0).length, 1),
    a("first-book", "ספר ראשון הושלם", "סיימתם ספר שלם", finished.length, 1),
    a("five-books", "תולעת ספרים", "סיימתם 5 ספרים", finished.length, 5),
    a("hundred-pages", "100 עמודים", "קראתם 100 עמודים", pages, 100),
    a("explorer", "חוקרי ז׳אנרים", "סיימתם ספרים מ־3 ז׳אנרים שונים", genres.size, 3),
    a("streak-3", "שלושה ימים ברצף", "קראתם 3 ימים ברציפות", streak, 3),
    a("streak-7", "שבוע של קריאה", "קראתם 7 ימים ברציפות", streak, 7),
    a("highlighter", "מרקר זהב", "סימנתם 10 קטעים", highlights, 10),
  ];
  return { finished: finished.length, reading: states.filter((s) => s.status === "reading").length, pages, genres: genres.size, streak, readingDays: days.length, achievements };
}

/** Genres the reader finished or favorited, most frequent first; empty when there is no history. */
export function favoriteGenres(states: ShelfState[]): string[] {
  const count: Record<string, number> = {};
  for (const s of states) if (s.status === "finished" || s.favorite) for (const g of s.book_meta?.genres || []) count[g] = (count[g] || 0) + (s.favorite ? 2 : 1);
  return Object.entries(count).sort((a, b) => b[1] - a[1]).map(([g]) => g);
}

export interface ShelfData { states: ShelfState[]; days: string[]; collections: string[] }
export const emptyShelf = (): ShelfData => ({ states: [], days: [], collections: [] });

/** Merge a change into one book's reading state. Reading a page marks the book as being read and counts the day. */
export function applyShelfPatch(data: ShelfData, bookKey: string, patch: Record<string, any>, now: string): ShelfData {
  const prev: ShelfState = data.states.find((s) => s.book_key === bookKey) || { book_key: bookKey, status: "none", favorite: false, saved: false, collections: [], position: {}, bookmarks: [], highlights: [], pages_read: 0, progress: 0, book_meta: {} };
  const next: ShelfState = { ...prev, updated_at: now };
  if (["none", "reading", "finished", "want"].includes(patch.status)) {
    next.status = patch.status;
    if (patch.status === "finished" && prev.status !== "finished") { next.finished_at = now; next.progress = 1; }
    if (patch.status === "reading" && !prev.started_at) next.started_at = now;
  }
  if (typeof patch.favorite === "boolean") next.favorite = patch.favorite;
  if (typeof patch.saved === "boolean") next.saved = patch.saved;
  if (Array.isArray(patch.collections)) next.collections = patch.collections;
  if (Array.isArray(patch.bookmarks)) next.bookmarks = patch.bookmarks;
  if (Array.isArray(patch.highlights)) next.highlights = patch.highlights;
  if (typeof patch.progress === "number" && next.status !== "finished") next.progress = Math.max(0, Math.min(1, patch.progress));
  if (typeof patch.pagesRead === "number") next.pages_read = Math.max(prev.pages_read || 0, Math.floor(patch.pagesRead));
  if (patch.bookMeta) next.book_meta = patch.bookMeta;
  let days = data.days;
  if (patch.position) {
    next.position = patch.position; next.last_read_at = now; next.started_at = prev.started_at || now;
    if (!patch.status && (prev.status === "none" || prev.status === "want")) next.status = "reading";
    const day = now.slice(0, 10);
    if (!days.includes(day)) days = [...days, day].sort().slice(-400);
  }
  return { ...data, days, states: [next, ...data.states.filter((s) => s.book_key !== bookKey)] };
}
