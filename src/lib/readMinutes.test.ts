import { describe, it, expect } from "vitest";
import { readMinutes } from "./readMinutes";

const words = (n: number) => Array.from({ length: n }, () => "word").join(" ");

describe("readMinutes (F119)", () => {
  it("works the time out from the word count at about 200 a minute", () => {
    expect(readMinutes(words(1000))).toBe(5);
    expect(readMinutes(words(2400))).toBe(12);
  });

  it("never says 0 minutes, and skips images, tags and bare markdown marks", () => {
    expect(readMinutes("")).toBe(1);
    expect(readMinutes(`${words(400)} ![a long alt text here](https://x.test/a.png) <img src="b.png" /> --- ## *`)).toBe(2);
  });
});
