import { useState } from "react";
import { BookOpen, ArrowRight, Clock, Globe2, LibraryBig, LockKeyhole, PenLine, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { genreLabel, languageLabel, type LibraryBook } from "@/lib/books/catalog";
import type { BookChapter } from "@/lib/books/format";
import { newDraft, type StudioDraft } from "@/lib/books/drafts";
import { BookCover } from "./BookCover";
import { BookReader } from "./BookReader";
import { BookStudio } from "./BookStudio";
import { LibraryHome } from "./LibraryHome";
import { useLibrary } from "./libraryData";

export function BooksTab({ userCode, userName }: { userCode: string; userName: string }) {
  const library = useLibrary(userCode);
  const [opened, setOpened] = useState<LibraryBook | null>(null);
  const [reader, setReader] = useState<{ book: LibraryBook; preview?: BookChapter[] } | null>(null);
  const [draft, setDraft] = useState<StudioDraft>(() => newDraft(userName));
  const [tab, setTab] = useState("library");
  if (reader) return <BookReader book={reader.book} code={userCode} previewChapters={reader.preview} onClose={() => { setReader(null); if (reader.preview) setTab("write"); }} />;
  if (opened) return <section className="book-open space-y-6" dir="rtl">
    <Button variant="ghost" onClick={() => setOpened(null)} className="gap-2"><ArrowRight className="h-4 w-4" />לספרייה</Button>
    <div className="surface-panel flex flex-col items-center gap-8 p-6 sm:flex-row sm:items-start sm:p-10">
      <div className="w-44 shrink-0 sm:w-52"><BookCover book={opened} size="lg" /></div>
      <div className="flex-1 space-y-4"><p className="section-eyebrow">{opened.source === "original" ? "סיפור מקורי של סקולטרייד" : opened.availability === "full" ? "זמין לקריאה מלאה" : "רשומת קטלוג · הספר המלא אינו זמין כאן"}</p><h2 className="text-3xl font-extrabold">{opened.title}</h2><p className="text-muted-foreground">{opened.author}</p><p className="leading-relaxed">{opened.description}</p>
        <div className="flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-secondary px-3 py-1">גיל {opened.ages}</span><span className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1"><Globe2 className="h-3 w-3" />{languageLabel(opened.language)}</span>{opened.genres.map(g => <span key={g} className="rounded-full bg-secondary px-3 py-1">{genreLabel(g)}</span>)}{opened.minutes && <span className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1"><Clock className="h-3 w-3" />כ־{opened.minutes} דקות</span>}</div>
        {opened.ageNote && <p className="text-sm text-muted-foreground">{opened.ageNote}</p>}
        {opened.availability === "full" ? <Button size="lg" className="gap-2" onClick={() => setReader({ book: opened })}><BookOpen className="h-5 w-5" />התחלת קריאה</Button> : <><p className="text-sm text-muted-foreground">זהו ספר מוגן בזכויות יוצרים. ניתן למצוא מהדורה מורשית בחנות או בספרייה; איננו מציגים כאן את הטקסט המלא.</p>{opened.externalUrl && <a href={opened.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-block rounded-xl border border-border bg-secondary px-5 py-3 text-sm">חיפוש מהדורה מורשית</a>}</>}
        {opened.source === "gutenberg" && <p className="text-xs text-muted-foreground">המקור באנגלית, מאת Project Gutenberg. זמינות בנחלת הכלל תלויה במדינת הקורא.</p>}
      </div>
    </div>
  </section>;
  return <div className="space-y-6" dir="rtl">
    <header className="surface-panel p-5"><div className="section-heading"><span className="section-icon"><LibraryBig className="h-6 w-6" /></span><div><p className="section-eyebrow">לגלות. לקרוא. לדמיין.</p><h2 className="section-title">ספרים</h2><p className="section-description">הספרייה של סקולטרייד — סיפורים, הרפתקאות וספרים שתרצו לקרוא.</p></div></div></header>
    <Tabs value={tab} onValueChange={setTab}><TabsList className="grid h-auto w-full grid-cols-3 gap-1 p-1.5"><TabsTrigger value="library" className="min-h-11 gap-1"><LibraryBig className="h-4 w-4" />הספרייה</TabsTrigger><TabsTrigger value="write" className="min-h-11 gap-1"><PenLine className="h-4 w-4" />סטודיו לכתיבה</TabsTrigger><TabsTrigger value="mine" className="min-h-11 gap-1"><LockKeyhole className="h-4 w-4" />המדף שלי</TabsTrigger></TabsList>
      <TabsContent value="library" className="mt-6">{library.error && <p role="alert" className="mb-4 rounded-xl border border-border p-4 text-sm">לא ניתן לטעון ספרי תלמידים כרגע. הקטלוג עדיין זמין. <Button variant="ghost" onClick={() => library.refetch()}>נסו שוב</Button></p>}<LibraryHome books={library.books} stats={library.stats} shelf={{}} shelfStates={[]} onOpen={setOpened} /></TabsContent>
      <TabsContent value="write" forceMount hidden={tab !== "write"} className="mt-6"><BookStudio key={draft.id} code={userCode} userName={userName} draft={draft} onChange={setDraft} onPreview={(book, chapters) => setReader({ book, preview: chapters })} onPublished={() => library.refetch()} /></TabsContent>
      <TabsContent value="mine" className="mt-6"><section className="surface-panel space-y-3 p-8 text-center"><LockKeyhole className="mx-auto h-10 w-10 text-primary" /><h3 className="text-xl font-bold">המדף הפרטי ממתין לאימות חשבון</h3><p className="mx-auto max-w-lg text-sm text-muted-foreground">כפי שביקשתם, הכניסה בקוד נשארת ללא שינוי. הערות אישיות, סימניות ושמירת טיוטות בין מכשירים מושהות כדי לא לחשוף מידע אישי. ספרים קיימים לא נמחקו.</p></section></TabsContent>
    </Tabs>
  </div>;
}
