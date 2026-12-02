import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { AssistantDock } from "./AssistantDock";
import { useHideAssistantWhile } from "./assistantVisibility";

vi.mock("@/hooks/useSimplifiedAuth", () => ({ useSimplifiedAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/hooks/useMyName", () => ({ useMyName: () => ({ name: "Sam" }) }));
vi.mock("@/hooks/useProducts", () => ({
  useProducts: () => ({ products: [] }),
  useProductBySlugOrId: () => ({ product: null }),
}));
vi.mock("@/lib/aiChatStream", () => ({ streamAiChat: vi.fn() }));

describe("AssistantDock", () => {
  it("comes back closed after a quiz hid it while the panel was open", () => {
    render(<MemoryRouter initialEntries={["/library"]}><AssistantDock /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Open AI assistant" }));
    expect(screen.getByRole("button", { name: "Close AI assistant", expanded: true })).toBeTruthy();

    const quiz = renderHook(({ on }) => useHideAssistantWhile(on), { initialProps: { on: true } });
    expect(screen.queryByRole("button", { name: /AI assistant/ })).toBeNull();

    act(() => quiz.rerender({ on: false }));
    expect(screen.getByRole("button", { name: "Open AI assistant" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Close AI assistant" })).toBeNull();
  });
});
