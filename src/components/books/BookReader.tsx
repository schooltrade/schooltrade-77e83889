import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BookOpen, Bookmark, BookmarkCheck, ChevronLeft, ChevronRight, Highlighter, Languages, List, Loader2, Maximize, PartyPopper, RotateCcw, Search, Settings2, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { booksApi, BooksApiError } from "@/lib/books/api";
import { LANGUAGES, languageDir, languageLabel, type LibraryBook } from "@/lib/books/catalog";
import { BOOK_FONTS, MARKER_COLORS, pageForPosition, paginate, pageBudget, READER_THEMES, sanitizeBookHtml, stripTags, type BookChapter } from "@/lib/books/format";
import type { Bookmark as Mark, Highlight, ShelfState } from "@/lib/books/progress";
import { PageTurn } from "./PageTurn";
import { playSound } from "@/lib/sounds";

interface Props { book: LibraryBook; code: string; onClose: () => void; previewChapters?: BookChapter[]; state?: ShelfState; onSave?: (patch: Record<string, unknown>) => void }
type Prefs = { size: number; line: number; width: "narrow" | "normal" | "wide"; theme: string; font: string; animate: boolean };
const PREFS = "books_reader_prefs_v1";
const DEFAULTS: Prefs = { size: 18, line: 1.7, width: "normal", theme: "cream", font: "'Frank Ruhl Libre'", animate: true };
const loadPrefs = (): Prefs => { try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(PREFS) || "{}") }; } catch { return DEFAULTS; } };
const uid = () => Math.random().toString(36).slice(2, 10);

/** Wrap saved highlights that sit inside one run of text; longer selections stay listed in the panel. */
function markHighlights(html: string, highlights: Highlight[]) {
  if (!highlights.length) return html;
  const box = document.createElement("div");
  box.innerHTML = html;
  for (const h of highlights) {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    const needle = h.text.length > 60 ? h.text.slice(0, 60) : h.text;
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      const at = node.data.indexOf(needle);
      if (at < 0 || node.parentElement?.closest("mark")) continue;
      const range = document.createRange();
      range.setStart(node, at); range.setEnd(node, Math.min(node.data.length, at + h.text.length));
      const mark = document.createElement("mark");
      mark.setAttribute("data-hl", h.id); mark.style.backgroundColor = h.color; if (h.note) mark.title = h.note;
      range.surroundContents(mark);
      break;
    }
  }
  return box.innerHTML;
}

type Translation = { lang: string; running: boolean; total: number; parts: Record<string, string>; failed: string[]; plan: number[]; error: string };

