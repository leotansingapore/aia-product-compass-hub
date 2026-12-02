import { readFileSync } from "fs";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";

// Runs the real pre-paint script from index.html against a fake phone theme.
const html = readFileSync(path.resolve(__dirname, "../../index.html"), "utf8");
const script = html.match(/<script id="theme-init">([\s\S]*?)<\/script>/)![1];
// The real status bar metas, so the test sees the colours the page ships.
const metas = html.match(/<meta name="theme-color"[^>]*>/g)!.join("");

function boot(phoneDark: boolean, stored: string | null) {
  const listeners: Array<() => void> = [];
  const mq = { matches: phoneDark, addEventListener: (_: string, cb: () => void) => listeners.push(cb) };
  window.matchMedia = (() => mq) as unknown as typeof window.matchMedia;
  if (stored) localStorage.setItem("theme", stored);
  document.head.innerHTML = metas;
  new Function(script)();
  return {
    isDark: () => document.documentElement.classList.contains("dark"),
    phoneTurns: (dark: boolean) => { mq.matches = dark; listeners.forEach((cb) => cb()); },
    bars: () => [...document.querySelectorAll('meta[name="theme-color"]')].map((m) => m.getAttribute("content")),
  };
}

afterEach(() => {
  localStorage.clear();
  document.documentElement.classList.remove("dark");
});

describe("theme-init in index.html", () => {
  it("follows a dark phone when nothing is stored", () => {
    expect(boot(true, null).isDark()).toBe(true);
  });

  it("keeps following the phone live", () => {
    const t = boot(false, null);
    expect(t.isDark()).toBe(false);
    t.phoneTurns(true);
    expect(t.isDark()).toBe(true);
    t.phoneTurns(false);
    expect(t.isDark()).toBe(false);
  });

  it("a stored choice wins over the phone, even when the phone changes", () => {
    const t = boot(true, "light");
    expect(t.isDark()).toBe(false);
    t.phoneTurns(false);
    t.phoneTurns(true);
    expect(t.isDark()).toBe(false);
    localStorage.clear();
    expect(boot(false, "dark").isDark()).toBe(true);
  });

  it("a stored choice paints the status bar for both phone themes", () => {
    expect(boot(true, null).bars()).toEqual(["#FFFAF0", "#0D0F21"]);
    expect(boot(true, "light").bars()).toEqual(["#FFFAF0", "#FFFAF0"]);
    expect(boot(false, "dark").bars()).toEqual(["#0D0F21", "#0D0F21"]);
  });

  it("re-applies when another tab picks or clears a theme", () => {
    const t = boot(false, null);
    localStorage.setItem("theme", "dark");
    window.dispatchEvent(new StorageEvent("storage", { key: "theme" }));
    expect(t.isDark()).toBe(true);
    expect(t.bars()).toEqual(["#0D0F21", "#0D0F21"]);
    localStorage.clear();
    window.dispatchEvent(new StorageEvent("storage", { key: null }));
    expect(t.isDark()).toBe(false);
  });
});
