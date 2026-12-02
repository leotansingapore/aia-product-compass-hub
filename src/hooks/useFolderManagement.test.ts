import { describe, it, expect } from "vitest";
import { hasUnsavedFolders } from "./useFolderManagement";
import type { TrainingVideo } from "./useProducts";

const page = (category: string) => ({ id: category, title: "p", url: "", category, order: 0 }) as TrainingVideo;

describe("hasUnsavedFolders", () => {
  it("flags a new folder that still holds no page", () => {
    expect(hasUnsavedFolders(["Sales"], [page("Knowledge")])).toBe(true);
  });

  it("clears once a page sits in the folder or in a folder inside it", () => {
    expect(hasUnsavedFolders(["Sales"], [page("Sales")])).toBe(false);
    expect(hasUnsavedFolders(["Sales"], [page("Sales/Closing")])).toBe(false);
  });

  it("does not treat a folder with a similar name as a match", () => {
    expect(hasUnsavedFolders(["Sales"], [page("Sales team")])).toBe(true);
  });
});
