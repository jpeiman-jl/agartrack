import { describe, expect, it } from "vitest";
import { getReadingTimeMinutes, getTableOfContents, slugifyHeading } from "./blog-utils";

describe("blog utilities", () => {
  it("calculates a minimum one-minute reading time and rounds up", () => {
    expect(getReadingTimeMinutes("A short note with only a few words.")).toBe(1);
    const longArticle = Array.from({ length: 401 }, (_, index) => `word${index}`).join(" ");
    expect(getReadingTimeMinutes(longArticle)).toBe(3);
  });

  it("creates stable heading IDs, strips inline markdown, and disambiguates duplicates", () => {
    expect(slugifyHeading("Café & Tree Care")).toBe("cafe-tree-care");
    expect(getTableOfContents("## Growth **notes**\n### Field checks\n## Growth notes")).toEqual([
      { id: "growth-notes", title: "Growth notes", level: 2 },
      { id: "field-checks", title: "Field checks", level: 3 },
      { id: "growth-notes-1", title: "Growth notes", level: 2 }
    ]);
  });

  it("ignores non-heading lines and level-one titles in the table of contents", () => {
    expect(getTableOfContents("# Article title\n\nText\n#### Deep heading\n## Section")).toEqual([
      { id: "section", title: "Section", level: 2 }
    ]);
  });
});
