import { useEffect, useRef, useState } from "react";
import { AlignCenter, AlignLeft, AlignRight, Bold, ChevronDown, ChevronUp, Copy, Eye, Highlighter, ImagePlus, Italic, List, ListOrdered, Loader2, Plus, Quote, Send, Strikethrough, Trash2, Underline } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { booksApi } from "@/lib/books/api";
import { imageToDataUrl } from "@/lib/books/image";
import type { StudioDraft } from "@/lib/books/drafts";
import { playSound } from "@/lib/sounds";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AGE_GROUPS, GENRES, LANGUAGES, languageDir, type LibraryBook } from "@/lib/books/catalog";
import { BOOK_FONTS, COVER_STYLES, MARKER_COLORS, TEXT_COLORS, countWords, sanitizeBookHtml, stripTags, type BookChapter } from "@/lib/books/format";
import { BookCover } from "./BookCover";

const fresh = (n: number): BookChapter => ({ id: crypto.randomUUID(), title: `פרק ${n}`, html: "" });
interface StudioProps { code: string; userName: string; draft: StudioDraft; onChange: (d: StudioDraft) => void; onPreview: (book: LibraryBook, chapters: BookChapter[]) => void; onPublished: (draftId: string) => void }
/** Mount with key={draft.id}: the studio edits one draft and reports every change for saving on this device. */
export function BookStudio({ code, userName, draft, onChange, onPreview, onPublished }: StudioProps) {
  const { toast } = useToast();
  const [title, setTitle] = useState(draft.title);
  const [author, setAuthor] = useState(draft.author || userName);
  const [description, setDescription] = useState(draft.description);
  const [genre, setGenre] = useState(draft.genre);
  const [language, setLanguage] = useState(draft.language);
  const [age, setAge] = useState(draft.age);
  const [font, setFont] = useState(draft.font);
  const [cover, setCover] = useState(draft.cover);
  const [coverUrl, setCoverUrl] = useState(draft.coverUrl || "");
  const [isPublic, setIsPublic] = useState(draft.isPublic);
  const [busy, setBusy] = useState("");
  const [savedAt, setSavedAt] = useState(draft.savedAt);
  const coverInput = useRef<HTMLInputElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [chapters, setChapters] = useState<BookChapter[]>(() => draft.chapters.length ? draft.chapters : [fresh(1)]);
  const [active, setActive] = useState(0);
  const [color, setColor] = useState(TEXT_COLORS[2].id);
  const [marker, setMarker] = useState(MARKER_COLORS[0].id);
    const editor = useRef<HTMLDivElement>(null);
  const selection = useRef<Range | null>(null);
  const report = useRef(onChange); report.current = onChange;
  const first = useRef(true);
  // Autosave: every change is written to this device shortly after typing stops, and again when leaving.
  const latest = useRef<StudioDraft>(draft);
  useEffect(() => {
    latest.current = { ...draft, title, author, description, genre, language, age, font, cover, coverUrl: coverUrl || undefined, isPublic, chapters, savedAt: Date.now() };
    if (first.current) { first.current = false; return; }
    const t = setTimeout(() => { report.current(latest.current); setSavedAt(latest.current.savedAt); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, author, description, genre, language, age, font, cover, coverUrl, isPublic, chapters]);
  useEffect(() => () => { if (!first.current) report.current(latest.current); }, []);
  const upload = async (file: File | undefined, max: number) => {
    if (!file) return "";
    const { url } = await booksApi<{ url: string }>(code, "uploadImage", { dataUrl: await imageToDataUrl(file, max) });
    return url;
  };
  const publish = async () => {
    setBusy("publish");
    try {
      const clean = chapters.map(c => ({ ...c, html: sanitizeBookHtml(c.html) }));
      await booksApi(code, "saveBook", { id: draft.bookId, status: "published", is_public: isPublic, title, author_name: author, description, genre, language, age_group: age, font, cover_style: cover, cover_url: coverUrl, chapters: clean });
      playSound("success");
      toast({ title: draft.bookId ? "הספר עודכן" : "הספר פורסם!", description: isPublic ? "כל התלמידים יכולים לקרוא אותו בספרייה" : "הספר פרטי ומופיע רק במדף שלך" });
      onPublished(draft.id);
    } catch (e) { toast({ title: "הפרסום לא הצליח", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(""); }
  };
  useEffect(() => { if (editor.current) editor.current.innerHTML = chapters[active]?.html || ""; selection.current = null; }, [active]);
  const capture = () => { const s = window.getSelection(); if (s?.rangeCount && editor.current?.contains(s.anchorNode)) selection.current = s.getRangeAt(0).cloneRange(); };
  const restore = () => { editor.current?.focus(); if (selection.current) { const s = window.getSelection(); s?.removeAllRanges(); try { s?.addRange(selection.current); } catch { selection.current = null; } } };
  const save = () => { if (editor.current) { const html = editor.current.innerHTML; setChapters(cs => cs.map((c, i) => i === active ? { ...c, html } : c)); capture(); } };
  const cmd = (command: string, value?: string) => { restore(); document.execCommand("styleWithCSS", false, "true"); document.execCommand(command, false, value); save(); };
  const insert = (html: string) => cmd("insertHTML", html);
  const blockStyle = (prop: "lineHeight" | "marginBottom", value: string) => {
    restore();
    let node = window.getSelection()?.anchorNode as Node | null;
    while (node && node.parentNode !== editor.current) node = node.parentNode;
    if (!node) return;
    if (node.nodeType === 3) { document.execCommand("formatBlock", false, "p"); node = window.getSelection()?.anchorNode || null; while (node && node.parentNode !== editor.current) node = node.parentNode; }
    if (node instanceof HTMLElement) { node.style[prop] = value; save(); }
  };
  const move = (i: number, delta: number) => { const j = i + delta; if (j < 0 || j >= chapters.length) return; const next = [...chapters]; [next[i], next[j]] = [next[j], next[i]]; setChapters(next); setActive(j); };
  const remove = (i: number) => { if (chapters.length === 1) return; if (!window.confirm("למחוק את הפרק? התוכן לא יישמר.")) return; setChapters(cs => cs.filter((_, j) => j !== i)); setActive(Math.max(0, active >= i ? active - 1 : active)); };
  const book: LibraryBook = { key: "draft:preview", title: title || "הספר שלי", author: author || userName, description, genres: [genre], language, ages: age, availability: "full", source: "community", coverStyle: cover, coverUrl: coverUrl || undefined, translatable: false };
  const allWords = countWords(chapters.map(c => stripTags(c.html)).join(" "));
  const tool = (label: string, command: string, Icon: typeof Bold, value?: string) => <Button key={label} type="button" variant="ghost" size="icon" aria-label={label} title={label} onMouseDown={e => e.preventDefault()} onClick={() => cmd(command, value)}><Icon className="h-4 w-4" /></Button>;
  const selStyle = "rounded-lg border border-border bg-card px-2 py-2 text-xs";
  return <section className="space-y-5" aria-label="סטודיו לכתיבה">
    <div className="surface-panel flex flex-wrap items-center justify-between gap-3 p-5"><div><h2 className="text-2xl font-bold">הסיפור הבא מתחיל כאן</h2><p className="mt-1 text-sm text-muted-foreground">פרקים, צבעים ודמיון. כתבו ספר משלכם.</p></div><div className="flex flex-wrap items-center gap-2"><div className="flex overflow-hidden rounded-xl border border-border text-sm" role="group" aria-label="מי יכול לקרוא"><button type="button" aria-pressed={isPublic} onClick={() => setIsPublic(true)} className={`px-3 py-2 ${isPublic ? "bg-primary text-primary-foreground" : ""}`}>ציבורי</button><button type="button" aria-pressed={!isPublic} onClick={() => setIsPublic(false)} className={`px-3 py-2 ${!isPublic ? "bg-primary text-primary-foreground" : ""}`}>פרטי</button></div><Button variant="outline" className="gap-2" onClick={() => onPreview(book, chapters.map(c => ({ ...c, html: sanitizeBookHtml(c.html) })))}><Eye className="h-4 w-4" />תצוגה מקדימה</Button><Button className="gap-2" disabled={!!busy} onClick={publish}>{busy === "publish" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{draft.bookId ? "עדכון הספר" : "פרסום הספר"}</Button></div></div>
    <p role="note" className="rounded-xl border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">הטיוטה נשמרת אוטומטית במכשיר הזה בזמן הכתיבה. כדי שהספר יופיע בכל מכשיר ובספרייה, פרסמו אותו (אפשר גם כספר פרטי).</p>
    <div className="grid gap-5 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="surface-panel space-y-4 p-4">
        <div className="mx-auto w-32"><BookCover book={book} /></div>
        <div className="flex flex-wrap justify-center gap-2"><input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label="קובץ תמונת כריכה" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; setBusy("cover"); try { const u = await upload(f, 900); if (u) setCoverUrl(u); } catch (err) { toast({ title: "העלאת הכריכה נכשלה", description: (err as Error).message, variant: "destructive" }); } finally { setBusy(""); } }} /><Button size="sm" variant="outline" disabled={!!busy} onClick={() => coverInput.current?.click()}>{busy === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}העלאת כריכה</Button>{coverUrl && <Button size="sm" variant="ghost" onClick={() => setCoverUrl("")}>כריכה מעוצבת</Button>}</div>
        <label className="block text-xs text-muted-foreground">שם הספר<Input aria-label="שם הספר" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} className="mt-1" /></label>
        <label className="block text-xs text-muted-foreground">שם המחבר או שם עט<Input aria-label="שם המחבר או שם עט" value={author} onChange={e => setAuthor(e.target.value)} maxLength={60} className="mt-1" /></label>
        <label className="block text-xs text-muted-foreground">תיאור<textarea aria-label="תיאור הספר" value={description} onChange={e => setDescription(e.target.value)} maxLength={600} className="mt-1 min-h-20 w-full rounded-lg border border-border bg-background p-2 text-sm" /></label>
        <label className="block text-xs text-muted-foreground">ז׳אנר<select aria-label="ז׳אנר הספר" className={`${selStyle} mt-1 w-full`} value={genre} onChange={e => setGenre(e.target.value)}>{GENRES.map(g => <option key={g.id} value={g.id}>{g.label}</option>)}</select></label>
        <label className="block text-xs text-muted-foreground">שפה<select aria-label="שפת הספר" className={`${selStyle} mt-1 w-full`} value={language} onChange={e => setLanguage(e.target.value)}>{LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}</select></label>
        <label className="block text-xs text-muted-foreground">גיל<select aria-label="גיל מומלץ" className={`${selStyle} mt-1 w-full`} value={age} onChange={e => setAge(e.target.value)}>{AGE_GROUPS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}</select></label>
        <fieldset><legend className="mb-2 text-xs text-muted-foreground">עיצוב כריכה</legend><div className="grid grid-cols-4 gap-2">{COVER_STYLES.map((c, i) => <button key={c} aria-label={`כריכה ${i + 1}`} aria-pressed={cover === c} onClick={() => setCover(c)} className={`h-9 rounded-lg border-2 ${cover === c ? "border-foreground" : "border-transparent"}`} style={{ background: `linear-gradient(135deg,hsl(var(--cover-${c})),hsl(var(--cover-${c}-2)))` }} />)}</div></fieldset>
      </aside>
      <div className="min-w-0 space-y-3">
        <div className="surface-panel flex flex-wrap gap-2 p-3">{chapters.map((c, i) => <div key={c.id} className={`flex items-center rounded-lg border ${i === active ? "border-primary bg-primary/10" : "border-border"}`}><button className="px-2 py-2 text-sm" onClick={() => setActive(i)}>{c.title}</button><button aria-label={`הקדמת פרק ${i + 1}`} onClick={() => move(i, -1)} disabled={i === 0} className="p-1 disabled:opacity-30"><ChevronUp className="h-3 w-3" /></button><button aria-label={`העברת פרק ${i + 1} למטה`} onClick={() => move(i, 1)} disabled={i === chapters.length - 1} className="p-1 disabled:opacity-30"><ChevronDown className="h-3 w-3" /></button><button aria-label={`שכפול פרק ${i + 1}`} className="p-1" onClick={() => { setChapters(cs => [...cs, { ...c, id: crypto.randomUUID(), title: `${c.title} — עותק` }]); setActive(chapters.length); }}><Copy className="h-3 w-3" /></button><button aria-label={`מחיקת פרק ${i + 1}`} className="p-1" onClick={() => remove(i)} disabled={chapters.length === 1}><Trash2 className="h-3 w-3" /></button></div>)}<Button variant="outline" size="sm" onClick={() => { setChapters(cs => [...cs, fresh(cs.length + 1)]); setActive(chapters.length); }}><Plus className="h-4 w-4" />פרק חדש</Button></div>
        <Input aria-label="שם הפרק" value={chapters[active]?.title || ""} onChange={e => setChapters(cs => cs.map((c, i) => i === active ? { ...c, title: e.target.value } : c))} />
        <div className="surface-panel overflow-hidden">
          <div className="flex flex-wrap items-center gap-1 border-b border-border p-2" role="toolbar" aria-label="עיצוב טקסט">
            {tool("מודגש", "bold", Bold)}{tool("נטוי", "italic", Italic)}{tool("קו תחתון", "underline", Underline)}{tool("קו חוצה", "strikeThrough", Strikethrough)}
            {tool("יישור לימין", "justifyRight", AlignRight)}{tool("יישור למרכז", "justifyCenter", AlignCenter)}{tool("יישור לשמאל", "justifyLeft", AlignLeft)}{tool("רשימת תבליטים", "insertUnorderedList", List)}{tool("רשימה ממוספרת", "insertOrderedList", ListOrdered)}{tool("ציטוט", "formatBlock", Quote, "blockquote")}
            <select aria-label="סגנון פסקה" className={selStyle} onChange={e => cmd("formatBlock", e.target.value)} defaultValue="p"><option value="p">פסקה</option><option value="h1">כותרת גדולה</option><option value="h2">כותרת</option><option value="h3">כותרת משנה</option></select>
            <select aria-label="גופן הכתיבה" className={selStyle} value={font} onChange={e => { setFont(e.target.value); cmd("fontName", e.target.value.replace(/'/g, "")); }}>{BOOK_FONTS.map(f => <option key={f.id} value={f.id} style={{ fontFamily: f.id }}>{f.label}</option>)}</select>
            <select aria-label="גודל הטקסט הנבחר" className={selStyle} defaultValue="3" onChange={e => cmd("fontSize", e.target.value)}><option value="2">קטן</option><option value="3">רגיל</option><option value="4">גדול</option><option value="5">גדול מאוד</option><option value="6">כותרת ענקית</option></select>
            <select aria-label="צבע טקסט" className={selStyle} value={color} onChange={e => setColor(e.target.value)}>{TEXT_COLORS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select><Button size="sm" variant="outline" onMouseDown={e => e.preventDefault()} onClick={() => cmd("foreColor", color)}>צבע לטקסט</Button>
            <select aria-label="צבע מרקר" className={selStyle} value={marker} onChange={e => setMarker(e.target.value)}>{MARKER_COLORS.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}</select><Button size="sm" variant="outline" onMouseDown={e => e.preventDefault()} onClick={() => cmd("hiliteColor", marker)}><Highlighter className="h-4 w-4" />מרקר</Button>
            <select aria-label="מרווח שורות בפסקה" className={selStyle} defaultValue="" onChange={e => { blockStyle("lineHeight", e.target.value); e.target.value = ""; }}><option value="" disabled>מרווח שורות</option><option value="1.4">צפוף</option><option value="1.8">רגיל</option><option value="2.3">מרווח</option></select>
            <select aria-label="רווח אחרי פסקה" className={selStyle} defaultValue="" onChange={e => { blockStyle("marginBottom", e.target.value); e.target.value = ""; }}><option value="" disabled>רווח פסקה</option><option value="0.3em">קטן</option><option value="0.85em">רגיל</option><option value="1.8em">גדול</option></select>
            <Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => { cmd("removeFormat"); cmd("hiliteColor", "transparent"); }}>ניקוי עיצוב</Button>
            <Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => cmd("indent")}>הזחה פנימה</Button><Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => cmd("outdent")}>הזחה החוצה</Button>
            <Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => { const url = window.prompt("כתובת קישור (https://)"); if (url && /^https?:\/\//i.test(url)) cmd("createLink", url); }}>קישור</Button>
            <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" aria-label="קובץ איור" onChange={async e => { const f = e.target.files?.[0]; e.target.value = ""; setBusy("image"); try { const u = await upload(f, 1200); if (u) insert(`<img src="${u}" alt="איור"><p><br></p>`); } catch (err) { toast({ title: "העלאת האיור נכשלה", description: (err as Error).message, variant: "destructive" }); } finally { setBusy(""); } }} /><Button variant="ghost" size="sm" disabled={!!busy} onMouseDown={e => e.preventDefault()} onClick={() => { capture(); imageInput.current?.click(); }}>{busy === "image" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}איור</Button>
            <Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => insert('<hr data-page-break="true"><p><br></p>')}>מעבר עמוד</Button><Button variant="ghost" size="sm" onMouseDown={e => e.preventDefault()} onClick={() => insert('<hr class="book-separator"><p><br></p>')}>מפריד</Button>
          </div>
          <div ref={editor} role="textbox" aria-label="תוכן הפרק" aria-multiline="true" contentEditable suppressContentEditableWarning className="book-text editor-surface min-h-[450px] p-6 text-lg" dir={languageDir(language)} style={{ fontFamily: font, lineHeight: 1.8 }} onInput={save} onMouseUp={capture} onKeyUp={capture} onPaste={e => { e.preventDefault(); insert(sanitizeBookHtml(e.clipboardData.getData("text/html") || e.clipboardData.getData("text/plain").replace(/</g, "&lt;").replace(/\n/g, "<br>"))); }} data-placeholder="התחילו לכתוב…" />
          <div className="flex justify-between border-t border-border px-4 py-2 text-xs text-muted-foreground"><span>{allWords} מילים · {chapters.length} פרקים</span><span role="status">{savedAt ? `נשמר במכשיר ${new Date(savedAt).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}` : "טיוטה חדשה"}</span></div>
        </div>
        <p className="text-sm text-muted-foreground" style={{ fontFamily: font }}>תצוגת הגופן: הסיפור שלי מתחיל כאן · Once upon a time</p>
      </div>
    </div>
  </section>;
}