export function BookReader({ book, code, onClose, previewChapters, state, onSave }: Props) {
  const q = useQuery({ queryKey: ["books", "content", book.key], queryFn: () => booksApi<{ chapters: BookChapter[]; language: string }>(code, "content", { bookKey: book.key }), enabled: !previewChapters, staleTime: 300_000 });
  const original = useMemo(() => previewChapters || q.data?.chapters || [], [previewChapters, q.data]);
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const set = (p: Partial<Prefs>) => setPrefs((old) => { const next = { ...old, ...p }; try { localStorage.setItem(PREFS, JSON.stringify(next)); } catch { /* optional */ } return next; });
  const [panel, setPanel] = useState<"" | "settings" | "toc" | "marks" | "translate">("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [flip, setFlip] = useState<{ page: number; way: string } | null>(null);
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");
  const [target, setTarget] = useState(book.language === "he" ? "en" : "he");
  const [tr, setTr] = useState<Translation | null>(null);
  const [showTranslated, setShowTranslated] = useState(false);
  const shell = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipedAt = useRef(0);
  const restored = useRef(false);
  const alive = useRef(true);
  const turning = useRef(false);
  const stop = useRef(false);
  useEffect(() => { alive.current = true; return () => { alive.current = false; stop.current = true; }; }, []);

  // ---- Translation: chapter by chapter, saved on the server so nobody repeats finished parts ----
  const translatedChapters = useMemo(() => {
    if (!tr) return {} as Record<number, BookChapter>;
    const out: Record<number, BookChapter> = {};
    tr.plan.forEach((n, c) => {
      const parts = Array.from({ length: n }, (_, s) => tr.parts[`${c}:${s}`]);
      if (parts.some((p) => p === undefined) || !original[c]) return;
      let html = parts.join(""); let title = original[c].title;
      const m = original[c].title ? html.match(/^\s*<h2[^>]*>([\s\S]*?)<\/h2>/) : null;
      if (m) { title = stripTags(m[1]) || title; html = html.slice(m[0].length); }
      out[c] = { id: original[c].id, title, html };
    });
    return out;
  }, [tr, original]);
  const translating = showTranslated && !!tr;
  const chapters = useMemo(() => translating ? original.map((c, i) => translatedChapters[i] || c) : original, [translating, original, translatedChapters]);
  const dirOf = (chapter: number) => translating && translatedChapters[chapter] ? languageDir(tr!.lang) : languageDir(book.language);

  const translate = useCallback(async (lang: string) => {
    stop.current = false;
    setTr({ lang, running: true, total: 0, parts: {}, failed: [], plan: [], error: "" });
    try {
      const status = await booksApi<{ plan: number[]; saved: { chapter: number; segment: number; content: string }[] }>(code, "translationStatus", { bookKey: book.key, language: lang });
      const parts: Record<string, string> = {};
      status.saved.forEach((s) => { parts[`${s.chapter}:${s.segment}`] = s.content; });
      const todo: [number, number][] = [];
      status.plan.forEach((n, c) => { for (let s = 0; s < n; s++) if (!(`${c}:${s}` in parts)) todo.push([c, s]); });
      const total = status.plan.reduce((a, b) => a + b, 0);
      if (!alive.current) return;
      setTr({ lang, running: todo.length > 0, total, parts: { ...parts }, failed: [], plan: status.plan, error: "" });
      setShowTranslated(true);
      const worker = async () => {
        for (let job = todo.shift(); job && !stop.current; job = todo.shift()) {
          const [chapter, segment] = job; const key = `${chapter}:${segment}`;
          try {
            const res = await booksApi<{ content: string }>(code, "translateSegment", { bookKey: book.key, language: lang, chapter, segment });
            if (alive.current) setTr((old) => old && old.lang === lang ? { ...old, parts: { ...old.parts, [key]: res.content } } : old);
          } catch (e) {
            if (e instanceof BooksApiError && [401, 402, 403, 429].includes(e.status || 0)) stop.current = true;
            if (alive.current) setTr((old) => old && old.lang === lang ? { ...old, failed: [...old.failed, key], error: (e as Error).message } : old);
          }
        }
      };
      await worker();
      if (alive.current) setTr((old) => old && old.lang === lang ? { ...old, running: false } : old);
    } catch (e) {
      if (alive.current) setTr({ lang, running: false, total: 0, parts: {}, failed: [], plan: [], error: (e as Error).message });
    }
  }, [book.key, code]);

  // ---- Pages ----
  const pages = useMemo(() => paginate(chapters, pageBudget(prefs.size, prefs.width, prefs.line)), [chapters, prefs.size, prefs.width, prefs.line]);
  const current = pages[Math.min(page, Math.max(0, pages.length - 1))];
  const anchor = useRef({ chapter: 0, block: 0 });
  if (current) anchor.current = { chapter: current.chapter, block: current.firstBlock };
  // Changing text size or language keeps the reader at the same place in the book.
  useEffect(() => {
    if (!pages.length) return;
    if (!restored.current) {
      restored.current = true;
      const pos = state?.position;
      if (pos && typeof pos.chapter === "number") { setPage(pageForPosition(pages, pos.chapter, pos.block || 0)); return; }
    }
    setPage(pageForPosition(pages, anchor.current.chapter, anchor.current.block));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages]);
  const dir = current ? dirOf(current.chapter) : languageDir(book.language);
  const save = useRef(onSave); save.current = onSave;
  const maxPage = useRef(state?.pages_read || 0);
  useEffect(() => {
    if (!current || !save.current || !restored.current || previewChapters) return;
    maxPage.current = Math.max(maxPage.current, page + 1);
    save.current?.({ position: { chapter: current.chapter, block: current.firstBlock }, progress: (page + 1) / pages.length, pagesRead: maxPage.current });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, current?.chapter, current?.firstBlock, pages.length]);

  const turn = useCallback((n: number) => {
    if (turning.current || n < 0 || n >= pages.length || n === page) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefs.animate && !reduce && Math.abs(n - page) === 1) { turning.current = true; setFlip({ page, way: `flip-${n > page ? "next" : "prev"}-${dir}` }); }
    setSelected(""); setPage(n);
    if ((shell.current?.getBoundingClientRect().top ?? 0) < 0) shell.current?.scrollIntoView({ block: "start" });
  }, [flip, pages.length, page, prefs.animate, dir]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (/INPUT|SELECT|TEXTAREA/.test(t.tagName) || t.isContentEditable) return;
      if (e.key === "ArrowLeft") { e.preventDefault(); turn(page + (dir === "rtl" ? 1 : -1)); }
      if (e.key === "ArrowRight") { e.preventDefault(); turn(page + (dir === "rtl" ? -1 : 1)); }
    };
    document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key);
  }, [page, dir, turn]);

  // ---- Bookmarks and highlights (kept on this device) ----
  const bookmarks: Mark[] = state?.bookmarks || [];
  const highlights: Highlight[] = state?.highlights || [];
  const pageOf = (chapter: number, block: number) => pageForPosition(pages, chapter, block);
  const hereMark = bookmarks.find((b) => pageOf(b.chapter, b.block) === page);
  const toggleBookmark = () => {
    if (!current || !onSave) return;
    playSound("click");
    onSave({ bookmarks: hereMark ? bookmarks.filter((b) => b.id !== hereMark.id) : [...bookmarks, { id: uid(), chapter: current.chapter, block: current.firstBlock, label: `${chapters[current.chapter]?.title || ""} · עמוד ${page + 1}`, createdAt: new Date().toISOString() }] });
  };
  const addHighlight = (color: string) => {
    if (!current || !onSave || !selected) return;
    onSave({ highlights: [...highlights, { id: uid(), chapter: current.chapter, block: current.firstBlock, text: selected, color, note: note.trim(), createdAt: new Date().toISOString() }] });
    setSelected(""); setNote(""); window.getSelection()?.removeAllRanges();
  };
  const goHighlight = (h: Highlight) => {
    const probe = h.text.slice(0, 40);
    const hit = pages.findIndex((p) => p.chapter === h.chapter && stripTags(p.html).includes(probe));
    turn(hit >= 0 ? hit : pageOf(h.chapter, h.block)); setPanel("");
  };
  const readSelection = () => {
    const s = window.getSelection(); const text = s?.toString().replace(/\s+/g, " ").trim() || "";
    setSelected(onSave && !translating && text.length >= 2 && text.length <= 600 && s?.anchorNode && shell.current?.querySelector(".book-text")?.contains(s.anchorNode) ? text : "");
  };

  const matches = useMemo(() => search.trim().length > 1 ? pages.map((p, i) => ({ p, i, text: stripTags(p.html) })).filter(({ text }) => text.toLowerCase().includes(search.toLowerCase())).slice(0, 50) : [], [search, pages]);
  const paper = (index: number, live: boolean) => {
    const p = pages[index];
    if (!p) return null;
    const html = sanitizeBookHtml(p.html);
    const hl = live && !translating ? highlights.filter((h) => h.chapter === p.chapter) : [];
    return <div className={`reader-surface reader-${prefs.theme} book-page min-h-[480px] px-7 py-10 sm:px-14 sm:py-14`} dir={dirOf(p.chapter)} style={{ fontSize: prefs.size, lineHeight: prefs.line, fontFamily: prefs.font }}>
      {live && hereMark && <span className="bookmark-ribbon absolute end-6 top-0 h-12 w-6 bg-primary" style={{ clipPath: "polygon(0 0,100% 0,100% 100%,50% 78%,0 100%)" }} aria-hidden />}
      {p.chapterStart && <header className="mb-8 text-center"><p className="text-xs opacity-60">{book.title}</p><h2 className="mt-2 text-2xl font-bold">{chapters[p.chapter]?.title}</h2><span className="mt-4 inline-block opacity-40" aria-hidden>✦</span></header>}
      <div className="book-text" dangerouslySetInnerHTML={{ __html: hl.length ? markHighlights(html, hl) : html }} />
      <p className="mt-10 text-center text-xs opacity-45">{index + 1}</p>
    </div>;
  };
  const done = tr ? Object.keys(tr.parts).length : 0;
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 1100px)").matches);
  useEffect(() => { const m = window.matchMedia("(min-width: 1100px)"); const update = () => setDesktop(m.matches); m.addEventListener("change", update); return () => m.removeEventListener("change", update); }, []);
  const spread = desktop && prefs.width === "wide";
  const widthClass = prefs.width === "narrow" ? "max-w-xl" : prefs.width === "wide" ? "max-w-4xl" : "max-w-2xl";
  const field = "mt-2 w-full rounded-lg border border-border bg-card p-2";
  const toggle = (p: typeof panel) => setPanel((old) => old === p ? "" : p);
  const last = pages.length > 0 && page === pages.length - 1;

  return <div ref={shell} className="book-open space-y-4 bg-background p-2 sm:p-4 [&:fullscreen]:overflow-y-auto" dir="rtl">
    <header className="surface-panel flex flex-wrap items-center justify-between gap-2 p-3">
      <Button variant="ghost" onClick={onClose} className="gap-2"><ArrowRight className="h-4 w-4" />{previewChapters ? "חזרה לעריכה" : "לספרייה"}</Button>
      <div className="min-w-0 flex-1 text-center"><h2 className="truncate text-base font-bold">{book.title}</h2><p className="text-xs text-muted-foreground">{book.author}{translating && ` · תרגום ל${languageLabel(tr!.lang)}`}</p></div>
      <div className="flex gap-1">
        {onSave && !previewChapters && <Button variant="ghost" size="icon" aria-label={hereMark ? "הסרת סימנייה" : "הוספת סימנייה"} aria-pressed={!!hereMark} onClick={toggleBookmark}>{hereMark ? <BookmarkCheck className="text-primary" /> : <Bookmark />}</Button>}
        <Button variant="ghost" size="icon" aria-label="תוכן עניינים וחיפוש" onClick={() => toggle("toc")}><List /></Button>
        {onSave && !previewChapters && <Button variant="ghost" size="icon" aria-label="סימניות והדגשות" onClick={() => toggle("marks")}><Highlighter /></Button>}
        {book.translatable && !previewChapters && <Button variant="ghost" size="icon" aria-label="תרגום הספר" onClick={() => toggle("translate")}><Languages /></Button>}
        <Button variant="ghost" size="icon" aria-label="הגדרות קריאה" onClick={() => toggle("settings")}><Settings2 /></Button>
        <Button variant="ghost" size="icon" aria-label="מסך מלא לקריאה" onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void shell.current?.requestFullscreen?.().catch(() => {}); }}><Maximize /></Button>
      </div>
    </header>

    {panel === "settings" && <section className="surface-panel grid gap-4 p-4 sm:grid-cols-3" aria-label="הגדרות קריאה">
      <label className="text-sm">גודל כתב: {prefs.size}<input className="mt-2 w-full accent-primary" aria-label="גודל כתב" type="range" min="14" max="28" value={prefs.size} onChange={(e) => set({ size: +e.target.value })} /></label>
      <label className="text-sm">מרווח שורות: {prefs.line}<input className="mt-2 w-full accent-primary" aria-label="מרווח שורות" type="range" min="1.3" max="2.2" step="0.1" value={prefs.line} onChange={(e) => set({ line: +e.target.value })} /></label>
      <label className="text-sm">רוחב קריאה<select className={field} aria-label="רוחב קריאה" value={prefs.width} onChange={(e) => set({ width: e.target.value as Prefs["width"] })}><option value="narrow">צר</option><option value="normal">רגיל</option><option value="wide">רחב</option></select></label>
      <label className="text-sm">גופן<select className={field} aria-label="גופן קריאה" value={prefs.font} onChange={(e) => set({ font: e.target.value })}>{BOOK_FONTS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}</select></label>
      <label className="text-sm">ערכת קריאה<select className={field} aria-label="ערכת קריאה" value={prefs.theme} onChange={(e) => set({ theme: e.target.value })}>{READER_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={prefs.animate} onChange={(e) => set({ animate: e.target.checked })} />אנימציית דפדוף</label>
    </section>}

    {panel === "toc" && <section className="surface-panel space-y-3 p-4" aria-label="פרקי הספר">
      <div className="flex items-center gap-2"><Search className="h-4 w-4" /><Input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="חיפוש בתוך הספר" placeholder="חיפוש בתוך הספר" /></div>
      <div className="max-h-64 space-y-1 overflow-y-auto">
        {search.trim().length > 1 ? matches.map(({ p, i, text }) => { const at = text.toLowerCase().indexOf(search.toLowerCase()); return <Button key={i} variant="ghost" className="h-auto w-full justify-start whitespace-normal text-start" onClick={() => { turn(i); setPanel(""); }}><span><b>עמוד {i + 1}</b> · {chapters[p.chapter]?.title}<br /><span className="text-xs text-muted-foreground">…{text.slice(Math.max(0, at - 30), at + 60)}…</span></span></Button>; })
          : chapters.map((c, i) => <Button key={c.id + i} variant="ghost" className={`w-full justify-start ${current?.chapter === i ? "text-primary" : ""}`} onClick={() => { turn(pages.findIndex((p) => p.chapter === i)); setPanel(""); }}>{c.title}</Button>)}
        {search.trim().length > 1 && !matches.length && <p className="p-2 text-sm text-muted-foreground">לא נמצאו קטעים</p>}
      </div>
    </section>}

    {panel === "marks" && <section className="surface-panel grid gap-4 p-4 sm:grid-cols-2" aria-label="סימניות והדגשות">
      <div><h3 className="mb-2 font-bold">סימניות</h3>{bookmarks.length ? bookmarks.map((b) => <div key={b.id} className="flex items-center gap-1"><Button variant="ghost" className="flex-1 justify-start" onClick={() => { turn(pageOf(b.chapter, b.block)); setPanel(""); }}><Bookmark className="h-4 w-4 text-primary" />{b.label}</Button><Button variant="ghost" size="icon" aria-label="מחיקת סימנייה" onClick={() => onSave?.({ bookmarks: bookmarks.filter((x) => x.id !== b.id) })}><Trash2 className="h-4 w-4" /></Button></div>) : <p className="text-sm text-muted-foreground">עוד אין סימניות. לחצו על סמל הסימנייה בעמוד שתרצו לזכור.</p>}</div>
      <div><h3 className="mb-2 font-bold">הדגשות והערות</h3>{highlights.length ? <div className="max-h-72 space-y-2 overflow-y-auto">{highlights.map((h) => <div key={h.id} className="rounded-lg border border-border p-2 text-sm">
        <button className="text-start" onClick={() => goHighlight(h)}><span className="rounded px-1 text-background" style={{ backgroundColor: h.color }}>{h.text.slice(0, 140)}</span></button>
        <div className="mt-1 flex gap-1"><Input aria-label="הערה אישית" defaultValue={h.note} placeholder="הערה אישית" onBlur={(e) => e.target.value !== h.note && onSave?.({ highlights: highlights.map((x) => x.id === h.id ? { ...x, note: e.target.value.slice(0, 2000) } : x) })} /><Button variant="ghost" size="icon" aria-label="מחיקת הדגשה" onClick={() => onSave?.({ highlights: highlights.filter((x) => x.id !== h.id) })}><Trash2 className="h-4 w-4" /></Button></div>
      </div>)}</div> : <p className="text-sm text-muted-foreground">סמנו טקסט בעמוד כדי להדגיש אותו ולהוסיף הערה.</p>}</div>
      <p className="text-xs text-muted-foreground sm:col-span-2">הסימניות וההערות פרטיות ונשמרות בחשבון שלכם.</p>
    </section>}

    {panel === "translate" && <section className="surface-panel space-y-3 p-4" aria-label="תרגום הספר">
      <div className="flex flex-wrap items-end gap-2">
        <label className="text-sm">שפת היעד<select aria-label="שפת התרגום" className={`${field} min-w-44`} value={target} onChange={(e) => setTarget(e.target.value)} disabled={tr?.running}>{LANGUAGES.filter((l) => l.id !== book.language).map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
        <Button onClick={() => translate(target)} disabled={tr?.running} className="gap-2">{tr?.running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Languages className="h-4 w-4" />}תרגום כל הספר</Button>
        {tr?.running && <Button variant="outline" onClick={() => { stop.current = true; }}>עצירה</Button>}
        {tr && done > 0 && <Button variant="outline" onClick={() => setShowTranslated((v) => !v)}>{showTranslated ? "הצגת המקור" : `הצגת התרגום (${languageLabel(tr.lang)})`}</Button>}
      </div>
      {tr && tr.total > 0 && <div role="status"><div className="h-2 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${(done / tr.total) * 100}%` }} /></div>
        <p className="mt-1 text-xs text-muted-foreground">{done} מתוך {tr.total} קטעים תורגמו ל{languageLabel(tr.lang)}{tr.running ? "…" : done === tr.total ? " · התרגום הושלם ונשמר" : ""}. פרקים שתורגמו במלואם מוצגים בתרגום; השאר במקור.</p></div>}
      {tr && !tr.running && (tr.failed.length > 0 || (tr.error && !tr.total)) && <p role="alert" className="text-sm text-destructive">{tr.failed.length ? `${tr.failed.length} קטעים לא תורגמו. ` : ""}{tr.error} <Button variant="outline" size="sm" className="ms-2 gap-1" onClick={() => translate(tr.lang)}><RotateCcw className="h-3.5 w-3.5" />ניסיון חוזר</Button></p>}
      <p className="text-xs text-muted-foreground">התרגום נעשה בבינה מלאכותית, פרק אחר פרק, ונשמר כדי שלא יהיה צורך לחזור עליו. ניתן לתרגם רק ספרים בנחלת הכלל, ספרי מקור של סקולטרייד וספרים שכתבתם.</p>
    </section>}

    {q.isLoading && !previewChapters && <div role="status" className="surface-panel p-12 text-center"><BookOpen className="mx-auto mb-4 h-10 w-10 animate-pulse text-primary" />טוען את הספר…</div>}
    {q.error && <div role="alert" className="surface-panel p-8 text-center"><p>{(q.error as Error).message}</p><Button onClick={() => q.refetch()} className="mt-4">נסו שוב</Button></div>}
    {!q.isLoading && !q.error && !pages.length && <div className="surface-panel p-10 text-center text-muted-foreground">בספר הזה עדיין אין טקסט.</div>}

    {current && <>
      <div className={`relative mx-auto ${spread ? "reader-spread" : widthClass}`} style={{ perspective: "1800px" }}
        onMouseUp={readSelection} onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={(e) => { const t = touch.current; touch.current = null; readSelection(); if (!t) return; const dx = e.changedTouches[0].clientX - t.x; const dy = e.changedTouches[0].clientY - t.y; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5 && !window.getSelection()?.toString()) { swipedAt.current = Date.now(); turn(page + (dx > 0 ? 1 : -1) * (dir === "rtl" ? 1 : -1)); } }}
        onClick={(e) => {
          if (Date.now() - swipedAt.current < 500 || window.getSelection()?.toString() || (e.target as HTMLElement).closest("a,mark,button")) return;
          const box = e.currentTarget.getBoundingClientRect(); const x = (e.clientX - box.left) / box.width;
          if (x < 0.22) turn(page + (dir === "rtl" ? 1 : -1)); else if (x > 0.78) turn(page + (dir === "rtl" ? -1 : 1));
        }}>
        <div className="relative" data-testid="book-page">{paper(page, true)}
        {flip && <PageTurn way={flip.way} onEnd={() => { turning.current = false; setFlip(null); }}>{paper(flip.page, false)}</PageTurn>}</div>
        {spread && <div aria-label="העמוד הבא בתצוגה כפולה">{paper(page + 1, false)}</div>}
      </div>
      {selected && <div className="surface-panel sticky bottom-2 z-10 mx-auto flex max-w-2xl flex-wrap items-center gap-2 p-3" role="group" aria-label="הדגשת הטקסט שנבחר">
        <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="הערה פרטית (לא חובה)" aria-label="הערה פרטית" className="min-w-40 flex-1" />
        {MARKER_COLORS.map((c) => <button key={c.id} type="button" aria-label={`הדגשה ב${c.label}`} title={c.label} onClick={() => addHighlight(c.id)} className="h-8 w-8 rounded-full border-2 border-border" style={{ backgroundColor: c.id }} />)}
        <Button variant="ghost" size="icon" aria-label="ביטול" onClick={() => { setSelected(""); window.getSelection()?.removeAllRanges(); }}><X /></Button>
      </div>}
      <footer className={`mx-auto space-y-3 ${widthClass}`}>
        {last && onSave && !previewChapters && state?.status !== "finished" && <div className="surface-panel flex flex-wrap items-center justify-center gap-3 p-4 text-center"><PartyPopper className="h-5 w-5 text-primary" /><span>הגעתם לעמוד האחרון!</span><Button onClick={() => { playSound("success"); onSave({ status: "finished" }); }}>סיימתי את הספר</Button></div>}
        <div className="flex items-center justify-between gap-2">
          <Button variant="outline" disabled={page === 0 || !!flip} onClick={() => turn(page - 1)}><ChevronRight className="h-4 w-4" />הקודם</Button>
          <label className="flex items-center gap-1 text-sm"><span>עמוד</span><input aria-label="מספר עמוד" type="number" min="1" max={pages.length} value={page + 1} onChange={(e) => { const n = +e.target.value; if (n >= 1 && n <= pages.length) turn(n - 1); }} className="w-16 rounded-lg border border-border bg-card p-1 text-center" /><span>מתוך {pages.length}</span></label>
          <Button variant="outline" disabled={page >= pages.length - 1 || !!flip} onClick={() => turn(page + 1)}>הבא<ChevronLeft className="h-4 w-4" /></Button>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary transition-[width] duration-500" style={{ width: `${((page + 1) / pages.length) * 100}%` }} /></div>
        <p className="text-center text-xs text-muted-foreground">{Math.round(((page + 1) / pages.length) * 100)}% · {chapters[current.chapter]?.title} · {last ? "סוף הספר" : `כ־${Math.max(1, Math.ceil(pages.slice(page + 1).reduce((s, p) => s + p.words, 0) / 160))} דקות קריאה נותרו`}</p>
      </footer>
    </>}
  </div>;
}
