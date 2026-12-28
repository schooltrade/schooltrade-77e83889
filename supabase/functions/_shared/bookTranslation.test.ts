import { expect, test } from "bun:test";
import { translationInput, validTranslation } from "./bookTranslation";

test("chapter titles are included in translation input and escaped", () => {
  expect(translationInput("A & B", "<p>Hello</p>", 0)).toBe("<h2>A &amp; B</h2><p>Hello</p>");
  expect(translationInput("Title", "<p>Hello</p>", 1)).toBe("<p>Hello</p>");
});
test("translations preserve all formatting and illustrations", () => {
  const s = '<h2>Title</h2><p><b>Hello</b></p><img src="https://example.com/a.png">';
  expect(validTranslation(s, '<h2>כותרת</h2><p><b>שלום</b></p><img src="https://example.com/a.png">')).toBe(true);
  expect(validTranslation(s, '<h2>כותרת</h2><p>שלום</p>')).toBe(false);
  expect(validTranslation(s, s.replace("a.png", "b.png"))).toBe(false);
  expect(validTranslation("<p>Hello</p>", "<p></p>")).toBe(false);
});