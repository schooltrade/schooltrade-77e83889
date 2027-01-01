// Built-in library catalog. Full text is offered only for public-domain books (Project Gutenberg)
// and Schooltrade originals/student books stored in the database. Copyrighted series appear as
// catalog entries: title, author, description and a cover reference, with no text.
// Add a book by appending one entry; nothing else in the app changes.

import { HEBREW_BOOKS } from "../../../supabase/functions/_shared/hebrewBooks";

export type Availability = "full" | "catalog";
export type BookSource = "gutenberg" | "benyehuda" | "catalog" | "original" | "community";

export interface LibraryBook {
  key: string;
  title: string;
  author: string;
  translator?: string;
  description: string;
  genres: string[];
  language: string;
  ages: string;
  series?: string;
  availability: Availability;
  source: BookSource;
  coverUrl?: string;
  coverStyle?: string;
  minutes?: number;
  pages?: number;
  ageNote?: string;
  country?: string;
  externalUrl?: string;
  createdAt?: string;
  authorCode?: string;
  isPublic?: boolean;
  status?: "draft" | "published";
  translatable: boolean;
  mine?: boolean;
}

export const GENRES: { id: string; label: string }[] = [
  { id: "funny", label: "מצחיק" },
  { id: "school", label: "חיי בית ספר" },
  { id: "diary", label: "יומנים ומאוירים" },
  { id: "adventure", label: "הרפתקאות" },
  { id: "mystery", label: "מסתורין ובלשים" },
  { id: "fantasy", label: "פנטזיה" },
  { id: "scifi", label: "מדע בדיוני" },
  { id: "friendship", label: "חברות" },
  { id: "animals", label: "בעלי חיים" },
  { id: "comics", label: "קומיקס" },
  { id: "fairytales", label: "אגדות" },
  { id: "educational", label: "לימודי" },
  { id: "classics", label: "קלאסיקות" },
  { id: "general", label: "כללי" },
];
export const genreLabel = (id: string) => GENRES.find((g) => g.id === id)?.label || id;

export const AGE_GROUPS = [
  { id: "6-8", label: "6–8" },
  { id: "8-10", label: "8–10" },
  { id: "9-12", label: "9–12" },
  { id: "11-14", label: "11–14" },
  { id: "14+", label: "14+" },
];

const ol = (id: number) => `https://covers.openlibrary.org/b/id/${id}-L.jpg`;
const pgCover = (id: number) => `https://www.gutenberg.org/cache/epub/${id}/pg${id}.cover.medium.jpg`;
const find = (q: string) => `https://www.google.com/search?tbm=bks&q=${encodeURIComponent(q)}`;

type CatalogInput = Omit<LibraryBook, "key" | "availability" | "source" | "translatable" | "externalUrl"> & { slug: string; coverId?: number };
const cat = ({ slug, coverId, ...b }: CatalogInput): LibraryBook => ({
  ...b, key: `cat:${slug}`, availability: "catalog", source: "catalog", translatable: false,
  coverUrl: coverId ? ol(coverId) : undefined, externalUrl: find(`${b.title} ${b.author}`),
});

type PdInput = Omit<LibraryBook, "key" | "availability" | "source" | "translatable" | "language"> & { id: number };
const pd = ({ id, ...b }: PdInput): LibraryBook => ({
  ...b, key: `pg:${id}`, language: "en", availability: "full", source: "gutenberg", translatable: true,
  coverUrl: pgCover(id), externalUrl: `https://www.gutenberg.org/ebooks/${id}`,
});

