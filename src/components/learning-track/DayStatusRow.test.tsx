import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { DayStatusRow } from "./DayStatusRow";
import { useDayTabJump } from "@/hooks/useDayTabJump";

const row = { completed: false, hasReflection: true, reflectionSubmitted: false, hasQuiz: true, quizPassed: false };

describe("DayStatusRow", () => {
  it("shows no Quiz chip on a day without a quiz", () => {
    render(<DayStatusRow {...row} hasQuiz={false} onOpenTab={() => {}} />);
    expect(screen.queryByRole("button", { name: /quiz/i })).toBeNull();
    expect(screen.getByRole("button", { name: /reflection/i })).toBeTruthy();
  });

  it("opens the tab a chip names", () => {
    const onOpenTab = vi.fn();
    render(<DayStatusRow {...row} onOpenTab={onOpenTab} />);
    fireEvent.click(screen.getByRole("button", { name: /quiz/i }));
    expect(onOpenTab).toHaveBeenCalledWith("quiz");
  });
});

function Page({ setTab }: { setTab: (t: string) => void }) {
  const { tabsRef, goToTab } = useDayTabJump(setTab);
  return (
    <>
      <DayStatusRow {...row} onOpenTab={goToTab} />
      <div ref={tabsRef} data-testid="tabs" />
    </>
  );
}

describe("useDayTabJump", () => {
  it("scrolls to the tabs, not the page top, so the opened tab is in view on a phone", () => {
    const setTab = vi.fn();
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    render(<Page setTab={setTab} />);
    fireEvent.click(screen.getByRole("button", { name: /reflection/i }));
    expect(setTab).toHaveBeenCalledWith("reflection");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView.mock.contexts[0]).toBe(screen.getByTestId("tabs"));
    expect(scrollTo).not.toHaveBeenCalled();
    scrollTo.mockRestore();
  });
});
