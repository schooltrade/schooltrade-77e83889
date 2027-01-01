import { useMemo, useState } from "react";
import { BookOpen, ChevronLeft, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AGE_GROUPS, GENRES, LANGUAGES, genreLabel, type LibraryBook } from "@/lib/books/catalog";
import { favoriteGenres, type ShelfState } from "@/lib/books/progress";
import { BookCard } from "./BookCard";
import { BookCover } from "./BookCover";
import type { BookStats } from "./libraryData";

type Sort = "popular" | "newest" | "title" | "short";

function Row({ title, hint, books, stats, shelf, onOpen }: { title: string; hint?: string; books: LibraryBook[]; stats: Record<string, BookStats>; shelf: Record<string, ShelfState>; onOpen: (b: LibraryBook) => void }) {
  if (!books.length) return null;
  return (
    <section className="space-y-3" aria-label={title}>
      <div className="flex items-end justify-between gap-2 px-1"><div><h3 className="text-lg font-bold">{title}</h3>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}</div></div>
      <div className="lib-row -mx-1 flex gap-4 overflow-x-auto px-1 pb-3">
        {books.map((b, i) => <BookCard key={b.key} book={b} stats={stats[b.key]} progress={shelf[b.key]?.progress} onOpen={onOpen} index={i} />)}
      </div>
    </section>
  );
}

