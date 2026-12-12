// Which nav entry a page lights up. Shared by the phone bar, the desktop top bar and the admin sidebar.

/** Sales Playbooks lights up on its hub and on every page reached from it. */
export const SALES_PLAYBOOK_ROUTES = [
  "/library/playbooks",
  "/sales-playbooks",
  "/scripts",
  "/servicing",
  "/objections",
  "/playbooks",
  "/flows",
  "/appointment-flows",
  "/concept-cards",
  "/case-vault",
  "/drawings-playbook",
];

/** Pages with no nav entry of their own light the entry they are opened from. */
const SECTION_PAGES: Record<string, string[]> = {
  "/library": ["/question-banks", "/review-bank", "/review-all", "/category/", "/product/", "/cheat-sheets/"],
  "/cmfas-exams": ["/cmfas/"],
  "/admin": ["/team-progress"],
};

export const inSection = (href: string, pathname: string) =>
  pathname.startsWith(href) || (SECTION_PAGES[href] ?? []).some((p) => pathname.startsWith(p));

/** Where Back goes on a screen opened cold (deep link, restored route: no in-app history behind it): one level up the
 * path, with "day/3" and "video/x" counting as one level; a tool goes to the list it sits in. Paths whose parent is
 * not a page go to the section that lists them. */
export function logicalParent(pathname: string): string {
  if (/^\/product\/[^/]+\/exam\/?$/.test(pathname)) return "/question-banks"; // as the exam's own back button
  const tool = pathname.match(/^(.*)\/[^/]+\/tool(\/|$)/);
  if (tool) return tool[1]; // a tool's slug is not always an assignment page (audience-differentiation)
  const parts = pathname.split("/").filter(Boolean);
  parts.pop();
  if (["day", "recap", "reference", "video", "view", "feedback", "share"].includes(parts[parts.length - 1])) parts.pop();
  const parent = "/" + parts.join("/");
  if (parent === "/learning-track/admin") return "/"; // only redirects to its first tab, so Back would do nothing
  if (/^\/(category|product)$/.test(parent)) return "/library";
  if (/^\/cheat-sheets\/[^/]+$/.test(parent)) return "/library/cheat-sheets";
  if (/^\/cmfas(\/(module|chat))?$/.test(parent)) return "/cmfas-exams";
  return parent;
}
