import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { CMFASWorkspaceTabs, buildNavSpec } from "../CMFASWorkspaceNav";
import { LockedSectionView } from "./LockedSectionView";

vi.stubGlobal("ResizeObserver", class { observe() {} disconnect() {} });

describe("locked CMFAS sections", () => {
  it("opens a locked tab's section instead of only toasting", () => {
    const onModeChange = vi.fn();
    const groups = buildNavSpec({ readyProgress: { done: 1, total: 5 }, readyComplete: false, questionBankOpen: false });
    render(<CMFASWorkspaceTabs groups={groups} activeMode="syllabus" onModeChange={onModeChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Question bank, locked" }));
    expect(onModeChange).toHaveBeenCalledWith("practice");
  });

  it("says why it is locked, what is inside and which step comes next", () => {
    const onContinue = vi.fn();
    render(
      <LockedSectionView section="practice" isStepDone={(id) => id === "welcome"} onContinue={onContinue} />,
    );
    expect(screen.getByText(/You have done 1 of 5 steps/)).toBeInTheDocument();
    // The title says the tab is locked, so the body must point at what works until then.
    expect(screen.getByText(/^Until then, practise on CMFAS Prep at the top of this page/)).toBeInTheDocument();
    expect(screen.getByText(/Next: Create your SCI College student account/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Continue step 2 of 5" }));
    expect(onContinue).toHaveBeenCalled();
  });
});
