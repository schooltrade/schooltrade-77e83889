import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { booksApi } from "@/lib/books/api";
import { CATALOG, type LibraryBook } from "@/lib/books/catalog";
import { minutesFor } from "@/lib/books/format";
import type { ShelfState } from "@/lib/books/progress";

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
  minutes: b.word_count ? minutesFor(b.word_count) : undefined, createdAt: b.created_at, isPublic: b.is_public, status: b.status, translatable: true,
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

export function useShelf(code: string) {
  const client = useQueryClient();
  const key = useMemo(() => ["books", "shelf", code], [code]);
  const q = useQuery({
    queryKey: key,
    queryFn: () => booksApi<{ states: ShelfState[]; profile: { collections: string[]; reading_days: string[] } }>(code, "shelf"),
    staleTime: 30_000,
  });
  const byKey = useMemo(() => Object.fromEntries((q.data?.states || []).map((s) => [s.book_key, s])) as Record<string, ShelfState>, [q.data]);
  /** Save part of one book's reading state and merge the server's answer into the shelf. */
  const saveState = useCallback(async (bookKey: string, patch: Record<string, unknown>) => {
    const { state } = await booksApi<{ state: ShelfState }>(code, "saveState", { bookKey, patch });
    client.setQueryData(key, (old: typeof q.data) => old ? { ...old, states: [state, ...old.states.filter((s) => s.book_key !== bookKey)] } : old);
    return state;
  }, [client, code, key]);
  const saveCollections = useCallback(async (collections: string[]) => {
    await booksApi(code, "saveProfile", { collections });
    client.setQueryData(key, (old: typeof q.data) => old ? { ...old, profile: { ...old.profile, collections } } : old);
  }, [client, code, key]);
  return { states: q.data?.states || [], profile: q.data?.profile || { collections: [], reading_days: [] }, byKey, isLoading: q.isLoading, error: q.error as Error | null, saveState, saveCollections, refetch: q.refetch };
}

export const metaFor = (b: LibraryBook) => ({ title: b.title, author: b.author, genres: b.genres, coverUrl: b.coverUrl, coverStyle: b.coverStyle });
