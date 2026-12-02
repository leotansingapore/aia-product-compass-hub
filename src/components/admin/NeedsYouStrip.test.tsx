import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const counts: Record<string, number> = {};
const failing = new Set<string>();
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        eq: async () =>
          failing.has(table)
            ? { count: null, error: { message: "network down" } }
            : { count: counts[table] ?? 0, error: null },
      }),
    }),
  },
}));

import { NeedsYouStrip } from "./NeedsYouStrip";

function renderStrip() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <NeedsYouStrip />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("NeedsYouStrip", () => {
  beforeEach(() => {
    for (const k of Object.keys(counts)) delete counts[k];
    failing.clear();
  });

  it("says the check failed instead of showing an empty strip", async () => {
    failing.add("feedback_submissions");
    renderStrip();
    expect(await screen.findByText(/Couldn't check for pending tier requests and feedback/)).toBeTruthy();
  });

  it("links each waiting count to its admin tab", async () => {
    counts.tier_upgrade_requests = 2;
    counts.feedback_submissions = 1;
    renderStrip();
    expect((await screen.findByText(/2 tier requests to review/)).closest("a")?.getAttribute("href")).toBe("/admin?tab=tier-requests");
    expect(screen.getByText(/1 pending feedback/).closest("a")?.getAttribute("href")).toBe("/admin?tab=feedback");
  });

  it("shows only the count that is waiting", async () => {
    counts.feedback_submissions = 3;
    renderStrip();
    await screen.findByText(/3 pending feedback/);
    expect(screen.queryByText(/tier request/)).toBeNull();
  });

  it("renders nothing when nothing is waiting", async () => {
    const { container } = renderStrip();
    await new Promise((r) => setTimeout(r, 20));
    expect(container.textContent).toBe("");
  });
});
