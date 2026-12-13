import { describe, expect, test } from "bun:test";
import { sanitizeBookHtml, segmentChapter, splitBlocks, stripTags, textToChapters } from "./bookHtml";

describe("book HTML safety", () => {
  test("scripts, event handlers and javascript links never survive", () => {
    const out = sanitizeBookHtml('<p onclick="x()">hi<script>alert(1)</script></p><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">l</a><svg onload=alert(1)>');
    expect(out).not.toContain("script");
    expect(out).not.toContain("onerror");
    expect(out).not.toContain("onclick");
    expect(out).not.toContain("javascript");
    expect(out).toContain("<p>hi</p>");
  });
  test("keeps colors, markers, fonts, alignment and page breaks", () => {
    const out = sanitizeBookHtml('<p style="text-align: center; position: fixed"><span style="color: #e11d48; background-color: rgb(253, 224, 71); font-family: \'Amatic SC\'">צבע</span></p><hr data-page-break="true">');
    expect(out).toContain("color: #e11d48");
    expect(out).toContain("background-color: rgb(253, 224, 71)");
    expect(out).toContain("font-family: 'Amatic SC'");
    expect(out).toContain("text-align: center");
    expect(out).not.toContain("position");
    expect(out).toContain('data-page-break="true"');
  });
  test("css url() cannot be smuggled in", () => {
    expect(sanitizeBookHtml('<span style="background-color: url(http://e)">a</span>')).toBe("<span>a</span>");
  });
});

describe("book structure", () => {
  test("gutenberg text splits into chapters in order", () => {
    const body = "word ".repeat(100);
    const chapters = textToChapters(`CHAPTER I\n\n${body}\n\nCHAPTER II\n\n${body}second`);
    expect(chapters.map((c) => c.title)).toEqual(["CHAPTER I", "CHAPTER II"]);
    expect(stripTags(chapters[1].html)).toContain("second");
  });
  test("translation segments keep every block exactly once and in order", () => {
    const html = Array.from({ length: 30 }, (_, i) => `<p>${"x".repeat(400)}${i}</p>`).join("");
    const segments = segmentChapter(html, 4500);
    expect(segments.length).toBeGreaterThan(1);
    expect(segments.join("")).toBe(html);
    expect(splitBlocks(segments.join("")).length).toBe(30);
  });
});
