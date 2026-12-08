import { describe, expect, it } from 'vitest'
import { CURATED_OBJECTIONS } from '@/data/curatedObjections'
import { CASES } from '@/data/caseVault'
import {
  dealByKind,
  BOX_DAYS, DAY_MS, buildFeed, grade, insertAfter, otherCards, parseTopics, questionFilter,
  type Boxes, type FeedCard, type QuestionCard,
} from './feed'

const q = (id: string): QuestionCard => ({
  kind: 'question', key: `q:${id}`, id, question: id, options: ['a', 'b'], correct: 0, explanation: '', category: 'product-facts', product: 'X',
})
const idea = (n: number): FeedCard => ({ kind: 'idea', key: `i:${n}`, title: '', idea: '', href: '' })
const seq = () => { let s = 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647) }

describe('buildFeed', () => {
  it('never puts more than two read-only cards in a row while questions remain', () => {
    const feed = buildFeed(Array.from({ length: 30 }, (_, i) => q(`q${i}`)), Array.from({ length: 25 }, (_, i) => idea(i)), {}, 0, seq())
    let run = 0
    let questionsLeft = 30
    for (const c of feed) {
      if (c.kind === 'question') { run = 0; questionsLeft-- } else if (questionsLeft > 0) expect(++run).toBeLessThanOrEqual(2)
    }
    expect(feed).toHaveLength(55)
  })

  it('serves due reviews first and questions not due yet last', () => {
    const now = 10 * DAY_MS
    const boxes: Boxes = { due: { box: 1, due: now - 1 }, later: { box: 3, due: now + DAY_MS } }
    const feed = buildFeed([q('later'), q('new1'), q('due'), q('new2')], [], boxes, now, seq())
    expect(feed.map((c) => (c as QuestionCard).id)[0]).toBe('due')
    expect(feed.map((c) => (c as QuestionCard).id)[3]).toBe('later')
  })
})

describe('dealByKind', () => {
  it('deals the kinds in turn, so a big pile does not bury a small one', () => {
    const cases = Array.from({ length: 10 }, (_, n): FeedCard => ({ kind: 'case', key: `c:${n}`, caseId: '', product: '', headline: '', prospect: '', anchor: '' }))
    const dealt = dealByKind([...cases, idea(1), idea(2)], seq())
    expect(dealt).toHaveLength(12)
    expect(dealt.slice(0, 4).filter((c) => c.kind === 'idea')).toHaveLength(2)
  })
})

describe('grade', () => {
  it('moves up a box on a right answer and back to box 1 on a miss', () => {
    expect(grade(undefined, true, 0)).toEqual({ box: 1, due: BOX_DAYS[0] * DAY_MS })
    expect(grade({ box: 2, due: 0 }, true, 0).box).toBe(3)
    expect(grade({ box: 5, due: 0 }, true, 0).box).toBe(5)
    expect(grade({ box: 4, due: 0 }, false, 0)).toEqual({ box: 1, due: DAY_MS })
  })
})

describe('insertAfter', () => {
  it('puts the missed question five cards later, or at the end', () => {
    const cards = Array.from({ length: 8 }, (_, i) => idea(i))
    expect(insertAfter(cards, 1, q('x'), 5).findIndex((c) => c.key === 'q:x')).toBe(6)
    expect(insertAfter(cards, 6, q('x'), 5).findIndex((c) => c.key === 'q:x')).toBe(8)
  })
})

describe('topics', () => {
  it('keeps known topics once, in order', () => {
    expect(parseTopics('gpp,nope,objections,gpp')).toEqual(['gpp', 'objections'])
    expect(parseTopics(null)).toEqual([])
  })

  it('maps products to slugs, skills to categories, and saved to ids', () => {
    expect(questionFilter(['gpp', 'compliance', 'saved'], ['id1'])).toEqual({
      slugs: ['guaranteed-protect-plus'], categories: ['compliance', 'suitability'], ids: ['id1'],
    })
    expect(questionFilter(['gpp'], ['id1']).ids).toEqual([])
  })

  it('pulls a product\'s cases, objections only for the objections topic, and saved cards', () => {
    const src = { objections: CURATED_OBJECTIONS, cases: CASES, sheets: [] }
    const apa = otherCards(['apa'], src, [])
    expect(apa.length).toBeGreaterThan(0)
    expect(apa.every((c) => c.kind === 'case' && c.product.startsWith('Pro Achiever'))).toBe(true)
    expect(otherCards(['objections'], src, []).every((c) => c.kind === 'objection')).toBe(true)
    expect(otherCards(['saved'], src, [`o:${CURATED_OBJECTIONS[0].id}`]).map((c) => c.key)).toEqual([`o:${CURATED_OBJECTIONS[0].id}`])
  })
})
