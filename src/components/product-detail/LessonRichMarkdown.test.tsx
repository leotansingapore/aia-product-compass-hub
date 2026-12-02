import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LessonRichMarkdown } from "./LessonRichMarkdown";

describe("LessonRichMarkdown", () => {
  it("does not put a video embed inside a <p>", () => {
    const { container } = render(
      <LessonRichMarkdown content={"[Watch](https://www.youtube.com/watch?v=dQw4w9WgXcQ)"} />,
    );
    expect(container.querySelector(".my-4")).not.toBeNull();
    expect(container.querySelector("p .my-4")).toBeNull();
  });

  it("keeps plain links in a <p>", () => {
    const { container } = render(<LessonRichMarkdown content={"[Docs](https://example.com)"} />);
    expect(container.querySelector("p a")).not.toBeNull();
  });
});
