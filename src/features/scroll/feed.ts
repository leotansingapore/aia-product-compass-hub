// The scroll-to-learn feed: which cards a topic pulls in, the order they arrive
// in, and what a right or wrong answer changes. Pure, so it is unit tested.
// Spec: /north-star (src/data/northStar.ts), items feed-* and card-*.

import type { QuestionBankQuestion, QuestionCategory } from '@/types/questionBank'
import { PRODUCT_LABELS } from '@/types/questionBank'
import type { CuratedObjection } from '@/data/curatedObjections'
import { CASE_PRODUCTS, type CaseEntry, type CaseProduct } from '@/data/caseVault'
import type { CheatSheetEntry } from '@/features/cheat-sheets/content'

export type FeedCard =
  | { kind: 'question'; key: string; id: string; question: string; options: string[]; correct: number; explanation: string; category: QuestionCategory; product: string }
  | { kind: 'objection'; key: string; title: string; approach: string; script?: { label: string; content: string }; watchOut?: string }
  | { kind: 'idea'; key: string; title: string; idea: string; href: string }
  | { kind: 'case'; key: string; caseId: string; product: string; headline: string; prospect: string; anchor: string }
  | { kind: 'done'; key: string; right: number; answered: number }

export type QuestionCard = Extract<FeedCard, { kind: 'question' }>

// --- Topics -------------------------------------------------------------------

export interface Topic {
  id: string
  label: string
  /** A core product: its study questions and its cases. */
  product?: CaseProduct
  /** A selling skill: study questions in these categories, from every product. */
  categories?: QuestionCategory[]
}

export const PRODUCT_TOPICS: Topic[] = (Object.keys(CASE_PRODUCTS) as CaseProduct[]).map((code) => ({
  id: code.toLowerCase(),
  label: CASE_PRODUCTS[code].label,
  product: code,
}))

export const SKILL_TOPICS: Topic[] = [
  { id: 'objections', label: 'Objections', categories: ['objection-handling'] },
  { id: 'closing', label: 'Closing', categories: ['closing'] },
  { id: 'compliance', label: 'Compliance and suitability', categories: ['compliance', 'suitability'] },
  { id: 'advisory', label: 'Advisory skills', categories: ['advisory-skills', 'roleplay'] },
  { id: 'ideas', label: 'Big ideas' },
]

export const SAVED_TOPIC: Topic = { id: 'saved', label: 'Saved' }

const ALL_TOPICS = [...PRODUCT_TOPICS, ...SKILL_TOPICS, SAVED_TOPIC]

/** `?topics=apa,objections` to known topic ids, unknown ones dropped. */
export const parseTopics = (raw: string | null | undefined): string[] =>
  (raw ?? '').split(',').filter((id, i, all) => ALL_TOPICS.some((t) => t.id === id) && all.indexOf(id) === i)

/** What the question query needs for these topics. */
export function questionFilter(topicIds: string[], savedQuestionIds: string[]) {
  const picked = ALL_TOPICS.filter((t) => topicIds.includes(t.id))
  return {
    slugs: picked.flatMap((t) => (t.product ? [CASE_PRODUCTS[t.product].slug] : [])),
    categories: picked.flatMap((t) => t.categories ?? []),
    ids: topicIds.includes(SAVED_TOPIC.id) ? savedQuestionIds : [],
  }
}

// --- Cards from each source -----------------------------------------------------

export const questionCard = (q: QuestionBankQuestion): QuestionCard => ({
  kind: 'question',
  key: `q:${q.id}`,
  id: q.id,
  question: q.question,
  options: q.options,
  correct: q.correct_answer,
  explanation: q.explanation,
  category: q.category,
  product: PRODUCT_LABELS[q.product_slug] ?? q.product_slug,
})

export const objectionCard = (o: CuratedObjection): FeedCard => ({
  kind: 'objection',
  key: `o:${o.id}`,
  title: o.title,
  approach: o.approach,
  script: o.scripts[0],
  watchOut: o.watchOut,
})

export const caseCard = (c: CaseEntry): FeedCard => ({
  kind: 'case',
  key: `c:${c.id}`,
  caseId: c.id,
  product: CASE_PRODUCTS[c.product].label,
  headline: c.headline,
  prospect: c.prospect,
  anchor: c.anchor,
})

