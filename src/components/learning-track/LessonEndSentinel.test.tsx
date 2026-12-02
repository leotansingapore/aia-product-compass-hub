import { describe, it, expect, vi, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import { LessonEndSentinel } from "./LessonEndSentinel";

let fire: (isIntersecting: boolean) => void = () => {};

beforeEach(() => {
  window.IntersectionObserver = class {
    constructor(cb: IntersectionObserverCallback) {
      fire = (isIntersecting) => cb([{ isIntersecting } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
    }
    observe() {}
    disconnect() {
      fire = () => {};
    }
  } as unknown as typeof IntersectionObserver;
});

describe("LessonEndSentinel (design call 4)", () => {
  it("marks the day read only once the end of the lesson is reached", () => {
    const onSeen = vi.fn();
    render(<LessonEndSentinel onSeen={onSeen} />);
    expect(onSeen).not.toHaveBeenCalled();
    fire(false);
    expect(onSeen).not.toHaveBeenCalled();
    fire(true);
    fire(true);
    expect(onSeen).toHaveBeenCalledTimes(1);
  });
});
