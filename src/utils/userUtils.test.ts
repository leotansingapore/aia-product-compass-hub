import { describe, it, expect } from "vitest";
import { nameInitial } from "./userUtils";

describe("nameInitial", () => {
  it("takes the first letter, capitalised", () => {
    expect(nameInitial("rachel tan")).toBe("R");
    expect(nameInitial("  陈伟明")).toBe("陈");
  });

  it("never returns half a surrogate pair", () => {
    expect(nameInitial("🌸 Rachel Tan")).toBe("R");
    expect(nameInitial("𠮷田 Hana")).toBe("𠮷");
    expect(nameInitial("🌸")).toBe("🌸");
  });

  it("is empty for no name, so callers keep their own fallback", () => {
    expect(nameInitial("")).toBe("");
    expect(nameInitial(null)).toBe("");
    expect(nameInitial(undefined) || "U").toBe("U");
  });
});