export const ideaCard = (s: CheatSheetEntry): FeedCard => ({
  kind: 'idea',
  key: `i:${s.section}/${s.slug}`,
  title: s.title,
  idea: s.description,
  href: `/cheat-sheets/${s.section}/${s.slug}`,
})

/** The read-only cards (everything but questions) for these topics. */
export function otherCards(
  topicIds: string[],
  src: { objections: CuratedObjection[]; cases: CaseEntry[]; sheets: CheatSheetEntry[] },
  saved: string[],
): FeedCard[] {
  const products = PRODUCT_TOPICS.filter((t) => topicIds.includes(t.id)).map((t) => t.product)
  const all = [
    ...src.objections.map(objectionCard),
    ...src.cases.map(caseCard),
    ...src.sheets.filter((s) => s.description).map(ideaCard),
  ]
  return all.filter((c) => {
    if (topicIds.includes(SAVED_TOPIC.id) && saved.includes(c.key)) return true
    if (c.kind === 'objection') return topicIds.includes('objections')
    if (c.kind === 'idea') return topicIds.includes('ideas')
    if (c.kind === 'case') return src.cases.some((e) => e.id === c.caseId && products.includes(e.product))
    return false
  })
}

// --- Order ----------------------------------------------------------------------

export const DAY_MS = 24 * 60 * 60 * 1000
/** Days until a question comes back, by Leitner box 1 to 5. */
export const BOX_DAYS = [1, 3, 7, 14, 30]
/** A missed question comes back this many cards later. */
export const RETRY_GAP = 5
export const DAILY_GOAL = 10

export interface Box { box: number; due: number }
export type Boxes = Record<string, Box>

export function shuffle<T>(items: T[], rand: () => number = Math.random): T[] {
  const a = [...items]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/**
 * Due reviews first, then questions never seen, then ones not due yet. Read-only
 * cards go between questions one, then two, at a time, so while questions last
 * there are never more than two read-only cards in a row.
 */
export function buildFeed(questions: QuestionCard[], others: FeedCard[], boxes: Boxes, now: number, rand: () => number = Math.random): FeedCard[] {
  const due: QuestionCard[] = []
  const fresh: QuestionCard[] = []
  const later: QuestionCard[] = []
  for (const q of shuffle(questions, rand)) {
    const b = boxes[q.id]
    ;(!b ? fresh : b.due <= now ? due : later).push(q)
  }
  const qs = [...due, ...fresh, ...later]
  const os = dealByKind(others, rand)
  const out: FeedCard[] = []
  let qi = 0
  let oi = 0
  let take = 1
  while (qi < qs.length || oi < os.length) {
    if (qi < qs.length) out.push(qs[qi++])
    for (let k = 0; k < take && oi < os.length; k++) out.push(os[oi++])
    take = take === 1 ? 2 : 1
  }
  return out
}

/** Shuffle each kind, then deal one of each in turn, so 200 cases cannot bury 27 objections. */
export function dealByKind(cards: FeedCard[], rand: () => number = Math.random): FeedCard[] {
  const piles = new Map<string, FeedCard[]>()
  for (const c of shuffle(cards, rand)) piles.set(c.kind, [...(piles.get(c.kind) ?? []), c])
  const out: FeedCard[] = []
  for (let i = 0; out.length < cards.length; i++) for (const pile of piles.values()) if (i < pile.length) out.push(pile[i])
  return out
}

/** Right moves a question up a box; wrong sends it back to box 1, due tomorrow. */
export function grade(prev: Box | undefined, correct: boolean, now: number): Box {
  const box = correct ? Math.min((prev?.box ?? 0) + 1, BOX_DAYS.length) : 1
  return { box, due: now + BOX_DAYS[box - 1] * DAY_MS }
}

/** Put a copy of `card` RETRY_GAP cards after `index` (or at the end). */
export function insertAfter(cards: FeedCard[], index: number, card: FeedCard, gap: number): FeedCard[] {
  const at = Math.min(index + gap, cards.length)
  return [...cards.slice(0, at), card, ...cards.slice(at)]
}

export const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
