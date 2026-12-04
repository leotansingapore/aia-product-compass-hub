import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ReactMarkdown from "react-markdown";
import { createElement } from "react";
import { remarkDropLeadingH1 } from "./remarkDropLeadingH1";

const html = (md: string) =>
  renderToStaticMarkup(createElement(ReactMarkdown, { remarkPlugins: [remarkDropLeadingH1] }, md));

describe("remarkDropLeadingH1", () => {
  it("drops the H1 that opens the body", () => {
    expect(html("\n# Day 3 - Title\n\nBody text")).toBe("<p>Body text</p>");
  });
  it("keeps later H1s and a body that opens with something else", () => {
    expect(html("# Title\n\nIntro\n\n# Part 2")).toBe("<p>Intro</p>\n<h1>Part 2</h1>");
    expect(html("## Section\n\n# Part 2")).toBe("<h2>Section</h2>\n<h1>Part 2</h1>");
  });
});
