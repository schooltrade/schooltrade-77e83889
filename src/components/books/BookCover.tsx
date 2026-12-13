import { useState } from "react";
import { BookOpen } from "lucide-react";
import type { LibraryBook } from "@/lib/books/catalog";

/** Real cover when one exists; otherwise a designed cover in the book's colour style. */
export function BookCover({ book, className = "", size = "md" }: { book: Pick<LibraryBook, "title" | "author" | "coverUrl" | "coverStyle">; className?: string; size?: "sm" | "md" | "lg" }) {
  const [broken, setBroken] = useState(false);
  const style = book.coverStyle || "midnight";
  const showImage = book.coverUrl && !broken;
  return (
    <div className={`lib-cover ${className}`} style={showImage ? undefined : { background: `linear-gradient(150deg, hsl(var(--cover-${style})), hsl(var(--cover-${style}-2)))` }}>
      {showImage ? (
        <img src={book.coverUrl} alt={`כריכת הספר ${book.title}`} loading="lazy" decoding="async" onError={() => setBroken(true)} />
      ) : (
        <div className="lib-cover-art" aria-label={`כריכת הספר ${book.title}`}>
          <BookOpen className="mx-auto h-6 w-6 opacity-80" strokeWidth={1.5} />
          <h4 className={size === "lg" ? "text-2xl" : size === "sm" ? "text-sm" : "text-base"}>{book.title}</h4>
          <p className="text-[0.7em] opacity-85">{book.author}</p>
        </div>
      )}
    </div>
  );
}
