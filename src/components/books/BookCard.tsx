import { Clock, Globe2, Star } from "lucide-react";
import { genreLabel, languageLabel, type LibraryBook } from "@/lib/books/catalog";
import { BookCover } from "./BookCover";
import type { BookStats } from "./libraryData";

export function BookCard({ book, stats, progress, onOpen, index = 0, compact = false }: { book: LibraryBook; stats?: BookStats; progress?: number; onOpen: (b: LibraryBook) => void; index?: number; compact?: boolean }) {
  return (
    <button type="button" onClick={() => onOpen(book)} className={`lib-card group flex ${compact ? "w-32 sm:w-36" : "w-40 sm:w-44"} shrink-0 flex-col gap-2 rounded-xl text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring`} style={{ animationDelay: `${Math.min(index, 10) * 45}ms` }} aria-label={`${book.title} מאת ${book.author}`}>
      <div className="relative">
        <BookCover book={book} size={compact ? "sm" : "md"} />
        <span className={`absolute end-1.5 top-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow ${book.availability === "full" ? "bg-primary text-primary-foreground" : "bg-background/85 text-foreground"}`}>
          {book.availability === "full" ? "קריאה מלאה" : "קטלוג"}
        </span>
        {progress !== undefined && progress > 0 && (
          <div className="absolute inset-x-2 bottom-2 h-1.5 overflow-hidden rounded-full bg-background/70"><div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.round(progress * 100)}%` }} /></div>
        )}
      </div>
      <div className="min-w-0 px-0.5">
        <p className="line-clamp-2 text-sm font-bold leading-snug text-foreground">{book.title}</p>
        <p className="truncate text-xs text-muted-foreground">{book.author}</p>
        {!compact && <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-muted-foreground/90">{book.description}</p>}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-muted-foreground">
          <span className="rounded bg-secondary px-1.5 py-0.5 text-secondary-foreground">{genreLabel(book.genres[0])}</span>
          <span>גיל {book.ages}</span>
          <span className="inline-flex items-center gap-0.5"><Globe2 className="h-3 w-3" />{languageLabel(book.language)}</span>
          {book.minutes && <span className="inline-flex items-center gap-0.5"><Clock className="h-3 w-3" />{book.minutes < 60 ? `${book.minutes} דק׳` : `${Math.round(book.minutes / 60)} שע׳`}</span>}
          {stats?.rating && <span className="inline-flex items-center gap-0.5 text-primary"><Star className="h-3 w-3 fill-current" />{stats.rating} ({stats.ratings})</span>}
        </div>
      </div>
    </button>
  );
}