export function LibraryHome({ books, stats, shelf, shelfStates, onOpen }: { books: LibraryBook[]; stats: Record<string, BookStats>; shelf: Record<string, ShelfState>; shelfStates: ShelfState[]; onOpen: (b: LibraryBook) => void }) {
  const [query, setQuery] = useState("");
  const [genre, setGenre] = useState("all");
  const [age, setAge] = useState("all");
  const [language, setLanguage] = useState("all");
  const [availability, setAvailability] = useState("all");
  const [length, setLength] = useState("all");
  const [sort, setSort] = useState<Sort>("popular");
  const [limit, setLimit] = useState(24);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const score = (b: LibraryBook) => (stats[b.key]?.readers || 0) * 3 + (stats[b.key]?.finished || 0) * 5 + (stats[b.key]?.rating || 0);
  const filtering = query.trim() || genre !== "all" || age !== "all" || language !== "all" || availability !== "all" || length !== "all";

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = books.filter((b) =>
      (!q || [b.title, b.author, b.series, b.description, ...b.genres.map(genreLabel)].some((f) => f?.toLowerCase().includes(q))) &&
      (genre === "all" || b.genres.includes(genre)) && (age === "all" || b.ages === age) && (language === "all" || b.language === language) &&
      (availability === "all" || b.availability === availability) &&
      (length === "all" || (length === "short" ? (b.minutes || 999) <= 90 : (b.minutes || 0) > 240)));
    const sorted = [...list];
    if (sort === "popular") sorted.sort((a, b) => score(b) - score(a));
    if (sort === "newest") sorted.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    if (sort === "title") sorted.sort((a, b) => a.title.localeCompare(b.title, "he"));
    if (sort === "short") sorted.sort((a, b) => (a.minutes || 9999) - (b.minutes || 9999));
    return sorted;
  }, [books, query, genre, age, language, availability, length, sort, stats]);

  const byKey = useMemo(() => Object.fromEntries(books.map((b) => [b.key, b])), [books]);
  const continueReading = shelfStates.filter((s) => s.status === "reading" && byKey[s.book_key]).sort((a, b) => (b.last_read_at || "").localeCompare(a.last_read_at || "")).map((s) => byKey[s.book_key]);
  const community = books.filter((b) => b.source === "community" || b.source === "original").sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
  const popular = [...books].filter((b) => stats[b.key]?.readers).sort((a, b) => (stats[b.key]?.readers || 0) - (stats[a.key]?.readers || 0)).slice(0, 15);
  const mostRead = [...books].filter((b) => stats[b.key]?.finished).sort((a, b) => (stats[b.key]?.finished || 0) - (stats[a.key]?.finished || 0)).slice(0, 15);
  const favGenres = favoriteGenres(shelfStates);
  const recommended = favGenres.length ? books.filter((b) => !shelf[b.key] && b.genres.some((g) => favGenres.slice(0, 3).includes(g))).slice(0, 15) : [];
  const featured = popular[0] || books.find((b) => b.source === "original") || books[0];
  const full = books.filter((b) => b.availability === "full");
  const rowProps = { stats, shelf, onOpen };

  return (
    <div className="space-y-8">
      {featured && !filtering && (
        <section className="lib-hero surface-panel relative overflow-hidden p-5 sm:p-8">
          <div className="flex flex-col-reverse items-center gap-6 sm:flex-row">
            <div className="flex-1 space-y-3 text-center sm:text-start">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold text-primary"><Sparkles className="h-3.5 w-3.5" />{popular[0] === featured ? "הספר הנקרא ביותר עכשיו" : "מומלץ השבוע"}</p>
              <h2 className="text-3xl font-extrabold leading-tight sm:text-4xl">{featured.title}</h2>
              <p className="text-sm text-muted-foreground">{featured.author}</p>
              <p className="mx-auto max-w-xl text-sm leading-relaxed text-foreground/85 sm:mx-0">{featured.description}</p>
              <Button size="lg" onClick={() => onOpen(featured)} className="gap-2"><BookOpen className="h-4 w-4" />{featured.availability === "full" ? "לפתוח את הספר" : "לפרטי הספר"}</Button>
            </div>
            <button type="button" onClick={() => onOpen(featured)} className="w-36 shrink-0 rotate-[-3deg] transition-transform duration-500 hover:rotate-0 sm:w-48" aria-label={`פתיחת ${featured.title}`}><BookCover book={featured} size="lg" /></button>
          </div>
        </section>
      )}

      <section className="surface-panel space-y-3 p-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => { setQuery(e.target.value); setLimit(24); }} placeholder="חיפוש לפי שם, סופר, סדרה, ז׳אנר או תיאור" className="ps-9" aria-label="חיפוש ספרים" />
          </div>
          <Button variant="outline" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen} className="gap-1.5"><SlidersHorizontal className="h-4 w-4" /><span className="hidden sm:inline">סינון</span></Button>
        </div>
        {filtersOpen && (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Select value={genre} onValueChange={setGenre}><SelectTrigger aria-label="ז׳אנר"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">כל הז׳אנרים</SelectItem>{GENRES.map((g) => <SelectItem key={g.id} value={g.id}>{g.label}</SelectItem>)}</SelectContent></Select>
            <Select value={age} onValueChange={setAge}><SelectTrigger aria-label="גיל"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">כל הגילים</SelectItem>{AGE_GROUPS.map((g) => <SelectItem key={g.id} value={g.id}>גיל {g.label}</SelectItem>)}</SelectContent></Select>
            <Select value={language} onValueChange={setLanguage}><SelectTrigger aria-label="שפה"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">כל השפות</SelectItem>{LANGUAGES.map((l) => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}</SelectContent></Select>
            <Select value={availability} onValueChange={setAvailability}><SelectTrigger aria-label="זמינות"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">כל הספרים</SelectItem><SelectItem value="full">לקריאה מלאה כאן</SelectItem><SelectItem value="catalog">קטלוג בלבד</SelectItem></SelectContent></Select>
            <Select value={length} onValueChange={setLength}><SelectTrigger aria-label="אורך"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">כל האורכים</SelectItem><SelectItem value="short">ספרים קצרים</SelectItem><SelectItem value="long">ספרים ארוכים</SelectItem></SelectContent></Select>
            <Select value={sort} onValueChange={(v) => setSort(v as Sort)}><SelectTrigger aria-label="מיון"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="popular">הכי פופולרי</SelectItem><SelectItem value="newest">הכי חדש</SelectItem><SelectItem value="title">לפי שם</SelectItem><SelectItem value="short">הקצרים קודם</SelectItem></SelectContent></Select>
          </div>
        )}
      </section>

      {filtering ? (
        <section className="space-y-4">
          <div className="flex items-center justify-between"><h3 className="text-lg font-bold">{results.length} ספרים נמצאו</h3>
            <Button variant="ghost" size="sm" onClick={() => { setQuery(""); setGenre("all"); setAge("all"); setLanguage("all"); setAvailability("all"); setLength("all"); }} className="gap-1"><X className="h-4 w-4" />ניקוי</Button></div>
          {results.length ? (
            <div className="grid grid-cols-2 justify-items-center gap-5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
              {results.slice(0, limit).map((b, i) => <BookCard key={b.key} book={b} stats={stats[b.key]} progress={shelf[b.key]?.progress} onOpen={onOpen} index={i} />)}
            </div>
          ) : <div className="surface-panel p-10 text-center text-muted-foreground"><Search className="mx-auto mb-3 h-10 w-10 opacity-50" />לא נמצאו ספרים. נסו מילה אחרת או פחות מסננים.</div>}
          {results.length > limit && <div className="text-center"><Button variant="outline" onClick={() => setLimit((l) => l + 24)} className="gap-1">עוד ספרים<ChevronLeft className="h-4 w-4" /></Button></div>}
        </section>
      ) : (
        <>
          <Row title="להמשיך לקרוא" books={continueReading} {...rowProps} />
          <Row title="מומלץ בשבילך" hint={`כי אהבת ${favGenres.slice(0, 2).map(genreLabel).join(" ו")}`} books={recommended} {...rowProps} />
          <Row title="פופולרי אצל התלמידים" books={popular} {...rowProps} />
          <Row title="הכי הרבה סיימו לקרוא" books={mostRead} {...rowProps} />
          <Row title="חדש בספרייה" hint="ספרי מקור של סקולטרייד וספרים שתלמידים פרסמו" books={community.slice(0, 15)} {...rowProps} />
          <Row title="לקרוא עכשיו, בחינם ובמלואם" hint="ספרים קלאסיים בנחלת הכלל וספרי מקור" books={full} {...rowProps} />
          <Row title="קלאסיקות בעברית — לקריאה חופשית" hint="מהדורות היסטוריות מלאות מתוך פרויקט בן־יהודה, ללא תשלום" books={books.filter((b) => b.source === "benyehuda")} {...rowProps} />
          <Row title="סדרות שכולם אוהבים" hint="רשומות קטלוג — הטקסט המלא זמין בספרייה או בחנות" books={books.filter((b) => b.series)} {...rowProps} />
          {["funny", "school", "adventure", "mystery", "fantasy", "scifi", "friendship", "comics", "animals", "fairytales", "educational"].map((g) => <Row key={g} title={genreLabel(g)} books={books.filter((b) => b.genres.includes(g))} {...rowProps} />)}
          <Row title="ספרים קצרים" hint="עד שעה וחצי קריאה" books={books.filter((b) => b.minutes && b.minutes <= 90)} {...rowProps} />
          {AGE_GROUPS.map((a) => <Row key={a.id} title={`לגילאי ${a.label}`} books={books.filter((b) => b.ages === a.id)} {...rowProps} />)}
          <Row title="מרחבי העולם" hint="ספרים ממדינות ושפות שונות" books={books.filter((b) => b.country && b.country !== "ארה״ב" && b.country !== "בריטניה")} {...rowProps} />
        </>
      )}
    </div>
  );
}
