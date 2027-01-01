// Library service: community/original books, reading state, reviews, images and translations.
// Public reading is anonymous; personal operations require an existing verified account ID.
// Existing Schooltrade sessions authorize personal operations without changing sign-in.
import { z } from "npm:zod@3.25.76";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.76.1";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { streamResponse, GatewayError } from "npm:@lovable.dev/ai-gateway@0.4.1";
import type {} from "../_shared/ai-gateway/models.d.ts";
import { sessionUser } from "../_shared/session.ts";
import { hebrewSource, cleanHebrewText } from "../_shared/hebrewBooks.ts";
import { translationInput, validTranslation } from "../_shared/bookTranslation.ts";
import { countWords, sanitizeBookHtml, segmentChapter, sha256, stripTags, textToChapters, type BookChapter } from "../_shared/bookHtml.ts";

const URL_BASE = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_BASE, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const BUCKET = "book-images";
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (error: string, status = 400) => json({ error }, status);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const KEY = /^(db:[0-9a-f-]{36}|pg:\d{1,6}|by:\d{1,6}|cat:[a-z0-9-]{1,60})$/;
const IMG_PATH = /^[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;
const LANGS: Record<string, string> = { he: "Hebrew", en: "English", ar: "Arabic", ru: "Russian", fr: "French", es: "Spanish", de: "German", it: "Italian", pt: "Portuguese", zh: "Simplified Chinese", ja: "Japanese", ko: "Korean", uk: "Ukrainian", tr: "Turkish", hi: "Hindi", nl: "Dutch", pl: "Polish", am: "Amharic", fa: "Persian", sv: "Swedish" };
const META = "id,title,author_name,author_code,description,genre,language,age_group,series,cover_url,cover_style,font,word_count,status,is_public,is_official,created_at,updated_at";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const isAdmin = async (code: string) => !!(await db.from("user_roles").select("id").eq("user_code", code).eq("role", "admin").limit(1).maybeSingle()).data;

const chapterCache = new Map<string, { at: number; chapters: BookChapter[]; title: string }>();

async function gutenberg(id: string) {
  const hit = chapterCache.get(`pg:${id}`);
  if (hit && Date.now() - hit.at < 3_600_000) return hit;
  const res = await fetch(`https://www.gutenberg.org/cache/epub/${id}/pg${id}.txt`, { headers: { "User-Agent": "SchooltradeBooks/2.0" } });
  if (!res.ok) throw new Error("source");
  const raw = await res.text();
  const title = raw.match(/^Title:\s*(.+)$/m)?.[1]?.trim() || "";
  const start = raw.search(/\*\*\*\s*START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[^\n]*\n/i);
  const end = raw.search(/\*\*\*\s*END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK/i);
  const body = raw.slice(start >= 0 ? raw.indexOf("\n", start) + 1 : 0, end > 0 ? end : raw.length);
  const entry = { at: Date.now(), chapters: textToChapters(body), title };
  chapterCache.set(`pg:${id}`, entry);
  return entry;
}

/** Full text for a key the caller may read, or null. Catalog entries never have text. */
async function readable(key: string, code: string) {
  if (key.startsWith("by:")) {
    const source = hebrewSource(key);
    if (!source) return null;
    let cached = chapterCache.get(key);
    if (!cached || Date.now() - cached.at >= 3_600_000) {
      const response = await fetch(source, { signal: AbortSignal.timeout(20_000) });
      if (!response.ok) throw new Error("Hebrew source unavailable");
      const text = cleanHebrewText(await response.text());
      if (text.length < 100) throw new Error("Hebrew source empty");
      cached = { at: Date.now(), chapters: textToChapters(text), title: "" };
      chapterCache.set(key, cached);
    }
    return { chapters: cached.chapters, language: "he", translatable: true, row: null };
  }
  if (key.startsWith("pg:")) return { chapters: (await gutenberg(key.slice(3))).chapters, language: "en", translatable: true, row: null };
  if (!key.startsWith("db:")) return null;
  const { data: row } = await db.from("books").select(`${META},chapters,content`).eq("id", key.slice(3)).maybeSingle();
  if (!row) return null;
  const owner = row.author_code === code;
  if (!owner && !(row.is_public && row.status === "published")) return null;
  let chapters = (Array.isArray(row.chapters) ? row.chapters : []) as BookChapter[];
  if (!chapters.length && row.content) chapters = [{ id: "c1", title: row.title, html: String(row.content).split(/\n{2,}/).map((p) => `<p>${p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`).join("") }];
  return { chapters: chapters.map((c) => ({ ...c, html: sanitizeBookHtml(c.html) })), language: row.language, translatable: !!row.is_official || owner, row };
}

async function moderate(text: string, type: string, code: string) {
  const plain = text.slice(0, 60_000);
  for (let i = 0; i < Math.max(plain.length, 1); i += 5000) {
    const res = await fetch(`${URL_BASE}/functions/v1/content-filter`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: Deno.env.get("SUPABASE_ANON_KEY")!, Authorization: `Bearer ${Deno.env.get("SUPABASE_ANON_KEY")}` },
      body: JSON.stringify({ content: plain.slice(i, i + 5000) || "-", contentType: type, userCode: code }),
    }).catch(() => null);
    const body = res ? await res.json().catch(() => null) : null;
    if (!body || body.allowed !== true) return (body && typeof body.message === "string" && body.message) || "לא ניתן לבדוק את התוכן כרגע. נסו שוב בעוד רגע.";
  }
  return null;
}

