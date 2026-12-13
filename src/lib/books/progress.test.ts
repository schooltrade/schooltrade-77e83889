import { describe, expect, test } from "bun:test";
import { favoriteGenres, readingStats, readingStreak, type ShelfState } from "./progress";
import { paginate, pageForPosition } from "./format";

const s = (p: Partial<ShelfState>): ShelfState => ({ book_key: "k", status: "none", favorite: false, saved: false, collections: [], position: {}, bookmarks: [], highlights: [], pages_read: 0, progress: 0, book_meta: {}, ...p });

describe("reading progress", () => {
  test("streak counts consecutive days ending today or yesterday", () => {
    expect(readingStreak(["2026-12-11", "2026-12-12", "2026-12-13"], "2026-12-13")).toBe(3);
    expect(readingStreak(["2026-12-11", "2026-12-12"], "2026-12-13")).toBe(2);
    expect(readingStreak(["2026-12-10"], "2026-12-13")).toBe(0);
  });
  test("finishing books from three genres earns the explorer achievement", () => {
    const stats = readingStats([s({ status: "finished", book_meta: { genres: ["funny"] } }), s({ status: "finished", book_meta: { genres: ["mystery"] } }), s({ status: "finished", book_meta: { genres: ["fantasy"] } })], [], "2026-12-13");
    expect(stats.finished).toBe(3);
    expect(stats.achievements.find((a) => a.id === "explorer")?.earned).toBe(true);
    expect(stats.achievements.find((a) => a.id === "five-books")?.earned).toBe(false);
  });
  test("no recommendations are invented without reading history", () => {
    expect(favoriteGenres([s({ status: "reading", book_meta: { genres: ["funny"] } })])).toEqual([]);
    expect(favoriteGenres([s({ favorite: true, book_meta: { genres: ["mystery"] } })])).toEqual(["mystery"]);
  });
});

describe("book pages", () => {
  const chapters = [{ title: "א", html: Array.from({ length: 12 }, (_, i) => `<p>${"מילה ".repeat(60)}${i}</p>`).join("") }, { title: "ב", html: "<p>קצר</p><hr data-page-break=\"true\"><p>אחרי שבירה</p>" }];
  test("every chapter starts a new page and page breaks split pages", () => {
    const pages = paginate(chapters, 1200);
    const second = pages.filter((p) => p.chapter === 1);
    expect(second[0].chapterStart).toBe(true);
    expect(second.length).toBe(2);
    expect(second[1].html).toContain("אחרי שבירה");
  });
  test("a saved position reopens on the page that holds it, whatever the text size", () => {
    for (const budget of [700, 1200, 2400]) {
      const pages = paginate(chapters, budget);
      const p = pages[pageForPosition(pages, 0, 7)];
      expect(p.chapter).toBe(0);
      expect(p.firstBlock).toBeLessThanOrEqual(7);
      expect(p.html).toContain("7</p>");
    }
  });
});
