// The scroll-to-learn feed: which cards a product pulls in, the order they
// arrive in, and what a right or wrong answer changes. Pure, so it is unit tested.
// Spec: /north-star (src/data/northStar.ts), items feed-* and card-*.

import type { QuestionBankQuestion } from '@/types/questionBank'
import { CATEGORY_LABELS, PRODUCT_LABELS } from '@/types/questionBank'
import type { QuizQuestion } from '@/features/first-60-days/types'
import { CASE_PRODUCTS, type CaseProduct } from '@/data/caseVault'

export type FeedCard =
  | { kind: 'question'; key: string; id: string; question: string; options: string[]; correct: number; explanation: string; tag: string; source: string; product: string }
  | { kind: 'fact'; key: string; product: string; front: string; back: string }
  | { kind: 'idea'; key: string; title: string; idea: string; href: string }
  | { kind: 'done'; key: string; right: number; answered: number }

export type QuestionCard = Extract<FeedCard, { kind: 'question' }>

// --- Topics -------------------------------------------------------------------

export interface Topic {
  id: string
  label: string
  /** A core product: its lesson quizzes, its study questions and its cheat sheet. */
  product?: CaseProduct
  /** Its week in the Product Mastery track (one product a week). */
  week?: number
}

export const PRODUCT_TOPICS: Topic[] = (Object.keys(CASE_PRODUCTS) as CaseProduct[]).map((code) => ({
  id: code.toLowerCase(),
  label: CASE_PRODUCTS[code].label,
  product: code,
  week: CASE_PRODUCTS[code].day5Number / 5,
}))

export const SAVED_TOPIC: Topic = { id: 'saved', label: 'Saved' }

const ALL_TOPICS = [...PRODUCT_TOPICS, SAVED_TOPIC]

/** `?topics=apa,gpp` to known topic ids, unknown ones dropped. */
export const parseTopics = (raw: string | null | undefined): string[] =>
  (raw ?? '').split(',').filter((id, i, all) => ALL_TOPICS.some((t) => t.id === id) && all.indexOf(id) === i)

/** Saved study-bank question ids (lesson questions and facts are not in the table). */
export const savedBankIds = (saved: string[]) => saved.filter((k) => k.startsWith('q:') && !k.startsWith('q:pm-')).map((k) => k.slice(2))

/** What the study-bank query needs for these topics. */
export function questionFilter(topicIds: string[], saved: string[]) {
  return {
    slugs: PRODUCT_TOPICS.filter((t) => topicIds.includes(t.id)).map((t) => CASE_PRODUCTS[t.product!].slug),
    ids: topicIds.includes(SAVED_TOPIC.id) ? savedBankIds(saved) : [],
  }
}

/** The product a lesson-question, fact or idea key belongs to (`q:pm-apa-3-1`, `f:apa:...`, `i:apa`). */
const productOfKey = (key: string) => key.match(/^(?:q:pm-|f:|i:)([a-z]+)/)?.[1]

/** Products whose lessons and cheat sheet must load: the picked ones, plus those holding a saved card. */
export function productsToLoad(topicIds: string[], saved: string[]): Topic[] {
  const fromSaved = topicIds.includes(SAVED_TOPIC.id) ? saved.map(productOfKey) : []
  return PRODUCT_TOPICS.filter((t) => topicIds.includes(t.id) || fromSaved.includes(t.id))
}

/** A loaded lesson or cheat-sheet card stays if its product is picked, or if it is saved and Saved is picked. */
export const keepCard = (card: FeedCard, topicIds: string[], saved: string[]) =>
  topicIds.includes(productOfKey(card.key) ?? '') || (topicIds.includes(SAVED_TOPIC.id) && saved.includes(card.key))

// --- Cards from each source -----------------------------------------------------

export function questionCard(q: QuestionBankQuestion): QuestionCard {
  const product = PRODUCT_LABELS[q.product_slug] ?? q.product_slug
  return {
    kind: 'question', key: `q:${q.id}`, id: q.id, question: q.question, options: q.options, correct: q.correct_answer,
    explanation: q.explanation, tag: CATEGORY_LABELS[q.category], source: `${product} study bank`, product,
  }
}

/** A Product Mastery lesson's quiz question. Its id is the product, day and place in the quiz. */
export function lessonQuestionCard(q: QuizQuestion, day: number, topic: Topic): QuestionCard {
  const id = `pm-${topic.id}-${day}-${q.index}`
  return {
    kind: 'question', key: `q:${id}`, id, question: q.question, options: q.options.map((o) => o.text),
    correct: q.options.findIndex((o) => o.correct), explanation: q.explanation ?? '', tag: `Day ${day}`,
    source: `Product Mastery track, day ${day}`, product: topic.label,
  }
}

/** Lines under the first `## heading` that starts with `title`, up to the next `## `. */
const section = (body: string, title: string) => {
  const lines = body.split('\n')
  const start = lines.findIndex((l) => l.toLowerCase().startsWith(`## ${title.toLowerCase()}`))
  if (start < 0) return []
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '))
  return lines.slice(start + 1, end < 0 ? undefined : end)
}

/**
 * A product's cheat sheet as short cards: its one idea, then guess-then-reveal
 * facts from the "Key specs" table (item -> value) and the "Numbers worth
 * memorising" list (the bold part, or the part after the colon, is hidden).
 */
export function productCards(topic: Topic, sheet: { description: string; body: string }, href: string): FeedCard[] {
  const out: FeedCard[] = []
  // The loader's description is cut at 240 characters for list previews; the card shows the whole line.
  const idea = sheet.body.match(/^>\s*\*\*The one idea:\*\*\s*(.+)/m)?.[1].replace(/<[^>]+>|\*+/g, '').trim() || sheet.description
  if (idea) out.push({ kind: 'idea', key: `i:${topic.id}`, title: topic.label, idea, href })
  const rows = section(sheet.body, 'Key specs').filter((l) => l.startsWith('|') && !/^\|\s*:?-/.test(l)).slice(1)
  for (const row of rows) {
    const [front, back] = row.split('|').slice(1, 3).map((s) => s.trim())
    if (front && back) out.push({ kind: 'fact', key: `f:${topic.id}:${front}`, product: topic.label, front: `${front}?`, back })
  }
  for (const line of section(sheet.body, 'Numbers worth')) {
    const text = line.match(/^\d+\.\s+(.+)/)?.[1]?.replace(/\s*\[[^\]]*\]/g, '').trim()
    if (!text) continue
    const blanked = text.replace(/\*\*(.+?)\*\*/g, '___')
    // No bold, or bold end to end (nothing left to guess from): hide what follows the colon instead.
    const front = blanked !== text && /[a-z]{3}/i.test(blanked.replace(/___/g, '')) ? blanked : text.replace(/\*\*/g, '').replace(/:\s.+$/, ': ___')
    // More than two blanks is a memory test, not a quick guess.
    if (/___/.test(front) && front.split('___').length <= 3) out.push({ kind: 'fact', key: `f:${topic.id}:${front}`, product: topic.label, front, back: text })
  }
  return out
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
 * Due reviews first, then questions never seen, then ones not due yet. Fact and
 * idea cards go between questions one, then two, at a time, so while questions
 * last there are never more than two of them in a row.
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

/** Shuffle each kind, then deal one of each in turn, so 150 facts cannot bury a product's one idea. */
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