export const CATALOG: LibraryBook[] = [
  ...HEBREW_BOOKS.map((b): LibraryBook => ({
    key: `by:${b.id}`, title: b.title, author: b.author, translator: b.translator || undefined,
    description: b.description, genres: b.genres, ages: b.ages, language: "he",
    availability: "full", source: "benyehuda", translatable: true, coverStyle: "forest",
  })),
  // ---- Popular series (catalog entries; full text is copyrighted) ----
  cat({ slug: "wimpy-1", title: "יומנו של חנון", author: "ג'ף קיני", series: "יומנו של חנון", coverId: 14376136, genres: ["funny", "school", "diary"], language: "he", ages: "8-10", pages: 224, minutes: 150, country: "ארה״ב", description: "גרג הפלי מתעד בציורים ובהומור את השנה הכי מביכה בחטיבה — וכל תוכנית שלו להיות פופולרי מסתבכת." }),
  cat({ slug: "wimpy-2", title: "יומנו של חנון 2: רודריק", author: "ג'ף קיני", series: "יומנו של חנון", coverId: 8542270, genres: ["funny", "school", "diary"], language: "he", ages: "8-10", pages: 224, minutes: 150, country: "ארה״ב", description: "לגרג יש סוד מביך מהחופש, והאח הגדול רודריק יודע אותו. עכשיו צריך לשרוד שנה שלמה בלי שהסוד יתגלה." }),
  cat({ slug: "wimpy-3", title: "יומנו של חנון 3: הקש האחרון", author: "ג'ף קיני", series: "יומנו של חנון", coverId: 12685121, genres: ["funny", "school", "diary"], language: "he", ages: "8-10", pages: 217, minutes: 145, country: "ארה״ב", description: "אבא של גרג מחליט שהגיע הזמן להפוך אותו לספורטאי. גרג, כמובן, מתכנן אחרת." }),
  cat({ slug: "dork-1", title: "יומני החנונית", author: "רייצ'ל רנה ראסל", series: "יומני החנונית", coverStyle: "rose", genres: ["funny", "school", "diary", "friendship"], language: "he", ages: "9-12", pages: 288, minutes: 180, country: "ארה״ב", description: "ניקי מקסוול עוברת לבית ספר יוקרתי ומגלה שלהיות החדשה זה לא פשוט — במיוחד מול מלכת הכיתה." }),
  cat({ slug: "treehouse-13", title: "בית העץ בן 13 הקומות", author: "אנדי גריפית'ס וטרי דנטון", series: "בית העץ", coverId: 10090551, genres: ["funny", "adventure", "comics"], language: "he", ages: "8-10", pages: 212, minutes: 90, country: "אוסטרליה", description: "בית עץ עם בריכת כרישים, מכונת מרשמלו ומעבדה סודית. רק שהספר החדש צריך להיות מוכן עד מחר." }),
  cat({ slug: "tom-gates-1", title: "העולם המופלא של טום גייטס", author: "ליז פישון", series: "טום גייטס", coverId: 7557379, genres: ["funny", "school", "diary"], language: "he", ages: "8-10", pages: 256, minutes: 120, country: "בריטניה", description: "טום מצייר בשוליים, מתחמק משיעורי בית וחולם על הלהקה שלו — יומן מלא שרבוטים ובדיחות." }),
  cat({ slug: "dog-man-1", title: "איש הכלב", author: "דב פילקי", series: "איש הכלב", coverId: 7894142, genres: ["funny", "comics"], language: "he", ages: "6-8", pages: 240, minutes: 60, country: "ארה״ב", description: "חצי כלב, חצי שוטר, כולו גיבור. קומיקס מטורף שמכור לצחוק." }),
  cat({ slug: "captain-underpants-1", title: "קפטן תחתונים", author: "דב פילקי", series: "קפטן תחתונים", coverId: 12625278, genres: ["funny", "comics", "school"], language: "he", ages: "6-8", pages: 128, minutes: 45, country: "ארה״ב", description: "שני חברים מהפנטים בטעות את המנהל והופכים אותו לגיבור-על בתחתונים." }),
  cat({ slug: "bad-guys-1", title: "הרעים", author: "אהרון בלייבי", series: "הרעים", coverId: 14420613, genres: ["funny", "comics", "adventure"], language: "he", ages: "6-8", pages: 144, minutes: 40, country: "אוסטרליה", description: "זאב, כריש, נחש ופיראנה מחליטים להיות טובים. אף אחד לא מאמין להם." }),
  cat({ slug: "percy-1", title: "פרסי ג'קסון: גנב הברק", author: "ריק ריורדן", series: "פרסי ג'קסון", coverId: 7239831, genres: ["fantasy", "adventure"], language: "he", ages: "9-12", pages: 384, minutes: 420, country: "ארה״ב", description: "פרסי מגלה שאביו הוא אל יווני ויוצא למסע להחזיר את הברק של זאוס לפני שתפרוץ מלחמה." }),
  cat({ slug: "hp-1", title: "הארי פוטר ואבן החכמים", author: "ג'יי קיי רולינג", series: "הארי פוטר", coverId: 15155833, genres: ["fantasy", "adventure", "friendship"], language: "he", ages: "9-12", ageNote: "הספר הראשון מתאים מגיל 9; הספרים המאוחרים בסדרה אפלים יותר ומומלצים מגיל 12.", pages: 302, minutes: 360, country: "בריטניה", description: "ביום הולדתו ה־11 הארי מגלה שהוא קוסם ומתחיל ללמוד בהוגוורטס." }),
  cat({ slug: "wonder", title: "פלא", author: "ר. ג'. פלאסיו", coverId: 8223160, genres: ["school", "friendship"], language: "he", ages: "9-12", pages: 368, minutes: 300, country: "ארה״ב", description: "אוגי נולד עם פנים שונות והולך לבית ספר בפעם הראשונה. סיפור על אומץ, חברות ובחירה בטוב." }),
  cat({ slug: "matilda", title: "מטילדה", author: "רואלד דאל", coverId: 12889769, genres: ["funny", "school", "fantasy"], language: "he", ages: "8-10", pages: 240, minutes: 180, country: "בריטניה", description: "ילדה גאונה שאוהבת ספרים מגלה כוח מיוחד — בדיוק בזמן להתמודד עם המנהלת הנוראית." }),
  cat({ slug: "charlie", title: "צ'רלי והשוקולדה", author: "רואלד דאל", coverId: 12459564, genres: ["funny", "fantasy", "adventure"], language: "he", ages: "8-10", pages: 176, minutes: 150, country: "בריטניה", description: "כרטיס זהב אחד פותח לצ'רלי את שערי מפעל השוקולד המופלא של וילי וונקה." }),
  cat({ slug: "bfg", title: "הענק הגדול והטוב", author: "רואלד דאל", coverId: 9176033, genres: ["funny", "fantasy", "friendship"], language: "he", ages: "8-10", pages: 208, minutes: 160, country: "בריטניה", description: "סופי נחטפת בלילה על ידי ענק — אבל הוא דווקא הענק היחיד שלא אוכל ילדים." }),
  cat({ slug: "geronimo-1", title: "ג'רונימו סטילטון: האוצר של העין הירוקה", author: "ג'רונימו סטילטון", series: "ג'רונימו סטילטון", coverStyle: "amber", genres: ["funny", "adventure", "mystery"], language: "he", ages: "6-8", pages: 128, minutes: 50, country: "איטליה", description: "עכבר עיתונאי פחדן יוצא בעל כורחו לחפש אוצר באי מסתורי." }),
  cat({ slug: "magic-tree-house-1", title: "בית העץ הקסום: דינוזאורים לפני החשכה", author: "מרי פופ אוסבורן", series: "בית העץ הקסום", coverId: 14390457, genres: ["adventure", "fantasy", "educational"], language: "he", ages: "6-8", pages: 80, minutes: 35, country: "ארה״ב", description: "ג'ק ואנני מוצאים בית עץ מלא ספרים שמסיע אותם לעידן הדינוזאורים." }),
  cat({ slug: "big-nate-1", title: "ביג נייט: בכיתה משלו", author: "לינקולן פירס", series: "ביג נייט", coverId: 6389101, genres: ["funny", "school", "comics"], language: "en", ages: "8-10", pages: 224, minutes: 100, country: "ארה״ב", description: "נייט בטוח שהוא נועד לגדולה, אבל היום שלו בבית הספר מתפרק פרק אחר פרק." }),
  cat({ slug: "amulet-1", title: "הקמע: שומר האבן", author: "קאזו קיבואישי", series: "הקמע", coverId: 2420582, genres: ["fantasy", "comics", "adventure"], language: "en", ages: "9-12", pages: 191, minutes: 60, country: "ארה״ב", description: "נובל גרפי: אמילי ואחיה נמשכים לעולם מקביל עם רובוטים, מפלצות וקמע בעל כוח מסוכן." }),
  cat({ slug: "smile", title: "חיוך", author: "ריינה טלגמאייר", coverId: 9147132, genres: ["school", "friendship", "comics"], language: "he", ages: "9-12", pages: 214, minutes: 80, country: "ארה״ב", description: "ממואר מאויר על שיניים שבורות, גשרים, חברים אמיתיים ושנות החטיבה." }),
  cat({ slug: "holes", title: "בורות", author: "לואי סאקר", coverId: 19797, genres: ["mystery", "adventure", "funny"], language: "he", ages: "9-12", pages: 241, minutes: 240, country: "ארה״ב", description: "סטנלי נשלח למחנה במדבר שבו חופרים בורות כל יום. אבל מה באמת מחפשים שם?" }),
  cat({ slug: "wild-robot", title: "הרובוטית הפראית", author: "פיטר בראון", coverId: 7443301, genres: ["scifi", "animals", "friendship"], language: "he", ages: "8-10", pages: 286, minutes: 180, country: "ארה״ב", description: "רובוטית נפלטת לאי פראי ולומדת לשרוד מבעלי החיים — ואפילו לגדל אפרוח אווז." }),
  cat({ slug: "nevermoor", title: "נברמור: ניסיונות מוריגן קרואו", author: "ג'סיקה טאונסנד", coverId: 8458528, genres: ["fantasy", "adventure"], language: "en", ages: "9-12", pages: 512, minutes: 540, country: "אוסטרליה", description: "ילדה מקוללת נמלטת לעיר קסומה ומתחרה על מקום באגודה המסתורית ביותר." }),
  cat({ slug: "charlottes-web", title: "קורי שרלוט", author: "א. ב. וייט", coverId: 8461797, genres: ["animals", "friendship", "classics"], language: "he", ages: "8-10", pages: 184, minutes: 150, country: "ארה״ב", description: "חזרזיר בשם וילבור ועכבישה חכמה בשם שרלוט — אחד מסיפורי החברות האהובים בעולם." }),
  cat({ slug: "hatchet", title: "גרזן", author: "גארי פולסן", coverId: 11240448, genres: ["adventure"], language: "en", ages: "11-14", pages: 192, minutes: 200, country: "ארה״ב", description: "אחרי התרסקות מטוס, בריאן לבד ביער הקנדי עם גרזן אחד בלבד." }),
  cat({ slug: "middle-school", title: "חטיבת ביניים: השנים הכי גרועות בחיי", author: "ג'יימס פטרסון", series: "חטיבת ביניים", coverId: 15455078, genres: ["funny", "school"], language: "en", ages: "9-12", pages: 322, minutes: 200, country: "ארה״ב", description: "ראף מחליט לשבור כל כלל בספר החוקים של בית הספר. מה כבר יכול לקרות?" }),
  cat({ slug: "narnia-1", title: "האריה, המכשפה וארון הבגדים", author: "ק. ס. לואיס", series: "נרניה", coverId: 8441376, genres: ["fantasy", "adventure", "classics"], language: "he", ages: "8-10", pages: 186, minutes: 210, country: "בריטניה", description: "ארבעה אחים עוברים דרך ארון בגדים לארץ נרניה, שם שורר חורף נצחי." }),
  cat({ slug: "hobbit", title: "ההוביט", author: "ג'. ר. ר. טולקין", coverId: 14627509, genres: ["fantasy", "adventure", "classics"], language: "he", ages: "11-14", pages: 310, minutes: 420, country: "בריטניה", description: "בילבו באגינס יוצא בעל כורחו להרפתקה עם גמדים, קוסם ודרקון." }),
  cat({ slug: "neverending", title: "הסיפור שאינו נגמר", author: "מיכאל אנדה", coverId: 13200934, genres: ["fantasy", "adventure"], language: "he", ages: "11-14", pages: 396, minutes: 480, country: "גרמניה", description: "בסטיאן קורא ספר מסתורי ומגלה שהוא עצמו חלק מהסיפור של ארץ פנטסיה." }),
  cat({ slug: "momo", title: "מומו", author: "מיכאל אנדה", coverId: 8574580, genres: ["fantasy", "friendship"], language: "de", ages: "9-12", pages: 269, minutes: 300, country: "גרמניה", description: "ילדה שיודעת להקשיב נאבקת באנשים האפורים שגונבים לאנשים את הזמן." }),
  cat({ slug: "petit-nicolas", title: "ניקולא הקטן", author: "רנה גוסיני וז'אן-ז'אק סמפה", coverId: 12856967, genres: ["funny", "school", "friendship"], language: "fr", ages: "8-10", pages: 155, minutes: 100, country: "צרפת", description: "סיפורים קצרים ומצחיקים על ניקולא והחבורה שלו בבית הספר הצרפתי." }),
  cat({ slug: "pippi", title: "בילבי בת-גרב", author: "אסטריד לינדגרן", coverStyle: "orange", genres: ["funny", "adventure", "classics"], language: "sv", ages: "6-8", pages: 160, minutes: 120, country: "שוודיה", description: "הילדה החזקה בעולם גרה לבד עם סוס וקוף, ולא מתכוונת לציית לאף כלל." }),
  cat({ slug: "totto-chan", title: "טוטו-צ'אן: הילדה שליד החלון", author: "טצוקו קורויאנאגי", coverId: 1043590, genres: ["school", "friendship"], language: "ja", ages: "9-12", pages: 216, minutes: 200, country: "יפן", description: "ילדה שסולקה מבית ספר מוצאת בית ספר בתוך קרונות רכבת ומורה שמאמין בה." }),
  cat({ slug: "little-prince", title: "הנסיך הקטן", author: "אנטואן דה סנט-אכזופרי", coverStyle: "sky", genres: ["fantasy", "friendship", "classics"], language: "fr", ages: "8-10", pages: 96, minutes: 70, country: "צרפת", description: "טייס שנתקע במדבר פוגש נסיך קטן מכוכב רחוק, שמלמד אותו מה באמת חשוב." }),
  cat({ slug: "island-bird-street", title: "האי ברחוב הציפורים", author: "אורי אורלב", coverId: 255627, genres: ["adventure"], language: "he", ages: "11-14", pages: 162, minutes: 200, country: "ישראל", description: "אלכס, ילד בן 11, מסתתר לבדו בגטו ומחכה לאביו. סיפור הישרדות מרגש." }),
  cat({ slug: "time-journey", title: "מסע בזמן", author: "גלילה רון-פדר עמית", series: "מסע בזמן", coverStyle: "violet", genres: ["adventure", "educational", "fantasy"], language: "he", ages: "9-12", pages: 160, minutes: 120, country: "ישראל", description: "סדרת הרפתקאות שבה ילד ישראלי נוסע בזמן לתקופות מרתקות בהיסטוריה." }),
  cat({ slug: "hundred-year-old", title: "הזקן בן המאה שיצא מהחלון ונעלם", author: "יונאס יונסון", coverId: 12659466, genres: ["funny", "adventure"], language: "sv", ages: "14+", pages: 398, minutes: 480, country: "שוודיה", description: "ביום הולדתו המאה אלן קרלסון בורח מבית האבות — ונקלע להרפתקה מטורפת." }),
  // Classics previously listed in the library, kept as catalog entries.
  cat({ slug: "golden-compass", title: "המצפן הזהוב", author: "פיליפ פולמן", coverStyle: "amber", genres: ["fantasy", "adventure"], language: "he", ages: "11-14", pages: 399, minutes: 480, country: "בריטניה", description: "ליירה יוצאת אל הצפון הקפוא כדי להציל ילדים שנחטפו." }),
  cat({ slug: "old-man-sea", title: "הזקן והים", author: "ארנסט המינגוויי", coverStyle: "sea", genres: ["classics", "adventure"], language: "he", ages: "14+", pages: 127, minutes: 120, country: "ארה״ב", description: "דייג זקן נאבק שלושה ימים בדג ענק בלב ים." }),
  cat({ slug: "animal-farm", title: "חוות החיות", author: "ג'ורג' אורוול", coverStyle: "forest", genres: ["classics"], language: "he", ages: "14+", pages: 112, minutes: 150, country: "בריטניה", description: "חיות חווה מורדות בבעליהן — ומגלות שכוח משנה גם אותן." }),

  // ---- Public domain: full text available ----
  pd({ id: 11, title: "אליס בארץ הפלאות", author: "לואיס קרול", genres: ["fantasy", "funny", "classics"], ages: "8-10", minutes: 160, country: "בריטניה", description: "אליס רודפת אחרי ארנב לבן עם שעון ונופלת לעולם מטורף ומצחיק. (הטקסט המלא באנגלית; ניתן לתרגם.)" }),
  pd({ id: 16, title: "פיטר פן", author: "ג'יימס מתיו ברי", genres: ["fantasy", "adventure", "classics"], ages: "8-10", minutes: 280, country: "בריטניה", description: "הילד שלא רצה לגדול לוקח את ונדי ואחיה לארץ לעולם-לא, מול קפטן הוק." }),
  pd({ id: 55, title: "הקוסם מארץ עוץ", author: "ל. פרנק באום", genres: ["fantasy", "adventure", "friendship", "classics"], ages: "8-10", minutes: 220, country: "ארה״ב", description: "סופת טורנדו מעיפה את דורותי לארץ קסומה. כדי לחזור הביתה היא צריכה את הקוסם." }),
  pd({ id: 74, title: "הרפתקאות תום סוייר", author: "מארק טוויין", genres: ["adventure", "funny", "classics"], ages: "9-12", minutes: 420, country: "ארה״ב", description: "תום השובב צובע גדר, מחפש אוצר ונקלע לתעלומה על גדות המיסיסיפי." }),
  pd({ id: 120, title: "אי המטמון", author: "רוברט לואיס סטיבנסון", genres: ["adventure", "mystery", "classics"], ages: "9-12", minutes: 400, country: "בריטניה", description: "מפת אוצר, פיראטים ולונג ג'ון סילבר בעל הרגל האחת." }),
  pd({ id: 236, title: "ספר הג'ונגל", author: "רודיארד קיפלינג", genres: ["animals", "adventure", "classics"], ages: "8-10", minutes: 280, country: "בריטניה", description: "מוגלי גדל בין הזאבים, לומד מבאלו ובגירה ומתמודד עם הנמר שיר חאן." }),
  pd({ id: 113, title: "הגן הסודי", author: "פרנסס הודג'סון ברנט", genres: ["friendship", "mystery", "classics"], ages: "9-12", minutes: 420, country: "בריטניה", description: "מרי מגלה מפתח לגן נעול ונטוש — ויחד עם חברים חדשים מחזירה אותו לחיים." }),
  pd({ id: 289, title: "הרוח בערבי הנחל", author: "קנת גרהאם", genres: ["animals", "friendship", "adventure", "classics"], ages: "8-10", minutes: 330, country: "בריטניה", description: "חפרפרת, עכברוש המים, הגירית והקרפד המשוגע למכוניות." }),
  pd({ id: 500, title: "הרפתקאות פינוקיו", author: "קרלו קולודי", genres: ["fantasy", "adventure", "classics"], ages: "6-8", minutes: 300, country: "איטליה", description: "בובת עץ שובבה שמתעוררת לחיים ולומדת — בדרך הקשה — מה זה להיות ילד אמיתי." }),
  pd({ id: 1448, title: "היידי", author: "יוהנה שפירי", genres: ["friendship", "classics"], ages: "8-10", minutes: 400, country: "שווייץ", description: "יתומה קטנה עוברת לגור עם סבה בהרי האלפים ומשנה את חייהם של כל סובביה." }),
  pd({ id: 778, title: "חמשת הילדים והדבר", author: "אדית נסביט", genres: ["fantasy", "funny", "classics"], ages: "8-10", minutes: 300, country: "בריטניה", description: "חמישה אחים מוצאים יצור חול שמגשים משאלה אחת ביום. כל משאלה משתבשת." }),
  pd({ id: 2781, title: "סיפורים פשוט כך", author: "רודיארד קיפלינג", genres: ["animals", "fairytales", "funny", "classics"], ages: "6-8", minutes: 120, country: "בריטניה", description: "איך קיבל הפיל את החדק שלו? סיפורים קצרים ומשעשעים על בעלי חיים." }),
  pd({ id: 1874, title: "ילדי הרכבת", author: "אדית נסביט", genres: ["adventure", "friendship", "classics"], ages: "8-10", minutes: 330, country: "בריטניה", description: "שלושה אחים עוברים לכפר ליד מסילת רכבת, ומגלים שם הרפתקאות וחברים." }),
  pd({ id: 2852, title: "הכלב של בני באסקרוויל", author: "ארתור קונן דויל", genres: ["mystery", "classics"], ages: "11-14", minutes: 320, country: "בריטניה", description: "שרלוק הולמס וד״ר ווטסון חוקרים אגדה על כלב שדים בביצות." }),
  pd({ id: 103, title: "מסביב לעולם בשמונים יום", author: "ז'ול ורן", genres: ["adventure", "classics"], ages: "9-12", minutes: 380, country: "צרפת", description: "פיליאס פוג מתערב שיקיף את העולם בשמונים יום בדיוק." }),
  pd({ id: 2591, title: "מעשיות האחים גרים", author: "האחים גרים", genres: ["fairytales", "classics"], ages: "6-8", minutes: 600, country: "גרמניה", description: "שלגייה, עמי ותמי, רפונזל ועוד עשרות מעשיות קלאסיות." }),
  pd({ id: 1597, title: "אגדות אנדרסן", author: "הנס כריסטיאן אנדרסן", genres: ["fairytales", "classics"], ages: "6-8", minutes: 420, country: "דנמרק", description: "הברווזון המכוער, בת הים הקטנה, בגדי המלך החדשים ועוד." }),
  pd({ id: 708, title: "הנסיכה והגובלינים", author: "ג'ורג' מקדונלד", genres: ["fantasy", "adventure", "classics"], ages: "8-10", minutes: 260, country: "בריטניה", description: "הנסיכה איירין והכורה הצעיר קורדי מגלים מזימה של גובלינים מתחת להר." }),
  pd({ id: 14838, title: "מעשה בפיטר הארנב", author: "ביאטריקס פוטר", genres: ["animals", "fairytales", "classics"], ages: "6-8", minutes: 10, country: "בריטניה", description: "ארנב שובב מתגנב לגינה של מר מקגרגור. ספר קצרצר ומקסים." }),
  pd({ id: 902, title: "הנסיך המאושר וסיפורים אחרים", author: "אוסקר ויילד", genres: ["fairytales", "classics"], ages: "8-10", minutes: 90, country: "אירלנד", description: "פסל של נסיך וסנונית קטנה עוזרים לעניי העיר. אגדות קצרות ומרגשות." }),

  // ---- Older classics that were already in the library (public domain, full text) ----
  ...([
    [2701, "מובי דיק", "הרמן מלוויל", "קפטן אחאב רודף בעקשנות אחר לווייתן לבן ענק.", "ארה״ב", 1300],
    [164, "עשרים אלף מיל מתחת למים", "ז'ול ורן", "מסע בצוללת המסתורית נאוטילוס עם קפטן נמו.", "צרפת", 560],
    [521, "רובינזון קרוזו", "דניאל דפו", "מלח ניצול שורד לבדו שנים ארוכות על אי בודד.", "בריטניה", 620],
    [730, "אוליבר טוויסט", "צ'רלס דיקנס", "ילד יתום מנסה לשרוד ברחובות לונדון.", "בריטניה", 900],
    [1400, "תקוות גדולות", "צ'רלס דיקנס", "פיפ הצעיר חולם להפוך לג'נטלמן.", "בריטניה", 1050],
    [1342, "גאווה ודעה קדומה", "ג'יין אוסטן", "אליזבת בנט החריפה מול מר דארסי הגאה.", "בריטניה", 700],
    [1260, "ג'יין אייר", "שרלוט ברונטה", "יתומה עצמאית הופכת לאומנת באחוזה מלאת סודות.", "בריטניה", 1100],
    [768, "אנקת גבהים", "אמילי ברונטה", "סיפור סוער בערבות יורקשייר.", "בריטניה", 680],
    [308, "שלושה בסירה אחת", "ג'רום ק. ג'רום", "שלושה חברים וכלב יוצאים לשיט מצחיק על התמזה.", "בריטניה", 400],
    [76, "הרפתקאות האקלברי פין", "מארק טוויין", "האק וג'ים שטים על רפסודה במורד המיסיסיפי.", "ארה״ב", 660],
    [1727, "האודיסאה", "הומרוס", "מסעו הארוך של אודיסאוס בחזרה הביתה.", "יוון", 700],
    [996, "דון קישוט", "מיגל דה סרוואנטס", "אביר חולמני ונושא כליו נאבקים בטחנות רוח.", "ספרד", 2300],
    [1524, "המלט", "ויליאם שייקספיר", "נסיך דנמרק מתלבט אם לנקום את מות אביו.", "בריטניה", 200],
    [1513, "רומיאו ויוליה", "ויליאם שייקספיר", "אהבה בין בני שתי משפחות יריבות.", "בריטניה", 160],
    [1533, "מקבת", "ויליאם שייקספיר", "שאיפה לכוח שמובילה לחורבן.", "בריטניה", 130],
    [1184, "הרוזן ממונטה כריסטו", "אלכסנדר דיומא", "אסיר חף מפשע בורח, מתעשר ומתכנן צדק.", "צרפת", 2800],
    [1257, "שלושת המוסקטרים", "אלכסנדר דיומא", "אחד בשביל כולם, כולם בשביל אחד.", "צרפת", 1400],
    [135, "עלובי החיים", "ויקטור הוגו", "ז'אן ולז'אן והדרך הארוכה לחיים חדשים.", "צרפת", 3400],
    [2554, "החטא ועונשו", "פיודור דוסטויבסקי", "סטודנט עני ומצפון שאינו נותן מנוח.", "רוסיה", 1300],
    [1399, "אנה קרנינה", "לב טולסטוי", "רומן גדול על אהבה וחברה ברוסיה.", "רוסיה", 2100],
    [2600, "מלחמה ושלום", "לב טולסטוי", "רוסיה בימי מלחמות נפוליאון.", "רוסיה", 3500],
    [2413, "מאדאם בובארי", "גוסטב פלובר", "אישה כפרית רודפת אחר חלומות.", "צרפת", 700],
    [1081, "נפשות מתות", "ניקולאי גוגול", "נוכל מקסים קונה איכרים שכבר אינם בחיים.", "רוסיה", 800],
  ] as [number, string, string, string, string, number][]).map(([id, title, author, description, country, minutes]) =>
    pd({ id, title, author, description: `${description} (קלאסיקה לקוראים בוגרים; הטקסט המלא באנגלית.)`, country, minutes, genres: ["classics"], ages: "14+" })),
];

