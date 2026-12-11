import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { act } from "react";
import { toast } from "sonner";
import TestimonialGenerator from "./TestimonialGenerator";

vi.mock("@/hooks/useSimplifiedAuth", () => ({
  useSimplifiedAuth: () => ({ user: { id: "test-user" } }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

function renderTool() {
  return render(
    <HelmetProvider>
      <MemoryRouter>
        <TestimonialGenerator />
      </MemoryRouter>
    </HelmetProvider>,
  );
}

describe("TestimonialGenerator", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(toast.success).mockClear();
  });

  const lastUndo = () => {
    const opts = vi.mocked(toast.success).mock.calls.at(-1)?.[1] as { action?: { label: string; onClick: () => void } };
    expect(opts?.action?.label).toBe("Undo");
    return opts.action!.onClick;
  };
  const values = () =>
    screen.getAllByLabelText(/^Statement \d+$/).map((field) => (field as HTMLTextAreaElement).value);

  it("removes a statement at once and Undo puts it back once, in its place", () => {
    renderTool();
    const before = values();
    fireEvent.click(screen.getAllByRole("button", { name: "Remove statement" })[1]);
    expect(values()).toHaveLength(before.length - 1);
    const undo = lastUndo();
    act(() => { undo(); undo(); });
    expect(values()).toEqual(before);
  });

  it("resets to starters without a blocking confirm and Undo brings the custom bank back", () => {
    const confirmSpy = vi.spyOn(window, "confirm");
    renderTool();
    const input = screen.getByPlaceholderText(/Add your own statement/i);
    fireEvent.change(input, { target: { value: "Custom line." } });
    fireEvent.click(screen.getByRole("button", { name: /^Add$/i }));
    fireEvent.click(screen.getByRole("button", { name: /Reset to starters/i }));
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(screen.queryByDisplayValue("Custom line.")).not.toBeInTheDocument();
    act(() => lastUndo()());
    expect(screen.getByDisplayValue("Custom line.")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("seeds the starter statement bank on first load", () => {
    renderTool();
    expect(screen.getByRole("heading", { name: /Testimonial Generator/i })).toBeInTheDocument();
    // A known starter statement is present as an editable input value.
    expect(
      screen.getByDisplayValue(/Professional and reliable from the first meeting/i),
    ).toBeInTheDocument();
    // All 16 starters included by default.
    expect(screen.getByText(/16 included/i)).toBeInTheDocument();
  });

  it("adds a custom statement", () => {
    renderTool();
    const input = screen.getByPlaceholderText(/Add your own statement/i);
    fireEvent.change(input, { target: { value: "Made my parents feel at ease too." } });
    fireEvent.click(screen.getByRole("button", { name: /^Add$/i }));
    expect(screen.getByDisplayValue("Made my parents feel at ease too.")).toBeInTheDocument();
    expect(screen.getByText(/17 included/i)).toBeInTheDocument();
  });

  it("untick reduces the included count", () => {
    renderTool();
    const firstToggle = screen.getAllByLabelText(/^Include statement \d+$/)[0];
    fireEvent.click(firstToggle);
    expect(screen.getByText(/15 included/i)).toBeInTheDocument();
  });

  it("assembles a testimonial from picked statements in the preview", () => {
    renderTool();
    const preview = screen.getByText(/what your client sees/i).closest("div")!.parentElement!
      .parentElement as HTMLElement;
    // Tick the first two client-preview checkboxes.
    const previewBoxes = within(preview).getAllByRole("checkbox");
    fireEvent.click(previewBoxes[0]);
    fireEvent.click(previewBoxes[1]);
    expect(screen.getByText(/Their testimonial/i)).toBeInTheDocument();
  });

  it("persists the bank to localStorage", () => {
    renderTool();
    const input = screen.getByPlaceholderText(/Add your own statement/i);
    fireEvent.change(input, { target: { value: "Persisted line." } });
    fireEvent.click(screen.getByRole("button", { name: /^Add$/i }));
    const saved = localStorage.getItem("testimonial-generator-v1:test-user");
    expect(saved).toBeTruthy();
    expect(saved).toContain("Persisted line.");
  });
});
