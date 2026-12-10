import { afterEach, describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useTabTrap } from "./useTabTrap";

const tab = (shiftKey = false) => {
  const e = new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(e);
  return e.defaultPrevented;
};

const setup = () => {
  document.body.innerHTML = `
    <button id="opener">Open</button>
    <header><button id="hidden">Search</button></header>
    <div id="view"><button id="a">Back</button><button id="b">Next</button></div>
    <div role="dialog"><button id="sheet">Close sheet</button></div>`;
  return { current: document.getElementById("view") as HTMLElement };
};

afterEach(() => { document.body.innerHTML = ""; });

describe("useTabTrap", () => {
  it("wraps Tab and Shift+Tab inside the view", () => {
    const ref = setup();
    renderHook(() => useTabTrap(ref));
    document.getElementById("b")!.focus();
    expect(tab()).toBe(true);
    expect(document.activeElement?.id).toBe("a");
    expect(tab(true)).toBe(true);
    expect(document.activeElement?.id).toBe("b");
    expect(tab()).toBe(true); // last -> first again
    document.getElementById("a")!.focus();
    expect(tab()).toBe(false); // the browser moves a -> b itself
  });

  it("pulls focus back from something hidden under the view", () => {
    const ref = setup();
    renderHook(() => useTabTrap(ref));
    document.getElementById("hidden")!.focus();
    expect(tab()).toBe(true);
    expect(document.activeElement?.id).toBe("a");
  });

  it("leaves a sheet opened on top alone", () => {
    const ref = setup();
    renderHook(() => useTabTrap(ref));
    document.getElementById("sheet")!.focus();
    expect(tab()).toBe(false);
    expect(document.activeElement?.id).toBe("sheet");
  });

  it("does nothing while inactive and returns focus to the opener when it ends", () => {
    const ref = setup();
    document.getElementById("opener")!.focus();
    const { rerender } = renderHook(({ on }) => useTabTrap(ref, on), { initialProps: { on: false } });
    document.getElementById("hidden")!.focus();
    expect(tab()).toBe(false);
    document.getElementById("opener")!.focus();
    rerender({ on: true });
    document.getElementById("b")!.focus();
    rerender({ on: false });
    expect(document.activeElement?.id).toBe("opener");
  });
});
