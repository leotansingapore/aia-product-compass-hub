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
