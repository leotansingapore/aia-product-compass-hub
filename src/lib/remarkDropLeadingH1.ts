// The lesson page header already shows the title, and most lesson files open
// with "# <same title>", so the body would repeat it. Drops only a leading H1;
// later H1s (Product Mastery parts) stay. Render-time only, the file is untouched.
export function remarkDropLeadingH1() {
  return (tree: { children: Array<{ type: string; depth?: number }> }) => {
    const first = tree.children[0];
    if (first?.type === "heading" && first.depth === 1) tree.children.shift();
  };
}
