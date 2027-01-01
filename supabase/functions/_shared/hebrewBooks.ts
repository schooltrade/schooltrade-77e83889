// Curated public-domain editions from Project Ben-Yehuda's public_domain_dump.
// Source permission: https://github.com/projectbenyehuda/public_domain_dump
// Keep source paths server-controlled; never fetch a caller-supplied URL.
export const HEBREW_BOOKS = [
  { id: 34262, path: "p1045/m34262", title: "עליסה בארץ הנפלאות", author: "לואיס קרול", translator: "אריה ליב סמיאטיצקי", genres: ["fantasy", "classics"], ages: "9-12", description: "אליס בארץ הפלאות בתרגום עברי היסטורי מלא — מסע בעקבות השפן אל עולם משונה." },
  { id: 11440, path: "p491/m11440", title: "פינוקיו: קורותיו של ילד־עץ", author: "קרלו קולודי", translator: "ישראל דושמן", genres: ["fantasy", "adventure", "classics"], ages: "9-12", description: "בובת העץ השובבה והרפתקאותיה בתרגום עברי היסטורי מלא." },
  { id: 4621, path: "p115/m4621", title: "הלב", author: "אדמונדו דה אמיצ'יס", translator: 'מנחם מבש"ן', genres: ["school", "friendship", "classics"], ages: "9-12", description: "יומן של שנת לימודים, חברים ומעשי אומץ באיטליה. תרגום עברי היסטורי." },
  { id: 8761, path: "p59/m8761", title: "מאורעות תום", author: "מארק טוויין", translator: "ישראל חיים טביוב", genres: ["adventure", "funny", "classics"], ages: "11-14", description: "הרפתקאות תום סוייר בתרגום עברי היסטורי — שובבות, חברות ותעלומות." },
  { id: 3718, path: "p22/m3718", title: "סביב הארץ בשמונים יום", author: "ז'ול ורן", translator: "אליעזר בן־יהודה", genres: ["adventure", "classics"], ages: "11-14", description: "המרוץ של פיליאס פוג סביב העולם בתרגום העברי ההיסטורי." },
  { id: 3274, path: "p7/m3274", title: "בן המלך והעני", author: "מארק טוויין", translator: "אהרן דוד מרקסון", genres: ["adventure", "classics"], ages: "11-14", description: "שני נערים דומים מחליפים חיים באנגליה של פעם. תרגום עברי היסטורי מלא." },
  { id: 181, path: "p89/m181", title: "שלמה המלך והדבורה", author: "חיים נחמן ביאליק", translator: "", genres: ["fairytales", "classics"], ages: "9-12", description: "אגדה עברית קצרה על מלך חכם ודבורה קטנה שמחזירה טובה." },
  { id: 8233, path: "p142/m8233", title: "בגדי המלך החדשים", author: "הנס כריסטיאן אנדרסן", translator: "דוד פרישמן", genres: ["fairytales", "funny", "classics"], ages: "9-12", description: "האגדה על המלך, החייטים והילד שאומר את האמת, בתרגום עברי היסטורי." },
];

export function hebrewSource(key: string) {
  const book = HEBREW_BOOKS.find(b => key === `by:${b.id}`);
  return book ? `https://raw.githubusercontent.com/projectbenyehuda/public_domain_dump/master/txt_stripped/${book.path}.txt` : null;
}

/** Remove only archive footer/image filenames; retain the actual edition and its notes. */
export function cleanHebrewText(raw: string) {
  return raw.replace(/\r\n/g, "\n").split(/את הטקסט\[ים\] לעיל הפיקו מתנדבי פרויקט/)[0]
    .replace(/^\s*\d+\.(?:jpg|png)\s*$/gmi, "").replace(/&nbsp;/g, " ").trim();
}