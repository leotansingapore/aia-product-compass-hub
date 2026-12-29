import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { unified } from "unified";
import { coreMarkdown, rehypeReadLater } from "@/lib/rehypeReadLater";
import { readMinutes } from "@/lib/readMinutes";
import { parseFrontmatter, stripAppendix } from "./parse";

const root = join(process.cwd(), "docs/first-60-days");
const days = readdirSync(root)
  .filter((dir) => /^week-\d+$/.test(dir))
  .flatMap((dir) => readdirSync(join(root, dir)).filter((f) => /^day-\d+\.md$/.test(f)).map((f) => join(root, dir, f)))
  .map((path) => {
    const { frontmatter, body } = parseFrontmatter(readFileSync(path, "utf8"));
    return { day: frontmatter.day, titles: frontmatter.read_later ?? [], markdown: stripAppendix(body) };
  })
  .sort((a, b) => a.day - b.day);

describe("First 60 Days read later sections", () => {
  it("covers all 60 days", () => expect(days).toHaveLength(60));

  it.each(days.filter((d) => d.titles.length > 0))("day $day names real, separate headings", ({ titles, markdown }) => {
    for (const title of titles) {
      expect(coreMarkdown(markdown, [title]).length, title).toBeLessThan(markdown.length);
    }
  });

  it.each(days)("day $day keeps its core to about ten minutes", ({ titles, markdown }) => {
    expect(readMinutes(coreMarkdown(markdown, titles))).toBeLessThanOrEqual(10);
  });
});

const h = (tagName: string, id: string, value: string) => ({
  type: "element", tagName, properties: { id }, children: [{ type: "text", value }],
});
const p = (value: string) => ({ type: "element", tagName: "p", properties: {}, children: [{ type: "text", value }] });

describe("rehypeReadLater", () => {
  it("moves a named section, with its sub-headings and id, to the end", () => {
    const tree = {
      type: "root",
      children: [h("h2", "a", "A"), p("one"), h("h2", "b", 'The "B" part'), p("two"), h("h3", "b1", "B1"), p("three"), h("h2", "c", "C"), p("four")],
    };
    const out = unified().use(rehypeReadLater as never, { titles: ['The "B" part'] } as never).runSync(tree as never) as unknown as typeof tree;
    expect(out.children.map((n) => n.tagName)).toEqual(["h2", "p", "h2", "p", "section"]);
    const details = (out.children[4] as unknown as { children: Array<{ tagName: string; properties: { id?: string }; children: unknown[] }> }).children[2];
    expect(details.tagName).toBe("details");
    expect(details.properties.id).toBe("b");
    expect(JSON.stringify(details.children)).toContain("three");
    expect(JSON.stringify(details.children)).not.toContain("four");
  });
  it("leaves a day with no list alone", () => {
    expect(coreMarkdown("## A\ntext")).toBe("## A\ntext");
  });
  it("ignores a heading-like line inside a code block", () => {
    expect(coreMarkdown("## A\n```\n## B\n```\n## B\nx\n## C", ["B"])).toBe("## A\n```\n## B\n```\n## C");
  });
});