async function popularity() {
  const { data } = await db.from("book_reader_state").select("book_key,status,progress").limit(20000);
  const { data: reviews } = await db.from("book_reviews").select("book_key,rating").limit(20000);
  const stats: Record<string, { readers: number; finished: number; ratingSum: number; ratings: number }> = {};
  const s = (k: string) => (stats[k] ||= { readers: 0, finished: 0, ratingSum: 0, ratings: 0 });
  for (const r of data || []) { if (r.status !== "none" && r.status !== "want") s(r.book_key).readers++; if (r.status === "finished") s(r.book_key).finished++; }
  for (const r of reviews || []) { s(r.book_key).ratingSum += r.rating; s(r.book_key).ratings++; s(r.book_key).readers++; }
  return Object.fromEntries(Object.entries(stats).map(([k, v]) => [k, { readers: v.readers, finished: v.finished, rating: v.ratings ? Math.round((v.ratingSum / v.ratings) * 10) / 10 : null, ratings: v.ratings }]));
}

const today = () => new Date().toISOString().slice(0, 10);

async function translateSegment(key: string, lang: string, chapter: number, segment: number, code: string) {
  const book = await readable(key, code);
  if (!book) return fail("אין הרשאה לתרגם את הספר הזה", 403);
  if (!book.translatable) return fail("נדרשת רשות המחבר לתרגום הספר", 403);
  const ch = book.chapters[chapter];
  if (!ch) return fail("פרק לא קיים");
  const segments = segmentChapter(ch.html);
  const source = segments[segment];
  if (source === undefined) return fail("קטע לא קיים");
  const input = translationInput(ch.title, source, segment);
  const hash = await sha256(input);
  const { data: saved } = await db.from("book_translations").select("content,source_hash").eq("book_key", key).eq("language", lang).eq("chapter", chapter).eq("segment", segment).maybeSingle();
  if (saved && saved.source_hash === hash) return json({ content: saved.content, cached: true, segments: segments.length });
  let out = "";
  let completed = false;
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: `You translate children's books into ${LANGS[lang]}. Input is an HTML fragment. Translate only the human-readable text into natural, age-appropriate ${LANGS[lang]}. Keep every HTML tag, attribute, image and their order exactly as given. Do not add, remove, summarize or explain anything. Reply with the translated HTML only, no code fences.`,
      input,
    });
    for await (const ev of stream) {
      if (ev.type === "response.output_text.delta") out += ev.delta;
      if (ev.type === "response.completed") completed = ev.response.status === "completed";
      if (ev.type === "response.refusal.delta") throw new Error("Translation refused");
    }
  } catch (e) {
    console.error("translate", e instanceof GatewayError ? `${e.code} ${e.httpStatus}` : e);
    const status = e instanceof GatewayError && e.httpStatus === 402 ? 402 : e instanceof GatewayError && e.httpStatus === 429 ? 429 : 502;
    return fail(status === 402 ? "שירות התרגום אינו זמין כרגע (נגמרה מכסת השימוש)." : status === 429 ? "יותר מדי בקשות תרגום כרגע. נסו שוב בעוד דקה." : "התרגום של הקטע נכשל. נסו שוב.", status);
  }
  out = out.replace(/^```(?:html)?\s*/i, "").replace(/```\s*$/, "").trim();
  if (!completed || !validTranslation(input, out)) return fail("התרגום לא הושלם או שהמבנה השתנה. הקטע לא נשמר; נסו שוב.", 502);
  const clean = sanitizeBookHtml(out);
  const { error: saveError } = await db.from("book_translations").upsert({ book_key: key, language: lang, chapter, segment, content: clean, source_hash: hash });
  if (saveError) throw saveError;
  return json({ content: clean, cached: false, segments: segments.length });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = new URL(req.url);
  if (req.method === "GET") {
    const path = url.searchParams.get("img") || "";
    if (!IMG_PATH.test(path)) return fail("not found", 404);
    const { data: isPublic } = await db.rpc("book_public_image_used", { _path: path });
    if (!isPublic) return fail("not found", 404);
    const { data } = await db.storage.from(BUCKET).download(path);
    if (!data) return fail("not found", 404);
    return new Response(data, { headers: { ...corsHeaders, "Content-Type": data.type || "image/jpeg", "Cache-Control": "private, max-age=60", "X-Content-Type-Options": "nosniff" } });
  }
  let body: Record<string, unknown>;
  try {
    const parsed = z.object({ action: z.string().min(1).max(40), bookKey: z.string().max(80).optional(), code: z.string().max(9).optional() }).passthrough().safeParse(await req.json());
    if (!parsed.success) return fail("בקשה לא תקינה");
    body = parsed.data;
  } catch { return fail("בקשה לא תקינה"); }
  const action = str(body.action, 40);
  const user = await sessionUser(db, req.headers.get("x-schooltrade-session") || body.sessionToken);
  const code = user?.code || "";
  const publicActions = new Set(["library", "content", "reviews"]);
  if (!publicActions.has(action) && !user) return fail("הכניסה פגה. היכנסו שוב כדי לשמור או לתרגם.", 401);
  const key = str(body.bookKey, 80);
  if (key && !KEY.test(key)) return fail("ספר לא תקין");

  try {
    switch (action) {
      case "library": {
        const offset = Math.max(0, Number(body.offset) || 0);
        const { data } = await db.from("books").select(META).eq("is_public", true).eq("status", "published").order("created_at", { ascending: false }).range(offset, offset + 199);
        return json({ books: (data || []).map(({ author_code, ...b }) => ({ ...b, mine: author_code === code })), stats: offset ? undefined : await popularity() });
      }
      case "mine": {
        const { data } = await db.from("books").select(META).eq("author_code", code).order("updated_at", { ascending: false }).limit(200);
        return json({ books: (data || []).map(({ author_code, ...b }) => ({ ...b, mine: true })) });
      }
      case "content": {
        const book = await readable(key, code);
        if (!book) return fail("הספר אינו זמין לקריאה מלאה", 404);
        return json({ chapters: book.chapters, language: book.language });
      }
      case "editBook": {
        const { data } = await db.from("books").select(`${META},chapters,content`).eq("id", str(body.id, 36)).eq("author_code", code).maybeSingle();
        if (!data) return fail("הספר לא נמצא", 404);
        const { author_code: _secret, ...book } = data;
        return json({ book });
      }
      case "saveBook": {
        const id = str(body.id, 36);
        const status = body.status === "published" ? "published" : "draft";
        const raw = Array.isArray(body.chapters) ? body.chapters.slice(0, 120) : [];
        const chapters = raw.map((c: Record<string, unknown>, i: number) => ({ id: str(c?.id, 40) || `c${i + 1}`, title: str(c?.title, 120) || `פרק ${i + 1}`, html: sanitizeBookHtml(str(c?.html, 300_000)) }));
        const text = chapters.map((c) => `${c.title}\n${stripTags(c.html)}`).join("\n\n");
        const title = str(body.title, 120);
        const description = str(body.description, 600);
        if (status === "published") {
          if (title.length < 2) return fail("הוסיפו כותרת לספר");
          if (stripTags(chapters.map((c) => c.html).join("")).length < 10) return fail("כתבו לפחות כמה משפטים לפני הפרסום");
          const blocked = await moderate(`${title}\n${description}\n${text}`, "book", code);
          if (blocked) return fail(blocked, 422);
        }
        const coverUrl = str(body.cover_url, 400);
        const row = {
          title: title || "ספר ללא שם", author_name: str(body.author_name, 60) || user!.name, description,
          genre: str(body.genre, 30) || "general", language: str(body.language, 5) || "he", age_group: str(body.age_group, 8) || "9-12",
          series: str(body.series, 80) || null, cover_url: /^https:\/\//.test(coverUrl) ? coverUrl : null, cover_style: str(body.cover_style, 30) || "midnight",
          font: str(body.font, 40) || "serif", chapters, content: text.slice(0, 200_000), word_count: countWords(text), status,
          is_public: status === "published" && body.is_public !== false, updated_at: new Date().toISOString(),
        };
        if (id) {
          if (!UUID.test(id)) return fail("ספר לא תקין");
          const { data, error } = await db.from("books").update(row).eq("id", id).eq("author_code", code).select("id,updated_at").maybeSingle();
          if (error) throw error;
          if (!data) return fail("הספר לא נמצא", 404);
          await db.from("book_translations").delete().eq("book_key", `db:${id}`);
          return json(data);
        }
        const { data, error } = await db.from("books").insert({ ...row, author_code: code, is_official: false }).select("id,updated_at").single();
        if (error) throw error;
        return json(data);
      }
      case "deleteBook": {
        const id = str(body.id, 36);
        if (!UUID.test(id)) return fail("ספר לא תקין");
        let q = db.from("books").delete().eq("id", id).eq("is_official", false);
        if (!(await isAdmin(code))) q = q.eq("author_code", code);
        const { data, error } = await q.select("id");
        if (error) throw error;
        if (!data?.length) return fail("אין הרשאה למחוק", 403);
        await db.from("book_translations").delete().eq("book_key", `db:${id}`);
        return json({ ok: true });
      }
      case "uploadImage": {
        const m = str(body.dataUrl, 4_200_000).match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
        if (!m) return fail("קובץ תמונה לא נתמך");
        const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
        if (bytes.length > 2_500_000) return fail("התמונה גדולה מדי (עד 2.5MB)");
        const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" }[m[1]]!;
        const path = `${crypto.randomUUID()}.${ext}`;
        const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: m[1] });
        if (error) throw error;
        return json({ url: `${URL_BASE}/functions/v1/books-api?img=${path}` });
      }
      case "shelf": {
        const [{ data: states }, { data: profile }] = await Promise.all([
          db.from("book_reader_state").select("*").eq("user_code", code).order("updated_at", { ascending: false }).limit(1000),
          db.from("book_reader_profiles").select("collections,reading_days").eq("user_code", code).maybeSingle(),
        ]);
        return json({ states: (states || []).map(({ user_code, ...s }) => s), profile: profile || { collections: [], reading_days: [] } });
      }
      case "saveState": {
        if (!key) return fail("ספר לא תקין");
        const p = (body.patch || {}) as Record<string, unknown>;
        const { data: prev } = await db.from("book_reader_state").select("*").eq("user_code", code).eq("book_key", key).maybeSingle();
        const next: Record<string, unknown> = { user_code: code, book_key: key, updated_at: new Date().toISOString() };
        if (["none", "reading", "finished", "want"].includes(p.status as string)) {
          next.status = p.status;
          if (p.status === "finished" && prev?.status !== "finished") next.finished_at = new Date().toISOString();
          if (p.status === "reading" && !prev?.started_at) next.started_at = new Date().toISOString();
        }
        if (typeof p.favorite === "boolean") next.favorite = p.favorite;
        if (typeof p.saved === "boolean") next.saved = p.saved;
        if (Array.isArray(p.collections)) next.collections = p.collections.slice(0, 30).map((c) => str(c, 40)).filter(Boolean);
        if (p.position && typeof p.position === "object") { next.position = p.position; next.last_read_at = new Date().toISOString(); if (!prev?.started_at) next.started_at = next.last_read_at; }
        if (Array.isArray(p.bookmarks)) next.bookmarks = p.bookmarks.slice(0, 300);
        if (Array.isArray(p.highlights)) next.highlights = p.highlights.slice(0, 1000).map((h: Record<string, unknown>) => ({ ...h, text: str(h?.text, 1200), note: str(h?.note, 2000) }));
        if (typeof p.progress === "number") next.progress = Math.max(0, Math.min(1, p.progress));
        if (typeof p.pagesRead === "number") next.pages_read = Math.max(prev?.pages_read || 0, Math.min(100000, Math.floor(p.pagesRead)));
        if (p.bookMeta && typeof p.bookMeta === "object") next.book_meta = p.bookMeta;
        if (next.position && (!prev || prev.status === "none" || prev.status === "want") && !next.status) { next.status = "reading"; next.started_at ||= new Date().toISOString(); }
        const { data, error } = await db.from("book_reader_state").upsert(next).select("*").single();
        if (error) throw error;
        if (next.position) {
          const { data: prof } = await db.from("book_reader_profiles").select("reading_days").eq("user_code", code).maybeSingle();
          const days = new Set<string>(prof?.reading_days || []);
          if (!days.has(today())) { days.add(today()); await db.from("book_reader_profiles").upsert({ user_code: code, reading_days: [...days].sort().slice(-400), updated_at: new Date().toISOString() }); }
        }
        const { user_code: _u, ...state } = data;
        return json({ state });
      }
      case "saveProfile": {
        const collections = Array.isArray(body.collections) ? body.collections.slice(0, 30).map((c) => str(c, 40)).filter(Boolean) : [];
        await db.from("book_reader_profiles").upsert({ user_code: code, collections, updated_at: new Date().toISOString() });
        return json({ collections });
      }
      case "reviews": {
        const { data } = await db.from("book_reviews").select("id,user_code,user_name,rating,review,created_at").eq("book_key", key).order("created_at", { ascending: false }).limit(100);
        return json({ reviews: (data || []).map(({ user_code, ...r }) => ({ ...r, mine: user_code === code })) });
      }
      case "saveReview": {
        const rating = Math.round(Number(body.rating));
        if (!key || !(rating >= 1 && rating <= 5)) return fail("בחרו דירוג בין 1 ל־5");
        const review = str(body.review, 800);
        if (review) { const blocked = await moderate(review, "book_review", code); if (blocked) return fail(blocked, 422); }
        const { error } = await db.from("book_reviews").upsert({ book_key: key, user_code: code, user_name: user!.name, rating, review }, { onConflict: "book_key,user_code" });
        if (error) throw error;
        return json({ ok: true });
      }
      case "deleteReview": {
        await db.from("book_reviews").delete().eq("book_key", key).eq("user_code", code);
        return json({ ok: true });
      }
      case "translationStatus": {
        const lang = str(body.language, 5);
        if (!LANGS[lang]) return fail("שפה לא נתמכת");
        const book = await readable(key, code);
        if (!book) return fail("אין הרשאה לתרגם את הספר הזה", 403);
        if (!book.translatable) return fail("נדרשת רשות המחבר לתרגום הספר", 403);
        const plan = book.chapters.map((c) => segmentChapter(c.html).length);
        const { data } = await db.from("book_translations").select("chapter,segment,content,source_hash").eq("book_key", key).eq("language", lang).order("chapter").order("segment");
        const saved = [];
        for (const part of data || []) {
          const ch = book.chapters[part.chapter];
          const source = ch && segmentChapter(ch.html)[part.segment];
          if (source !== undefined && part.source_hash === await sha256(translationInput(ch.title, source, part.segment))) saved.push({ chapter: part.chapter, segment: part.segment, content: part.content });
        }
        return json({ plan, saved });
      }
      case "translateSegment": {
        const lang = str(body.language, 5);
        if (!LANGS[lang]) return fail("שפה לא נתמכת");
        const chapter = Number(body.chapter), segment = Number(body.segment);
        if (!Number.isInteger(chapter) || chapter < 0 || !Number.isInteger(segment) || segment < 0) return fail("פרק או קטע לא תקינים");
        return await translateSegment(key, lang, chapter, segment, code);
      }
      default:
        return fail("פעולה לא מוכרת");
    }
  } catch (e) {
    console.error("books-api", action, e);
    return fail("שגיאה בשרת הספרייה. נסו שוב.", 500);
  }
});