export const LANGUAGES: { id: string; label: string; dir: "rtl" | "ltr" }[] = [
  { id: "he", label: "עברית", dir: "rtl" },
  { id: "en", label: "English · אנגלית", dir: "ltr" },
  { id: "ar", label: "العربية · ערבית", dir: "rtl" },
  { id: "ru", label: "Русский · רוסית", dir: "ltr" },
  { id: "fr", label: "Français · צרפתית", dir: "ltr" },
  { id: "es", label: "Español · ספרדית", dir: "ltr" },
  { id: "de", label: "Deutsch · גרמנית", dir: "ltr" },
  { id: "it", label: "Italiano · איטלקית", dir: "ltr" },
  { id: "pt", label: "Português · פורטוגזית", dir: "ltr" },
  { id: "zh", label: "中文 · סינית", dir: "ltr" },
  { id: "ja", label: "日本語 · יפנית", dir: "ltr" },
  { id: "ko", label: "한국어 · קוריאנית", dir: "ltr" },
  { id: "uk", label: "Українська · אוקראינית", dir: "ltr" },
  { id: "tr", label: "Türkçe · טורקית", dir: "ltr" },
  { id: "hi", label: "हिन्दी · הינדי", dir: "ltr" },
  { id: "nl", label: "Nederlands · הולנדית", dir: "ltr" },
  { id: "pl", label: "Polski · פולנית", dir: "ltr" },
  { id: "am", label: "አማርኛ · אמהרית", dir: "ltr" },
  { id: "fa", label: "فارسی · פרסית", dir: "rtl" },
  { id: "sv", label: "Svenska · שוודית", dir: "ltr" },
];
export const languageLabel = (id: string) => LANGUAGES.find((l) => l.id === id)?.label.split(" · ").pop() || id;
export const languageDir = (id: string): "rtl" | "ltr" => LANGUAGES.find((l) => l.id === id)?.dir || "ltr";
