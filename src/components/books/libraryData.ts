import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { booksApi } from "@/lib/books/api";
import { CATALOG, type LibraryBook } from "@/lib/books/catalog";
import { minutesFor } from "@/lib/books/format";
import { applyShelfPatch, emptyShelf, type ShelfData, type ShelfState } from "@/lib/books/progress";

export interface DbBookMeta {
  id: string; title: string; author_name: string; description: string; genre: string; language: string; age_group: string;
  series: string | null; cover_url: string | null; cover_style: string; font: string; word_count: number; status: "draft" | "published";
  is_public: boolean; is_official: boolean; created_at: string; updated_at: string; mine?: boolean;
}
export interface BookStats { readers: number; finished: number; rating: number | null; ratings: number }

export const fromDb = (b: DbBookMeta): LibraryBook => ({
  key: `db:${b.id}`, title: b.title, author: b.author_name, description: b.description || "", genres: [b.genre || "general"],
  language: b.language || "he", ages: b.age_group || "9-12", series: b.series || undefined, availability: "full",
  source: b.is_official ? "original" : "community", coverUrl: b.cover_url || undefined, coverStyle: b.cover_style,
  minutes: b.word_count ? minutesFor(b.word_count) : undefined, createdAt: b.created_at, isPublic: b.is_public, status: b.status, translatable: b.is_official || !!b.mine, mine: !!b.mine,
});

export function useLibrary(code: string) {
  const q = useQuery({
    queryKey: ["books", "library", code],
    queryFn: () => booksApi<{ books: DbBookMeta[]; stats: Record<string, BookStats> }>(code, "library"),
    staleTime: 60_000,
  });
  const books = useMemo(() => [...(q.data?.books || []).map(fromDb), ...CATALOG], [q.data]);
  return { books, stats: q.data?.stats || {}, isLoading: q.isLoading, error: q.error as Error | null, refetch: q.refetch };
}

const loadShelf = (key: string): ShelfData => {
  try { const d = JSON.parse(localStorage.getItem(key) || "null"); if (d && Array.isArray(d.states)) return { states: d.states, days: d.days || [], collections: d.collections || [] }; } catch { /* unreadable shelf starts empty */ }
  return emptyShelf();
};

/** The reader's shelf, positions, bookmarks and notes. Kept on this device only (sign-in is unchanged, so nothing private is sent to the server). */
export function useShelf(code: string) {
  const storageKey = `books_shelf_v1_${code}`;
  const [data, setData] = useState<ShelfData>(() => loadShelf(storageKey));
  useEffect(() => { setData(loadShelf(storageKey)); }, [storageKey]);
  const commit = useCallback((change: (old: ShelfData) => ShelfData) => {
    setData((old) => { const next = change(old); try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* storage full: keep in memory */ } return next; });
  }, [storageKey]);
  const saveState = useCallback((bookKey: string, patch: Record<string, unknown>) => commit((old) => applyShelfPatch(old, bookKey, patch, new Date().toISOString())), [commit]);
  const saveCollections = useCallback((collections: string[]) => commit((old) => ({ ...old, collections })), [commit]);
  const byKey = useMemo(() => Object.fromEntries(data.states.map((s) => [s.book_key, s])) as Record<string, ShelfState>, [data]);
  return { states: data.states, days: data.days, collections: data.collections, byKey, saveState, saveCollections };
}

export const metaFor = (b: LibraryBook) => ({ title: b.title, author: b.author, genres: b.genres, coverUrl: b.coverUrl, coverStyle: b.coverStyle });
