import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, BookOpen, ChevronLeft, ChevronRight, List, Maximize, Search, Settings2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { booksApi } from "@/lib/books/api";
import { languageDir, type LibraryBook } from "@/lib/books/catalog";
import { BOOK_FONTS, paginate, pageBudget, READER_THEMES, sanitizeBookHtml, stripTags, type BookChapter } from "@/lib/books/format";

interface Props { book: LibraryBook; code: string; onClose: () => void; previewChapters?: BookChapter[] }

export function BookReader({ book, code, onClose, previewChapters }: Props) {
  const q = useQuery({ queryKey: ["books", "content", book.key], queryFn: () => booksApi<{ chapters: BookChapter[]; language: string }>(code, "content", { bookKey: book.key }), enabled: !previewChapters, staleTime: 300_000 });
  const chapters = previewChapters || q.data?.chapters || [];
  const dir = languageDir(book.language);
  const [size, setSize] = useState(18);
  const [line, setLine] = useState(1.7);
  const [width, setWidth] = useState<"narrow" | "normal" | "wide">("normal");
  const [theme, setTheme] = useState("cream");
  const [font, setFont] = useState("'Frank Ruhl Libre'");
  const [animate, setAnimate] = useState(true);
  const [settings, setSettings] = useState(false);
  const [toc, setToc] = useState(false);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [flip, setFlip] = useState<{ page: number; way: string } | null>(null);
  const shell = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const pages = useMemo(() => paginate(chapters, pageBudget(size, width, line)), [chapters, size, width, line]);
  const current = pages[Math.min(page, Math.max(0, pages.length - 1))];
  useEffect(() => { setPage((p) => Math.min(p, Math.max(0, pages.length - 1))); }, [pages.length]);
  const turn = (n: number) => {
    if (flip || n < 0 || n >= pages.length || n === page) return;
    if (animate && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) setFlip({ page, way: `flip-${n > page ? "next" : "prev"}-${dir}` });
    setPage(n);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (/INPUT|SELECT|TEXTAREA/.test(target.tagName) || target.isContentEditable) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); turn(page + (dir === "rtl" ? 1 : -1)); }
      if (e.key === "ArrowRight") { e.preventDefault(); turn(page + (dir === "rtl" ? -1 : 1)); }
    };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [page, pages.length, dir, flip, animate]);
  const matches = useMemo(() => search.trim().length > 1 ? pages.map((p, i) => ({ p, i })).filter(({ p }) => stripTags(p.html).toLowerCase().includes(search.toLowerCase())).slice(0, 50) : [], [search, pages]);
  const paper = (index: number) => {
    const p = pages[index];
    if (!p) return null;
    return <div className={`reader-surface reader-${theme} book-page min-h-[480px] px-7 py-10 sm:px-14 sm:py-14`} dir={dir} style={{ fontSize: size, lineHeight: line, fontFamily: font }}>
      {p.chapterStart && <header className="mb-8 text-center"><p className="text-xs opacity-60">{book.title}</p><h2 className="mt-2 text-2xl font-bold">{chapters[p.chapter]?.title}</h2><span className="mt-4 inline-block opacity-40" aria-hidden>✦</span></header>}
      <div className="book-text" dangerouslySetInnerHTML={{ __html: sanitizeBookHtml(p.html) }} />
      <p className="mt-10 text-center text-xs opacity-45">{index + 1}</p>
    </div>;
  };
  return <div ref={shell} className="book-open space-y-4 bg-background p-2 sm:p-4" dir="rtl">
    <header className="surface-panel flex flex-wrap items-center justify-between gap-2 p-3">
      <Button variant="ghost" onClick={onClose} className="gap-2"><ArrowRight className="h-4 w-4" />לספרייה</Button>
      <div className="min-w-0 flex-1 text-center"><h2 className="truncate text-base font-bold">{book.title}</h2><p className="text-xs text-muted-foreground">{book.author}</p></div>
      <div className="flex gap-1"><Button variant="ghost" size="icon" aria-label="תוכן עניינים" onClick={() => setToc(!toc)}><List /></Button><Button variant="ghost" size="icon" aria-label="הגדרות קריאה" onClick={() => setSettings(!settings)}><Settings2 /></Button><Button variant="ghost" size="icon" aria-label="מסך מלא לקריאה" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void shell.current?.requestFullscreen().catch(() => {}); }}><Maximize /></Button></div>
    </header>
    {settings && <section className="surface-panel grid gap-4 p-4 sm:grid-cols-3" aria-label="הגדרות קריאה">
      <label className="text-sm">גודל כתב: {size}<input className="mt-2 w-full accent-primary" aria-label="גודל כתב" type="range" min="14" max="28" value={size} onChange={e => setSize(+e.target.value)} /></label>
      <label className="text-sm">מרווח שורות: {line}<input className="mt-2 w-full accent-primary" aria-label="מרווח שורות" type="range" min="1.3" max="2.2" step="0.1" value={line} onChange={e => setLine(+e.target.value)} /></label>
      <label className="text-sm">רוחב קריאה<select className="mt-2 w-full rounded-lg border border-border bg-card p-2" aria-label="רוחב קריאה" value={width} onChange={e => setWidth(e.target.value as typeof width)}><option value="narrow">צר</option><option value="normal">רגיל</option><option value="wide">רחב</option></select></label>
      <label className="text-sm">גופן<select className="mt-2 w-full rounded-lg border border-border bg-card p-2" aria-label="גופן קריאה" value={font} onChange={e => setFont(e.target.value)}>{BOOK_FONTS.map(f => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
      <label className="text-sm">ערכת קריאה<select className="mt-2 w-full rounded-lg border border-border bg-card p-2" aria-label="ערכת קריאה" value={theme} onChange={e => setTheme(e.target.value)}>{READER_THEMES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={animate} onChange={e => setAnimate(e.target.checked)} />אנימציית דפדוף</label>
    </section>}
    {toc && <section className="surface-panel space-y-3 p-4" aria-label="פרקי הספר"><div className="flex items-center gap-2"><Search className="h-4 w-4" /><Input value={search} onChange={e => setSearch(e.target.value)} aria-label="חיפוש בתוך הספר" placeholder="חיפוש בתוך הספר" /></div>
      <div className="max-h-64 space-y-1 overflow-y-auto">{search ? matches.map(({ p, i }) => <Button key={i} variant="ghost" className="h-auto w-full justify-start whitespace-normal text-start" onClick={() => { turn(i); setToc(false); }}>{chapters[p.chapter]?.title} · עמוד {i + 1}</Button>) : chapters.map((c, i) => <Button key={c.id} variant="ghost" className="w-full justify-start" onClick={() => { turn(pages.findIndex(p => p.chapter === i)); setToc(false); }}>{c.title}</Button>)}{search && !matches.length && <p className="text-muted-foreground">לא נמצאו קטעים</p>}</div>
    </section>}
    {q.isLoading && !previewChapters && <div role="status" className="surface-panel p-12 text-center"><BookOpen className="mx-auto mb-4 h-10 w-10 animate-pulse text-primary" />טוען את הספר…</div>}
    {q.error && <div role="alert" className="surface-panel p-8 text-center"><p>{(q.error as Error).message}</p><Button onClick={() => q.refetch()} className="mt-4">נסה שוב</Button></div>}
    {current && <><div className={`relative mx-auto ${width === "narrow" ? "max-w-xl" : width === "wide" ? "max-w-4xl" : "max-w-2xl"}`} style={{ perspective: "1800px" }} onTouchStart={e => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }} onTouchEnd={e => { const t = touch.current; touch.current = null; if (!t) return; const dx = e.changedTouches[0].clientX - t.x; const dy = e.changedTouches[0].clientY - t.y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(page + (dx > 0 ? 1 : -1) * (dir === "rtl" ? 1 : -1)); }}>
      {paper(page)}
      {flip && <div className={`page-flip ${flip.way}`} aria-hidden onAnimationEnd={e => { if (e.target === e.currentTarget) setFlip(null); }}>{paper(flip.page)}</div>}
    </div>
    <footer className="mx-auto max-w-2xl space-y-3"><div className="flex items-center justify-between gap-2"><Button variant="outline" disabled={page === 0 || !!flip} onClick={() => turn(page - 1)}><ChevronRight className="h-4 w-4" />הקודם</Button><label className="flex items-center gap-1 text-sm"><span>עמוד</span><input aria-label="מספר עמוד" type="number" min="1" max={pages.length} value={page + 1} onChange={e => { const n = +e.target.value; if (n >= 1 && n <= pages.length) turn(n - 1); }} className="w-14 rounded-lg border border-border bg-card p-1 text-center" /><span>מתוך {pages.length}</span></label><Button variant="outline" disabled={page >= pages.length - 1 || !!flip} onClick={() => turn(page + 1)}>הבא<ChevronLeft className="h-4 w-4" /></Button></div>
      <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-[width]" style={{ width: `${((page + 1) / pages.length) * 100}%` }} /></div><p className="text-center text-xs text-muted-foreground">{Math.round(((page + 1) / pages.length) * 100)}% · כ־{Math.max(1, Math.ceil(pages.slice(page + 1).reduce((s, p) => s + p.words, 0) / 160))} דקות נותרו</p>
    </footer></>}
    <p className="text-center text-xs text-muted-foreground">הקריאה זמינה ללא תשלום. שמירת מיקום והערות בין מכשירים ממתינה לאימות בעלות על החשבון.</p>
  </div>;
}
