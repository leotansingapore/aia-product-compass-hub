import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import RecommendedOrder, { PreRnfTopCard, type Step } from "./RecommendedOrder";

const step = (key: string, kind: Step["kind"], title: string, done: boolean): Step => ({
  key, kind, title, done, to: `/to/${key}`,
});

const steps: Step[] = [
  step("w1", "training", "Week 1: Foundations", true),
  step("m9", "cmfas", "M9: Life Insurance", true),
  step("a1", "assignment", "Assignment 1: Your why", false),
  step("hi", "cmfas", "HI: Health Insurance", false),
];

describe("PreRnfTopCard (F129)", () => {
  it("lists the papers and links the first unfinished step", () => {
    render(<MemoryRouter><PreRnfTopCard steps={steps} /></MemoryRouter>);
    // Chips show the short code but announce the full paper name.
    expect(screen.getByRole("link", { name: /^Passed,\s*M9: Life Insurance$/ }).getAttribute("href")).toBe("/to/m9");
    expect(screen.getByRole("link", { name: "HI: Health Insurance" })).toBeTruthy();
    expect(screen.getByText("Next, step 3 of 4")).toBeTruthy();
    expect(screen.getByText("Assignment 1: Your why")).toBeTruthy();
    expect(screen.getByRole("link", { name: /^Continue to step 3$/ }).getAttribute("href")).toBe("/to/a1");
  });

  it("says the path is finished when every step is done", () => {
    render(<MemoryRouter><PreRnfTopCard steps={steps.map((s) => ({ ...s, done: true }))} /></MemoryRouter>);
    expect(screen.getByText("All 4 steps done")).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Continue/ })).toBeNull();
  });

  it("says Start when nothing is done yet", () => {
    render(<MemoryRouter><PreRnfTopCard steps={steps.map((s) => ({ ...s, done: false }))} /></MemoryRouter>);
    expect(screen.getByRole("link", { name: /^Start$/ }).getAttribute("href")).toBe("/to/w1");
  });

  it("stays hidden until the steps load", () => {
    const { container } = render(<MemoryRouter><PreRnfTopCard steps={[]} /></MemoryRouter>);
    expect(container.innerHTML).toBe("");
  });
});

describe("RecommendedOrder", () => {
  it("marks the current step without repeating the top card's button", () => {
    render(<MemoryRouter><RecommendedOrder steps={steps} /></MemoryRouter>);
    expect(screen.queryByText(/Start next/)).toBeNull();
    const current = screen.getByRole("link", { current: "step" });
    expect(current.getAttribute("href")).toBe("/to/a1");
  });
});
