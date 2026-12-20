import { describe, expect, it } from "vitest";
import { isStagingHost } from "./StagingBadge";

describe("isStagingHost", () => {
  it("is true on the staging hosts", () => {
    expect(isStagingHost("staging.finternship.com")).toBe(true);
    expect(isStagingHost("finternship-staging.vercel.app")).toBe(true);
    expect(isStagingHost("aia-product-compass-hub-git-staging-leotansingapores-projects.vercel.app")).toBe(true);
  });
  it("is false on the live site and localhost", () => {
    expect(isStagingHost("academy.finternship.com")).toBe(false);
    expect(isStagingHost("aia-product-compass-hub.vercel.app")).toBe(false);
    expect(isStagingHost("localhost")).toBe(false);
  });
});
