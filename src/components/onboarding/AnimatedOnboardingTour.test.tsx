import { describe, it, expect, vi, afterEach } from "vitest";
import { act, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AnimatedOnboardingTour } from "./AnimatedOnboardingTour";

vi.mock("@/hooks/useSimplifiedAuth", () => ({ useSimplifiedAuth: () => ({ user: { id: "u1", email: "sam@example.com" } }) }));
vi.mock("@/hooks/useMyName", () => ({ useMyName: () => ({ name: "Sam", initial: "S" }) }));

const withHover = (hover: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: q.includes("hover: hover") ? hover : false, media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
};

const renderTour = () =>
  render(
    <MemoryRouter>
      <AnimatedOnboardingTour open onClose={() => {}} />
    </MemoryRouter>,
  );

describe("welcome tour pacing (F65, F118)", () => {
  afterEach(() => vi.useRealTimers());

  it("waits for Next on a phone", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    withHover(false);
    renderTour();
    act(() => vi.advanceTimersByTime(20_000));
    // Four slides, none about stages an Explorer cannot open yet.
    expect(screen.getByText("1 / 4")).toBeTruthy();
  });

  it("still moves on by itself with a mouse", () => {
    vi.useFakeTimers({ toFake: ["requestAnimationFrame", "cancelAnimationFrame", "performance"] });
    withHover(true);
    renderTour();
    act(() => vi.advanceTimersByTime(9_500));
    expect(screen.getByText(/^2 \/ \d+$/)).toBeTruthy();
  });
});
