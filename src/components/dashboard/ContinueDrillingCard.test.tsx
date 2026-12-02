import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

let lastRow: { product_slug: string } | null = null;
let canBanks = true;
const inArg = vi.fn();

vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useFeatureAccess", () => ({
  useFeatureAccess: () => ({ isAdminBypass: false, can: (f: string) => f === "question-banks" && canBanks }),
}));
vi.mock("@/integrations/supabase/client", () => {
  const chain: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) chain[m] = () => chain;
  chain.in = (...args: unknown[]) => (inArg(...args), chain);
  chain.maybeSingle = async () => ({ data: lastRow, error: null });
  return { supabase: { from: () => chain } };
});

import { ContinueDrillingCard } from "./ContinueDrillingCard";

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <div data-testid="home">
          <ContinueDrillingCard />
        </div>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe("ContinueDrillingCard", () => {
  beforeEach(() => {
    inArg.mockClear();
    canBanks = true;
  });

  it("links to the product study bank the learner drilled last", async () => {
    lastRow = { product_slug: "pro-achiever" };
    renderCard();
    const link = await screen.findByRole("link", { name: /Continue drilling/ });
    expect(link).toHaveAttribute("href", "/product/pro-achiever/study");
    expect(link).toHaveTextContent("Pro Achiever study bank");
    expect(inArg).toHaveBeenCalledWith("product_slug", expect.arrayContaining(["pro-achiever", "solitaire-pa"]));
  });

  it("shows nothing for a learner with no question bank activity", async () => {
    lastRow = null;
    renderCard();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("home")).toBeEmptyDOMElement();
  });

  it("shows nothing to someone whose tier does not open the question banks", async () => {
    lastRow = { product_slug: "pro-achiever" };
    canBanks = false;
    renderCard();
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.getByTestId("home")).toBeEmptyDOMElement();
  });
});
