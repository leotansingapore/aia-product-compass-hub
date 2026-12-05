import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLessons, OUT } from "../../../scripts/build-fintern-lessons";

describe("fintern-progress lesson bundle", () => {
  it("matches docs/ (run `bun scripts/build-fintern-lessons.ts` after a lesson edit)", () => {
    expect(readFileSync(OUT, "utf8") === buildLessons()).toBe(true);
  });
});
