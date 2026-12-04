---
week: 6
day: 31
title: "TVM Practice Day - Apply Day 28"
primary_source: internal-reference
primary_slides: "n/a"
supporting_sources: []
duration_minutes: 25
tags: [first-60-days, week-6, practice]
---

# Day 31 - TVM Practice Day

> **The one idea for today:** TVM concepts are only useful if you can actually run the calculations live. Today is a practice session - re-open Day 28 and grind reps until the math feels automatic.

> **The TVM material has been consolidated.** All Time-Value-of-Money content (concept, the 5 variables, FV and PV, lump sum vs regular, discounting, multi-goal client, inflation-adjusted returns, time-horizon-to-rate mapping, the 10 practice problems, common error patterns, the live client speed test) lives on **[Day 28 - Time Value of Money: The Complete Reference](../week-5/day-28.md)**. Today's job is to *use* it, not re-read it.

## What you'll walk away with

By the end of today you should be able to:

1. **Solve 3 random TVM problems** from Day 28 Section 13 in under 60 seconds each, without looking at the answer.
2. **Run a live PV calculation** in front of a friend / spouse / sibling acting as a prospect.
3. **State** the 5 most common error patterns from Day 28 Section 14 from memory.

---

## 1. The 25-minute drill

### Block 1 - Calculator warm-up (5 min)

- [ ] Open **[calculator.net Finance Calculator](https://www.calculator.net/finance-calculator.html)** (or your iOS/Android app).
- [ ] Set BGN mode.
- [ ] Run a sanity check: $1,000 today at 6% for 10 years gives FV around $1,791.
- [ ] Switch to END mode, run the same and confirm the same answer (no PMT involved). Then add PMT = $100/yr to confirm BGN gives a slightly higher FV than END.

### Block 2 - Random 3-of-10 (10 min)

Pick **3 random problems** from [Day 28 Section 13](../week-5/day-28.md). Don't peek at the solution.

- [ ] Time yourself per problem.
- [ ] Write the **client-friendly version** for each.
- [ ] Score: 60 seconds per problem is the bar.

### Block 3 - Live roleplay (10 min)

Sit a friend / spouse / sibling down. Tell them you're practising. Brief them with one of these prompts:

> *"I'm 35, I want $1M at 65, I can save $1,500/month. Can I get there?"*
>
> *"I want $250K for my kid's university in 18 years. What do I save monthly?"*
>
> *"This plan promises $85K at age 60 if I pay $1,500/year. Is that a good return?"*

Run the calculator in front of them. Speak the math out loud. Hand them the client-friendly answer.

**Pass criteria:** under 90 seconds from question to answer. If you can't yet, return to Day 28 Section 6 worked examples and re-drill.

---

## 2. Self-check

- [ ] I can name the 5 TVM variables (n, i, PV, PMT, FV) without looking.
- [ ] I know which mode insurance uses (**BGN**) and why.
- [ ] I correctly handle the sign convention (out = negative, in = positive).
- [ ] I can solve for any of the 5 variables when I'm given the other 4.
- [ ] I can run a TVM calc out loud in front of a person without freezing.

If any box is unchecked, go back to **[Day 28](../week-5/day-28.md)** for the section that covers it. Don't move on until all five boxes are ticked.

---

## Quick quiz

1. **A client pays $2,400 in premiums at the start of each year for 20 years. Your teammate works out the projected value in END mode. How will his figure compare with the right one?**
 - A) A little low, since END treats each premium as paid at year end (correct)
 - B) The same, since the mode only matters when there is no PMT
 - C) A little high, since END adds an extra premium in year 20
 - D) The same, since the mode only flips the sign of the answer

 **Why:** Insurance premiums go in at the start of each period, which is why insurance runs in BGN mode. Once there's a PMT, END treats every payment as landing at the end of the year, so each one compounds for a year less and the FV comes out slightly lower. B has it backwards: mode makes no difference only when there's no PMT, as in the lump-sum warm-up check.

2. **You want the yearly return on a plan: the client pays $3,000 a year for 15 years and gets $62,000 at the end. The calculator gives an error when you solve for i. What's the most likely cause?**
 - A) PV was left at zero when it should hold the first year's premium
 - B) The premium and the payout were both entered as positive numbers (correct)
 - C) BGN mode is on, and the calculator can't solve for i in that mode
 - D) Fifteen years is too short a period for the calculator to find a rate

 **Why:** The sign convention is money out is negative and money in is positive. With both entered as positive, the cash only flows one way, so there's no rate that links the premiums to the payout and nothing for the calculator to solve. A is a common guess, but the premiums already sit in PMT, so PV stays at zero.

3. **Your sister plays a prospect: "I'm 40, I want $600K at 62, and I can save $1,200 a month. Can I get there?" At 6% in BGN mode, the calculator shows FV = 658,717. What do you say?**
 - A) "FV is 658,717, from 264 months at 0.5% a month in BGN mode."
 - B) "Let me turn the screen round so you can check each input."
 - C) "Yes. At $1,200 a month you'd have about $660K by 62." (correct)
 - D) "Let me email you a full projection tonight so it's exact."

 **Why:** The drill ends with handing the person a client-friendly answer, and C answers her actual question in one sentence. A is accurate, but it reads out the calculator, and she's left to work out whether that means yes. D gives up the live calculation the drill is there to build.

---

## Related

- Previous: [[../week-5/day-30|Day 30 - Dollar Cost Averaging]]
- Source material: [[../week-5/day-28|Day 28 - TVM Complete Reference]]
- Next: [[day-32|Day 32 - Rule of 72 Applied]]
