import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProfileSection } from "./ProfileSection";
import { useMyName } from "@/hooks/useMyName";

const row = { id: "p1", user_id: "u1", email: "qa-hub-new-2@example.com", display_name: "Darren Ng", first_name: null, last_name: null, avatar_url: null };

vi.mock("@/hooks/useSimplifiedAuth", () => ({
  useSimplifiedAuth: () => ({ user: { id: "u1", email: "qa-hub-new-2@example.com" }, signOut: vi.fn() }),
}));
vi.mock("@/hooks/useSimpleAuthOperations", () => ({ useSimpleAuthOperations: () => ({}) }));
vi.mock("@/integrations/supabase/client", () => {
  // Every query chain resolves to the profile row; the stats counts read count: 0.
  const chain: unknown = new Proxy(() => {}, {
    get: (_t, k) => (k === "then" ? (done: (v: unknown) => void) => done({ data: row, error: null, count: 0 }) : chain),
    apply: () => chain,
  });
  return { supabase: { from: () => chain } };
});
// The form's own save writes to the database; the stub hands back the saved row the way it does.
vi.mock("./ProfileForm", () => ({
  ProfileForm: ({ profile, onSave }: { profile: typeof row; onSave: (p: typeof row) => void }) => (
    <button onClick={() => onSave({ ...profile, display_name: "Darren Tan" })}>save</button>
  ),
}));

function HeaderName() {
  return <span data-testid="header">{useMyName().name}</span>;
}

describe("ProfileSection", () => {
  it("a name saved on /account shows in the header at once", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <HeaderName />
        <ProfileSection />
      </QueryClientProvider>,
    );
    expect(await screen.findByText("Edit Profile")).toBeTruthy();
    expect(screen.getByTestId("header").textContent).toBe("Darren Ng");

    fireEvent.click(screen.getByText("Edit Profile"));
    fireEvent.click(screen.getByText("save"));

    await waitFor(() => expect(screen.getByTestId("header").textContent).toBe("Darren Tan"));
    expect(screen.getByRole("heading", { name: "Darren Tan" })).toBeTruthy();
  });
});
