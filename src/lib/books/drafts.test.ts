import { expect, test } from "bun:test";
import { migrateLegacyDrafts } from "./drafts";

test("old plain-text drafts are kept as a first chapter with their visibility", () => {
  const out = migrateLegacyDrafts([{ id: "d1", title: "הספר שלי", content: "שורה <אחת>\n\nפסקה שנייה", visibility: "private" }, { id: "d2", title: "", content: "" }], "דנה");
  expect(out.length).toBe(1);
  expect(out[0].title).toBe("הספר שלי");
  expect(out[0].isPublic).toBe(false);
  expect(out[0].chapters[0].html).toBe("<p>שורה &lt;אחת&gt;</p><p>פסקה שנייה</p>");
});
