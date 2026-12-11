import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Navigate, Route, Routes } from "react-router-dom";
import { RouteAnnouncer } from "./RouteAnnouncer";

const live = () => document.querySelector("[aria-live=polite]")!.textContent;

function App() {
  return (
    <>
      <RouteAnnouncer />
      <nav>
        <Link to="/board">Board</Link>
        <Link to="/home?filter=new">Filter</Link>
      </nav>
      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<h1>Home</h1>} />
          <Route path="/board" element={<h1>Leaderboard</h1>} />
        </Routes>
      </main>
    </>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  // jsdom lays nothing out; treat every element as rendered.
  vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RouteAnnouncer", () => {
  it("leaves focus alone on the first load and its redirect, so the skip link stays the first Tab stop", () => {
    render(<MemoryRouter initialEntries={["/"]}><App /></MemoryRouter>);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(document.activeElement).toBe(document.body);
    expect(live()).toBe("");
  });

  it("moves focus to the new page's heading and announces it after a link click", () => {
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    const link = screen.getByText("Board");
    link.focus();
    fireEvent.click(link);
    act(() => { vi.advanceTimersByTime(200); });
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Leaderboard" }));
    expect(live()).toBe("Leaderboard");
  });

  it("does nothing when only the query changes (filters and overlays)", () => {
    render(<MemoryRouter initialEntries={["/home"]}><App /></MemoryRouter>);
    const link = screen.getByText("Filter");
    link.focus();
    fireEvent.click(link);
    act(() => { vi.advanceTimersByTime(3000); });
    expect(document.activeElement).toBe(link);
    expect(live()).toBe("");
  });
});
