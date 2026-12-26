import { defineMcp } from "@lovable.dev/mcp-js";
import listSchoolNews from "./tools/list-school-news";
import listBooks from "./tools/list-books";

export default defineMcp({
  name: "schooltrade-mcp",
  title: "Schooltrade",
  version: "0.1.0",
  instructions:
    "Tools for Schooltrade. Use `list_school_news` for the latest school announcements, and `list_books` for the library. All content is in Hebrew.",
  tools: [listSchoolNews, listBooks],
});
