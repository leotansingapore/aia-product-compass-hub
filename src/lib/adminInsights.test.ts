import { describe, expect, it } from "vitest";
import {
  outOfDateTier,
  atRiskReason,
  collectReflections,
  currentTrack,
  isInactive,
  isStaffOrTestAccount,
  lastActiveLabel,
  quizAverage,
  questionFor,
  reflectionAnswers,
  summarizeWeek,
} from "./adminInsights";

const NOW = Date.parse("2026-12-02T12:00:00Z");
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

describe("isStaffOrTestAccount", () => {
  it("flags staff and demo or QA emails, not real learners", () => {
    expect(isStaffOrTestAccount("someone@gmail.com", true)).toBe(true);
    expect(isStaffOrTestAccount("user@demo.com", false)).toBe(true);
    expect(isStaffOrTestAccount("qa-hub-new-3@example.com", false)).toBe(true);
    expect(isStaffOrTestAccount("QA-HUB-x@gmail.com", false)).toBe(true);
    expect(isStaffOrTestAccount("prenrf-r3@example.com", false)).toBe(true);
    expect(isStaffOrTestAccount("qa-tester-r4@example.com", false)).toBe(true);
    expect(isStaffOrTestAccount("cs-qa-7@example.test", false)).toBe(true);
    expect(isStaffOrTestAccount("qa-aiatd-2@Example.Test", false)).toBe(true);
    expect(isStaffOrTestAccount("tt-nav-qa-1@mailinator.com", false)).toBe(true);
    expect(isStaffOrTestAccount("dupe-qa-9@mailinator.com ", false)).toBe(true);
    expect(isStaffOrTestAccount("jane@mailinator.com.sg", false)).toBe(false);
    expect(isStaffOrTestAccount("jane@aia.com.sg", false)).toBe(false);
    expect(isStaffOrTestAccount("jane@demo.com.sg", false)).toBe(false);
    expect(isStaffOrTestAccount("jane@gmail.com", false)).toBe(false);
    expect(isStaffOrTestAccount(null, false)).toBe(false);
  });
});

describe("atRiskReason", () => {
  it("names the inactivity when the learner has gone quiet", () => {
    expect(atRiskReason(daysAgo(19), 80, 14, NOW)).toBe("No study for 19 days");
  });
  it("falls back to mastery when a learner who studied has no last study date", () => {
    expect(atRiskReason(null, 30, 14, NOW)).toBe("30% mastered");
    expect(isInactive(null, 14, NOW)).toBe(false);
  });
  it("names the mastery when the learner is active but below half", () => {
    expect(atRiskReason(daysAgo(1), 22.4, 14, NOW)).toBe("22% mastered");
  });
});

describe("currentTrack", () => {
  it("maps each tier to the day track it unlocks", () => {
    expect(currentTrack("explorer").field).toBe("f14Done");
    expect(currentTrack("papers_taker").field).toBe("f60Done");
    expect(currentTrack("post_rnf").field).toBe("n60Done");
  });
});

describe("outOfDateTier", () => {
  it("names the tier a learner already moved to past the request's starting tier", () => {
    expect(outOfDateTier("explorer", "post_rnf")).toBe("post_rnf");
  });
  it("is null when the learner is still on the starting tier or is not in the roster", () => {
    expect(outOfDateTier("explorer", "explorer")).toBeNull();
    expect(outOfDateTier("explorer", undefined)).toBeNull();
  });
});

describe("quizAverage", () => {
  it("averages percentages and skips empty quizzes", () => {
    expect(quizAverage([{ score: 8, total_questions: 10 }, { score: 3, total_questions: 5 }, { score: 0, total_questions: 0 }])).toBe(70);
    expect(quizAverage([])).toBeNull();
  });
});

describe("lastActiveLabel", () => {
  it("reads in days", () => {
    expect(lastActiveLabel(daysAgo(0), NOW)).toBe("today");
    expect(lastActiveLabel(daysAgo(1), NOW)).toBe("yesterday");
    expect(lastActiveLabel(daysAgo(9), NOW)).toBe("9 days ago");
    expect(lastActiveLabel(null, NOW)).toBe("never");
  });
  it("goes by the Singapore calendar date, not 24-hour blocks", () => {
    const nineAm = Date.parse("2026-12-02T09:00:00+08:00");
    expect(lastActiveLabel("2026-12-01T23:00:00+08:00", nineAm)).toBe("yesterday");
    expect(lastActiveLabel("2026-12-02T00:30:00+08:00", nineAm)).toBe("today");
    expect(lastActiveLabel("2026-11-29T23:30:00+08:00", nineAm)).toBe("3 days ago");
  });
});

describe("summarizeWeek", () => {
  it("counts active learners, days done by them, and lists quiet ones most recently quiet first", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    const ago = (d: number) => new Date(now - d * 86_400_000).toISOString();
    const week = summarizeWeek(
      [
        { userId: "a", name: "Ann", lastActive: ago(1) },
        { userId: "b", name: "Ben", lastActive: ago(20) },
        { userId: "c", name: "Cal", lastActive: ago(8) },
        { userId: "d", name: "Dee", lastActive: null },
        { userId: "e", name: "Eve", lastActive: ago(7.5) },
        { userId: "f", name: "Fay", lastActive: ago(6.9) },
      ],
      [{ user_id: "a" }, { user_id: "a" }, { user_id: "f" }, { user_id: "staff" }],
      now,
    );
    // One 7-day cutoff: 6.9 days ago is active, 7.5 days ago is quiet (shown as 7 days).
    expect(week.active).toBe(2);
    expect(week.total).toBe(6);
    expect(week.daysDone).toBe(3);
    expect(week.quiet.map((q) => [q.name, q.days])).toEqual([
      ["Eve", 7],
      ["Cal", 8],
      ["Ben", 20],
    ]);
  });
});

describe("reflectionAnswers", () => {
  it("keeps written answers with their question key and drops blanks and odd shapes", () => {
    expect(reflectionAnswers({ "1": "I learned a lot", "2": "  ", "3": 4 })).toEqual([["1", "I learned a lot"]]);
    expect(reflectionAnswers(null)).toEqual([]);
    expect(reflectionAnswers(["a"])).toEqual([]);
  });
});

describe("questionFor", () => {
  it("finds the day's question by the answer's key, and nothing when the day has none", () => {
    const prompts = [
      { index: 1, question: "What surprised you?" },
      { index: 2, question: "What will you try tomorrow?" },
    ];
    expect(questionFor(prompts, "2")).toBe("What will you try tomorrow?");
    expect(questionFor(prompts, "9")).toBeUndefined();
    expect(questionFor(undefined, "1")).toBeUndefined();
  });
});

describe("collectReflections", () => {
  it("merges tracks newest first and skips drafts and blank answers", () => {
    const out = collectReflections({
      "First 14 Days": [{ day_number: 2, reflection_answers: { q: "Early" }, at: "2026-11-01T00:00:00Z" }],
      "First 60 Days": [
        { day_number: 5, reflection_answers: { q: "Later" }, at: "2026-11-20T00:00:00Z" },
        { day_number: 6, reflection_answers: { q: "Draft" }, at: null },
        { day_number: 7, reflection_answers: { q: " " }, at: "2026-11-21T00:00:00Z" },
      ],
    });
    expect(out.map((r) => `${r.track} ${r.day} ${r.answers[0][1]}`)).toEqual(["First 60 Days 5 Later", "First 14 Days 2 Early"]);
  });
});
