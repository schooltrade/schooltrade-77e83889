import { expect, test } from "bun:test";
import { HEBREW_BOOKS, hebrewSource, cleanHebrewText } from "./hebrewBooks";

test("only the curated public-domain Hebrew editions can be fetched", () => {
  expect(HEBREW_BOOKS).toHaveLength(8);
  expect(hebrewSource("by:34262")).toBe("https://raw.githubusercontent.com/projectbenyehuda/public_domain_dump/master/txt_stripped/p1045/m34262.txt");
  expect(hebrewSource("by:999999")).toBeNull();
  expect(hebrewSource("by:../private")).toBeNull();
  expect(hebrewSource("cat:hp-1")).toBeNull();
});

test("archive cleanup preserves story and notes without treating them as HTML", () => {
  expect(cleanHebrewText("סיפור\r\n\r\n1.jpg\r\n\r\nטקסט <script>\r\n\r\nהערה &nbsp;↩︎\r\nאת הטקסט[ים] לעיל הפיקו מתנדבי פרויקט בן־יהודה באינטרנט.")).toBe("סיפור\n\nטקסט <script>\n\nהערה  ↩︎");
});