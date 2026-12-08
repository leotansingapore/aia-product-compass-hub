import { describe, expect, it } from 'vitest'
import {
  dealByKind, keepCard, lessonQuestionCard, productCards, productsToLoad, PRODUCT_TOPICS,
  BOX_DAYS, DAY_MS, buildFeed, grade, insertAfter, parseTopics, questionFilter,
  type Boxes, type FeedCard, type QuestionCard,
} from './feed'

const q = (id: string): QuestionCard => ({
  kind: 'question', key: `q:${id}`, id, question: id, options: ['a', 'b'], correct: 0, explanation: '', tag: '', source: '', product: 'X',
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
    const facts = Array.from({ length: 10 }, (_, n): FeedCard => ({ kind: 'fact', key: `f:x:${n}`, product: '', front: '', back: '' }))
    const dealt = dealByKind([...facts, idea(1), idea(2)], seq())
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
  const apa = PRODUCT_TOPICS.find((t) => t.id === 'apa')!
  const gpp = PRODUCT_TOPICS.find((t) => t.id === 'gpp')!

  it('keeps known product topics once, in order, and drops the retired ones', () => {
    expect(parseTopics('gpp,nope,objections,gpp,saved')).toEqual(['gpp', 'saved'])
    expect(parseTopics(null)).toEqual([])
    expect(apa.week).toBe(1)
    expect(gpp.week).toBe(3)
  })

  it('queries the study bank by product slug and saved bank id, never by a lesson question id', () => {
    const saved = ['q:id1', 'q:pm-apa-3-1', 'f:apa:Entry age']
    expect(questionFilter(['gpp', 'saved'], saved)).toEqual({ slugs: ['guaranteed-protect-plus'], ids: ['id1'] })
    expect(questionFilter(['gpp'], saved).ids).toEqual([])
  })

  it('loads a saved card\'s product, but keeps only the saved card from it', () => {
    const saved = ['f:apa:Entry age']
    expect(productsToLoad(['gpp', 'saved'], saved).map((t) => t.id)).toEqual(['apa', 'gpp'])
    expect(productsToLoad(['gpp'], saved).map((t) => t.id)).toEqual(['gpp'])
    const fact = (key: string): FeedCard => ({ kind: 'fact', key, product: '', front: '', back: '' })
    expect(keepCard(fact('f:apa:Entry age'), ['gpp', 'saved'], saved)).toBe(true)
    expect(keepCard(fact('f:apa:Free-look'), ['gpp', 'saved'], saved)).toBe(false)
    expect(keepCard(fact('f:gpp:Free-look'), ['gpp', 'saved'], saved)).toBe(true)
  })
})

describe('cards from the Product Mastery track', () => {
  const apa = PRODUCT_TOPICS.find((t) => t.id === 'apa')!

  it('turns a lesson quiz question into a question card keyed by product, day and place', () => {
    const card = lessonQuestionCard({ index: 2, question: 'Q?', options: [{ key: 'A', text: 'a', correct: false }, { key: 'B', text: 'b', correct: true }] }, 3, apa)
    expect(card).toMatchObject({ key: 'q:pm-apa-3-2', id: 'pm-apa-3-2', options: ['a', 'b'], correct: 1, tag: 'Day 3', product: 'Pro Achiever 3.0' })
  })

  it('makes the one idea, then a guess-then-reveal card per spec row and per number', () => {
    const body = [
      '## Key specs / mechanics', '', '| Item | Value |', '|---|---|', '| Entry age | 1 month to 70 |', '| Free-look | 14 days |', '',
      '## Numbers worth memorising', '',
      '1. Break-even at $12K premium: **Year 34**',
      '2. Death-benefit floor: 100% of premiums paid',
      '3. **Medical inflation 2004-2024: +55.8%** [Brochure p.1]',
      '4. No number here', '',
      '## Common pitch failure modes', '| Not | a spec |',
    ].join('\n')
    const cards = productCards(apa, { description: 'The idea.', body }, '/x')
    expect(cards.map((c) => (c.kind === 'fact' ? [c.front, c.back] : c.kind))).toEqual([
      'idea',
      ['Entry age?', '1 month to 70'],
      ['Free-look?', '14 days'],
      ['Break-even at $12K premium: ___', 'Break-even at $12K premium: **Year 34**'],
      ['Death-benefit floor: ___', 'Death-benefit floor: 100% of premiums paid'],
      ['Medical inflation 2004-2024: ___', '**Medical inflation 2004-2024: +55.8%**'],
    ])
    expect(cards[1].key).toBe('f:apa:Entry age')
  })

  it('shows the whole one-idea line, not the 240-character list preview', () => {
    const line = `APA is ${'a long idea '.repeat(30)}end.`
    const cards = productCards(apa, { description: line.slice(0, 240), body: `# APA\n\n> **The one idea:** **${line}**\n` }, '/x')
    expect(cards[0]).toMatchObject({ kind: 'idea', idea: line })
    expect(productCards(apa, { description: 'Fallback.', body: '# APA' }, '/x')[0]).toMatchObject({ idea: 'Fallback.' })
  })
})
