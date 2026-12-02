import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let lookup: () => Promise<{ data: { user_id: string }[] | null; error: unknown }>;
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ in: () => lookup() }) }) },
}));

import { StaffAccountsSwitch, useStaffFilter } from "./StaffAccountsSwitch";

function Probe() {
  const { staffLoading } = useStaffFilter();
  return <p>{staffLoading ? "holding" : "showing"}</p>;
}

function renderWith(ui: React.ReactNode, url = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[url]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("staff filter", () => {
  beforeEach(() => {
    lookup = async () => ({ data: [], error: null });
  });

  it("holds the list until the staff lookup answers", async () => {
    let answer!: () => void;
    lookup = () => new Promise((r) => (answer = () => r({ data: [], error: null })));
    renderWith(<Probe />);
    expect(screen.getByText("holding")).toBeTruthy();
    answer();
    expect(await screen.findByText("showing")).toBeTruthy();
  });

  it("does not hold the list when staff are shown anyway", () => {
    lookup = () => new Promise(() => {});
    renderWith(<Probe />, "/?staff=1");
    expect(screen.getByText("showing")).toBeTruthy();
  });

  it("says the staff lookup failed next to the switch", async () => {
    lookup = async () => ({ data: null, error: { message: "network down" } });
    renderWith(<StaffAccountsSwitch checked={false} onCheckedChange={() => {}} />);
    expect(await screen.findByText(/Couldn't load the staff list/)).toBeTruthy();
  });
});
