/**
 * Day pages keep a ten-minute core and fold the longer sections into a "Read later" list
 * at the end. The day's frontmatter names the sections to fold, by heading text:
 *
 *   read_later:
 *     - 'Scripts Library'
 *
 * The page folds the rendered tree, not the markdown, so every heading keeps the id that
 * search results and shared links point to.
 */
type HastNode = {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastNode[];
};

const WORDS_PER_MINUTE = 200;

const normalise = (text: string) => text.replace(/[*_`\\]/g, "").replace(/\s+/g, " ").trim();

const textOf = (node: HastNode): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(textOf).join(" ");

const headingText = (node: HastNode): string =>
  node.type === "text" ? (node.value ?? "") : (node.children ?? []).map(headingText).join("");

const headingLevel = (node: HastNode): number => {
  const match = node.type === "element" ? /^h([1-6])$/.exec(node.tagName ?? "") : null;
  return match ? Number(match[1]) : 0;
};

const element = (
  tagName: string,
  className: string,
  children: HastNode[],
  properties: Record<string, unknown> = {},
): HastNode => ({
  type: "element",
  tagName,
  properties: { ...properties, className: className.split(" ") },
  children,
});

const text = (value: string): HastNode => ({ type: "text", value });

export function rehypeReadLater(options: { titles: string[] }) {
  const titles = new Set(options.titles.map(normalise));
  return (tree: HastNode) => {
    if (titles.size === 0) return;
    const core: HastNode[] = [];
    const folded: HastNode[] = [];
    let open: { level: number; heading: HastNode; body: HastNode[] } | null = null;

    const close = () => {
      if (!open) return;
      const words = open.body.map(textOf).join(" ").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
      folded.push(
        element(
          "details",
          "group my-0 border-t border-border/60",
          [
            element(
              "summary",
              "flex min-h-11 cursor-pointer items-center justify-between gap-3 py-3 font-semibold text-foreground",
              [
                element("span", "", [text(normalise(headingText(open.heading)))]),
                element("span", "flex shrink-0 items-center gap-2 text-xs font-normal text-muted-foreground", [
                  element("span", "", [text(`${minutes} min`)]),
                  element(
                    "span",
                    "text-xl leading-none text-primary transition-transform group-open:rotate-45",
                    [text("+")],
                    { ariaHidden: "true" },
                  ),
                ]),
              ],
            ),
            ...open.body,
          ],
          { id: open.heading.properties?.id },
        ),
      );
      open = null;
    };

    for (const node of tree.children ?? []) {
      const level = headingLevel(node);
      if (open && level > 0 && level <= open.level) close();
      if (!open && level > 1 && titles.has(normalise(headingText(node)))) {
        open = { level, heading: node, body: [] };
      } else if (open) {
        open.body.push(node);
      } else {
        core.push(node);
      }
    }
    close();
    if (folded.length === 0) return;

    // A rule left hanging where the first folded section used to start.
    while (core.length > 0) {
      const last = core[core.length - 1];
      if (last.tagName === "hr" || (last.type === "text" && !last.value?.trim())) core.pop();
      else break;
    }
    tree.children = [
      ...core,
      element("section", "mt-10", [
        element("h2", "", [text("Read later")]),
        element("p", "", [
          text("That's today's core. These go deeper. Open them this week, or when you need them. The quiz can ask about them."),
        ]),
        ...folded,
      ]),
    ];
  };
}

/** The markdown left for the ten-minute core once the read-later sections are taken out. */
export function coreMarkdown(markdown: string, titles: string[] = []): string {
  if (titles.length === 0) return markdown;
  const wanted = new Set(titles.map(normalise));
  let inFence = false;
  let foldedLevel = 0;
  return markdown
    .split("\n")
    .filter((line) => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      const match = inFence ? null : /^(#{1,6})\s+(.+?)\s*$/.exec(line);
      if (match) {
        const level = match[1].length;
        if (foldedLevel && level <= foldedLevel) foldedLevel = 0;
        if (!foldedLevel && level > 1 && wanted.has(normalise(match[2]))) foldedLevel = level;
      }
      return foldedLevel === 0;
    })
    .join("\n");
}
