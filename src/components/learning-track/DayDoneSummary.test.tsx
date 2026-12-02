import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DayDoneSummary } from "./DayDoneSummary";

describe("DayDoneSummary (F126)", () => {
  it("says what the day earned and opens the next day", () => {
    const onOpenNext = vi.fn();
    render(<DayDoneSummary dayNumber={3} points={5} nextDay={4} onOpenNext={onOpenNext} />);
    expect(screen.getByText("Day 3 done")).toBeTruthy();
    expect(screen.getByText("You earned 5 points. Day 4 is ready.")).toBeTruthy();
    // The Mark complete button it replaces is gone, so focus lands on the next step.
    expect(document.activeElement).toBe(screen.getByRole("button", { name: /Start Day 4/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start Day 4/ }));
    expect(onOpenNext).toHaveBeenCalledTimes(1);
  });

  it("offers no next day after the last one", () => {
    render(<DayDoneSummary dayNumber={14} points={5} nextDay={null} onOpenNext={() => {}} />);
    expect(screen.getByText("You earned 5 points. That was the last day.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("status"));
  });
});
