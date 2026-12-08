// ScrollPage - /scroll: learn a product by scrolling. Pick products, then swipe
// a full-screen feed of its Product Mastery lesson questions, its study-bank
// questions and guess-then-reveal facts from its cheat sheet. A miss comes back
// five cards later and again tomorrow; a done card marks today's goal. Products
// live in the URL (?topics=apa,gpp) and are remembered. Leo's sign-ins only
// while it is a prototype.
// Spec and build order: /north-star (src/data/northStar.ts).

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Bookmark, BookmarkCheck, ChevronUp, Loader2, SlidersHorizontal, X } from 'lucide-react'
import { supabase } from '@/integrations/supabase/client'
import { fetchAllRows } from '@/lib/fetchAllRows'
import { useLocalStorage } from '@/hooks/useLocalStorage'
import { useHideAssistantWhile } from '@/components/assistant/assistantVisibility'
import { LeoOnly } from '@/components/LeoOnly'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { getSheet } from '@/features/cheat-sheets/content'
import { loadDay } from '@/features/product-mastery-track/content'
import type { QuestionBankQuestion } from '@/types/questionBank'
import {
  DAILY_GOAL, PRODUCT_TOPICS, RETRY_GAP, SAVED_TOPIC, buildFeed, grade, insertAfter, keepCard, lessonQuestionCard, localDay,
  parseTopics, productCards, productsToLoad, questionCard, questionFilter,
  type Boxes, type FeedCard, type QuestionCard, type Topic,
} from '@/features/scroll/feed'

const PAGE = 12

/** A product's five Product Mastery lessons (their quizzes) and its cheat sheet, as cards. */
async function loadProduct(topic: Topic): Promise<FeedCard[]> {
  const first = (topic.week! - 1) * 5 + 1
  const [days, sheet] = await Promise.all([
    Promise.all([0, 1, 2, 3, 4].map((n) => loadDay(first + n))),
    getSheet('product-mastery', `week-${String(topic.week).padStart(2, '0')}`),
  ])
  const questions = days.flatMap((d) => (d ? d.quiz.map((q) => lessonQuestionCard(q, d.dayNumber, topic)) : []))
  const facts = sheet ? productCards(topic, { description: sheet.entry.description, body: sheet.body }, `/cheat-sheets/product-mastery/${sheet.entry.slug}`) : []
  return [...questions, ...facts]
}

interface Today { date: string; answered: number; right: number }

export default function ScrollPageGate() {
  return (
    <LeoOnly>
      <ScrollPage />
    </LeoOnly>
  )
}

function ScrollPage() {
  useHideAssistantWhile(true)
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  const topics = parseTopics(params.get('topics'))
  const topicsKey = topics.join(',')

  const [lastTopics, setLastTopics] = useLocalStorage<string[]>('scroll.topics', [])
  const [saved, setSaved] = useLocalStorage<string[]>('scroll.saved', [])
  const [boxes, setBoxes] = useLocalStorage<Boxes>('scroll.boxes', {})
  const [todayRaw, setToday] = useLocalStorage<Today>('scroll.today', { date: '', answered: 0, right: 0 })
  const today = todayRaw.date === localDay() ? todayRaw : { date: localDay(), answered: 0, right: 0 }

  const [picking, setPicking] = useState(false)
  const [cards, setCards] = useState<FeedCard[] | null>(null)
  const [answers, setAnswers] = useState<Record<string, number>>({})
  const [opened, setOpened] = useState<Record<string, boolean>>({})
  const [limit, setLimit] = useState(PAGE)
  const [combo, setCombo] = useState(0)
  const [streaks, setStreaks] = useState<Record<string, number>>({})
  const scrollRef = useRef<HTMLDivElement>(null)

  // A link that names topics wins; otherwise open on the topics picked last time.
  useEffect(() => {
    if (topics.length === 0 && lastTopics.length > 0) setParams({ topics: lastTopics.join(',') }, { replace: true })
    // Only when the URL has no topics.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicsKey])

  // Saved cards as they were when the topics were applied, so saving mid-feed does not reshuffle it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const savedSnap = useMemo(() => saved, [topicsKey])
  const filter = questionFilter(topics, savedSnap)
  // shortcut: saved ids ride in the URL, so a few hundred saved questions would overflow it; move saves to a table first (north-star habit-saved).
  const orParts = [
    filter.slugs.length > 0 && `product_slug.in.(${filter.slugs.join(',')})`,
    filter.ids.length > 0 && `id.in.(${filter.ids.join(',')})`,
  ].filter(Boolean) as string[]

  const questions = useQuery({
    queryKey: ['scroll-questions', orParts],
    enabled: orParts.length > 0,
    staleTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: () =>
      fetchAllRows<QuestionBankQuestion>((from, to) =>
        supabase
          .from('question_bank_questions' as never)
          .select('id,product_slug,category,question,options,correct_answer,explanation')
          .eq('bank_type', 'study')
          .or(orParts.join(','))
          .order('id', { ascending: true })
          .range(from, to),
      ),
  })
  const toLoad = productsToLoad(topics, savedSnap)
  const products = useQuery({
    queryKey: ['scroll-products', toLoad.map((t) => t.id)],
    queryFn: async () => (await Promise.all(toLoad.map(loadProduct))).flat(),
    staleTime: Infinity,
  })
  const ready = (orParts.length === 0 || questions.isSuccess) && products.isSuccess

  // Build the feed once per topic choice; answers then only insert cards after the current one.
  useEffect(() => {
    if (topics.length === 0 || !ready) return
    const local = (products.data ?? []).filter((c) => keepCard(c, topics, savedSnap))
    const asked = [...(questions.data ?? []).map(questionCard), ...local.filter((c): c is QuestionCard => c.kind === 'question')]
    setCards(buildFeed(asked, local.filter((c) => c.kind !== 'question'), boxes, Date.now()))
    setAnswers({})
    setStreaks({})
    setOpened({})
    setLimit(PAGE)
    setCombo(0)
    scrollRef.current?.scrollTo({ top: 0 })
    // boxes and saved are read at build time on purpose: answering must not rebuild the feed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicsKey, ready, questions.data, products.data])

  const step = (dir: 1 | -1) => {
    const el = scrollRef.current
    el?.scrollBy({ top: dir * el.clientHeight, behavior: 'smooth' })
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (picking || (e.target as HTMLElement)?.closest?.('input,textarea,[contenteditable]')) return
      if (e.key === 'ArrowDown' || e.key === 'j') { e.preventDefault(); step(1) }
      if (e.key === 'ArrowUp' || e.key === 'k') { e.preventDefault(); step(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [picking])

  const close = () => (location.key !== 'default' ? navigate(-1) : navigate('/'))

  const applyTopics = (next: string[]) => {
    setLastTopics(next)
    setParams({ topics: next.join(',') }, { replace: true })
    setPicking(false)
  }

  const answer = (index: number, card: QuestionCard, choice: number) => {
    if (answers[card.key] !== undefined) return
    const right = choice === card.correct
    const answered = today.answered + 1
    const rightCount = today.right + (right ? 1 : 0)
    setAnswers((a) => ({ ...a, [card.key]: choice }))
    setBoxes((b) => ({ ...b, [card.id]: grade(b[card.id], right, Date.now()) }))
    setToday({ date: today.date, answered, right: rightCount })
    setCombo(right ? combo + 1 : 0)
    setStreaks((s) => ({ ...s, [card.key]: right ? combo + 1 : 0 }))
    setCards((cs) => {
      let next = cs ?? []
      if (!right) next = insertAfter(next, index, { ...card, key: `${card.key}~${index}` }, RETRY_GAP)
      if (answered === DAILY_GOAL) next = insertAfter(next, index, { kind: 'done', key: `done:${index}`, right: rightCount, answered }, 1)
      return next
    })
  }

  const toggleSave = (key: string) => {
    const base = key.split('~')[0]
    setSaved((s) => (s.includes(base) ? s.filter((k) => k !== base) : [...s, base]))
  }

  if (topics.length === 0 || picking) {
    return (
      <TopicPicker
        initial={topics.length ? topics : lastTopics}
        savedCount={saved.length}
        onStart={applyTopics}
        onClose={topics.length ? () => setPicking(false) : close}
      />
    )
  }

  const shown = cards?.slice(0, limit) ?? []
  return (
    <div className="fixed inset-0 z-50 bg-background text-foreground" data-testid="scroll-feed">
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between bg-gradient-to-b from-background via-background/80 to-transparent px-3 pb-4 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <IconButton label="Close the feed" onClick={close}><X className="h-5 w-5" /></IconButton>
        <GoalRing answered={today.answered} />
        <IconButton label="Change topics" onClick={() => setPicking(true)}><SlidersHorizontal className="h-5 w-5" /></IconButton>
      </div>

      {questions.isError || products.isError ? (
        <Centered>
          <p className="text-base font-semibold">Could not load the questions.</p>
          <Button onClick={() => (questions.isError ? questions.refetch() : products.refetch())}>Try again</Button>
        </Centered>
      ) : !cards || !ready ? (
        <Centered>
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden />
          <p className="text-sm text-muted-foreground">Loading your feed</p>
        </Centered>
      ) : cards.length === 0 ? (
        <Centered>
          <p className="text-base font-semibold">Nothing to show for these topics yet.</p>
          <Button onClick={() => setPicking(true)}>Change topics</Button>
        </Centered>
      ) : (
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget
            if (el.scrollTop + el.clientHeight * 3 >= el.scrollHeight) setLimit((l) => Math.min(l + PAGE, cards.length))
          }}
          className="h-full snap-y snap-mandatory overflow-y-scroll overscroll-contain"
          aria-label="Learning feed. Swipe or use the arrow keys to move between cards."
        >
          {shown.map((card, i) => (
            <section key={card.key} className="flex h-full snap-start snap-always items-center justify-center px-5 pb-8 pt-16" data-testid={`scroll-card-${card.kind}`}>
              <div className="flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto">
                {card.kind === 'question' && <QuestionView card={card} chosen={answers[card.key]} combo={streaks[card.key] ?? 0} onAnswer={(c) => answer(i, card, c)} />}
                {card.kind === 'fact' && <FactView card={card} open={!!opened[card.key]} onOpen={() => setOpened((o) => ({ ...o, [card.key]: true }))} />}
                {card.kind === 'idea' && <IdeaView card={card} />}
                {card.kind === 'done' && <DoneView card={card} onNext={() => step(1)} onTopics={() => setPicking(true)} />}
                {card.kind !== 'done' && <CardFooter card={card} saved={saved.includes(card.key.split('~')[0])} onSave={() => toggleSave(card.key)} />}
              </div>
              {i === 0 && cards.length > 1 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-3 flex flex-col items-center text-xs text-muted-foreground" aria-hidden>
                  <ChevronUp className="h-5 w-5 animate-bounce" />
                  Swipe up
                </div>
              )}
            </section>
          ))}
          {limit >= cards.length && (
            <section className="flex h-full snap-start flex-col items-center justify-center gap-3 px-5 text-center">
              <p className="text-base font-semibold">You have seen every card for these topics.</p>
              <Button onClick={() => setPicking(true)}>Change topics</Button>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

// --- Pieces ----------------------------------------------------------------------

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-muted/70 text-foreground hover:bg-muted">
      {children}
    </button>
  )
}

function GoalRing({ answered }: { answered: number }) {
  const r = 15
  const c = 2 * Math.PI * r
  const shown = Math.min(answered, DAILY_GOAL)
  const met = answered >= DAILY_GOAL
  return (
    <div className="flex items-center gap-2" role="status" aria-label={`Today: ${answered} of ${DAILY_GOAL} answered`} data-testid="scroll-goal">
      <svg width="36" height="36" viewBox="0 0 36 36" className="-rotate-90" aria-hidden>
        <circle cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" className="stroke-muted" />
        <circle
          cx="18" cy="18" r={r} fill="none" strokeWidth="3.5" strokeLinecap="round"
          className={cn('transition-[stroke-dashoffset] duration-300', met ? 'stroke-emerald-500' : 'stroke-primary')}
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / DAILY_GOAL)}
        />
      </svg>
      <span className="text-xs font-semibold tabular-nums">{met ? `${answered} today` : `${shown}/${DAILY_GOAL}`}</span>
    </div>
  )
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">{children}</div>
}

function Kicker({ children }: { children: ReactNode }) {
  return <p className="text-xs font-semibold uppercase tracking-wider text-primary">{children}</p>
}

function QuestionView({ card, chosen, combo, onAnswer }: { card: QuestionCard; chosen: number | undefined; combo: number; onAnswer: (choice: number) => void }) {
  const done = chosen !== undefined
  return (
    <>
      <Kicker>{card.product} | {card.tag}</Kicker>
      <h2 className="text-xl font-bold leading-snug">{card.question}</h2>
      <div className="space-y-2">
        {card.options.map((option, i) => {
          const isRight = i === card.correct
          return (
            <button
              key={i}
              type="button"
              disabled={done}
              onClick={() => onAnswer(i)}
              className={cn(
                'w-full min-h-[52px] rounded-xl border px-4 py-3 text-left text-sm transition-colors',
                !done && 'bg-card hover:border-primary active:scale-[0.99]',
                done && isRight && 'border-emerald-500 bg-emerald-500/15',
                done && !isRight && i === chosen && 'border-red-500 bg-red-500/15',
                done && !isRight && i !== chosen && 'opacity-50',
              )}
            >
              {option}
            </button>
          )
        })}
      </div>
      {done && (
        <div role="status" className="space-y-1 rounded-xl bg-muted/60 p-3 text-sm">
          <p className="font-semibold">
            {chosen !== card.correct ? 'Not quite. This one comes back in a few cards.' : combo >= 2 ? `Right. ${combo} in a row.` : 'Right.'}
          </p>
          {card.explanation && <p className="leading-relaxed text-muted-foreground">{card.explanation}</p>}
        </div>
      )}
    </>
  )
}

/** `**bold**` in cheat-sheet text, shown bold. */
function Bolded({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <strong key={i} className="text-primary">{part}</strong> : part))}</>
}

function FactView({ card, open, onOpen }: { card: Extract<FeedCard, { kind: 'fact' }>; open: boolean; onOpen: () => void }) {
  return (
    <>
      <Kicker>Quick check | {card.product}</Kicker>
      <h2 className="text-2xl font-bold leading-snug">{card.front}</h2>
      {!open ? (
        <>
          <p className="text-sm text-muted-foreground">Say your answer in your head, then check.</p>
          <Button onClick={onOpen} className="h-12 self-start">Show me</Button>
        </>
      ) : (
        <p role="status" className="rounded-xl bg-muted/60 p-4 text-lg leading-snug"><Bolded text={card.back} /></p>
      )}
    </>
  )
}

function IdeaView({ card }: { card: Extract<FeedCard, { kind: 'idea' }> }) {
  return (
    <>
      <Kicker>The one idea | {card.title}</Kicker>
      <h2 className="text-2xl font-bold leading-snug">{card.idea}</h2>
      <Link to={card.href} className="inline-flex min-h-[44px] items-center text-sm font-semibold text-primary hover:underline">Open the cheat sheet</Link>
    </>
  )
}

function DoneView({ card, onNext, onTopics }: { card: Extract<FeedCard, { kind: 'done' }>; onNext: () => void; onTopics: () => void }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center" data-testid="scroll-done">
      <Kicker>Done for today</Kicker>
      <h2 className="text-3xl font-bold">{card.right} of {card.answered} right</h2>
      <p className="text-sm text-muted-foreground">That is today's {DAILY_GOAL}. Missed ones come back tomorrow. You can stop here, or keep going.</p>
      <Button onClick={onNext} className="h-12 w-full max-w-xs">Keep going</Button>
      <button type="button" onClick={onTopics} className="min-h-[44px] text-sm font-semibold text-primary hover:underline">Change topics</button>
    </div>
  )
}

const SOURCE: Record<Exclude<FeedCard['kind'], 'done'>, (c: FeedCard) => string> = {
  question: (c) => (c as QuestionCard).source,
  fact: (c) => `${(c as Extract<FeedCard, { kind: 'fact' }>).product} cheat sheet`,
  idea: (c) => `${(c as Extract<FeedCard, { kind: 'idea' }>).title} cheat sheet`,
}

function CardFooter({ card, saved, onSave }: { card: Exclude<FeedCard, { kind: 'done' }>; saved: boolean; onSave: () => void }) {
  const Icon = saved ? BookmarkCheck : Bookmark
  return (
    <div className="flex items-center justify-between border-t pt-2 text-xs text-muted-foreground">
      <span>From the {SOURCE[card.kind](card)}</span>
      <button type="button" onClick={onSave} aria-pressed={saved} className="inline-flex min-h-[44px] items-center gap-1.5 px-2 font-semibold hover:text-foreground">
        <Icon className={cn('h-4 w-4', saved && 'text-primary')} aria-hidden />
        {saved ? 'Saved' : 'Save'}
      </button>
    </div>
  )
}

function TopicPicker({ initial, savedCount, onStart, onClose }: { initial: string[]; savedCount: number; onStart: (t: string[]) => void; onClose: () => void }) {
  const [picked, setPicked] = useState(initial)
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  const group = (title: string, items: Topic[]) => (
    <div className="space-y-2">
      <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>
      <div className="flex flex-wrap gap-2">
        {items.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={picked.includes(t.id)}
            onClick={() => toggle(t.id)}
            className={cn(
              'min-h-[44px] rounded-full border px-4 text-sm font-semibold transition-colors',
              picked.includes(t.id) ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:border-primary/60',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  )
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background text-foreground" data-testid="scroll-picker">
      <div className="flex items-center px-3 pt-[max(env(safe-area-inset-top),0.5rem)]">
        <IconButton label="Close" onClick={onClose}><X className="h-5 w-5" /></IconButton>
      </div>
      <div className="mx-auto w-full max-w-md flex-1 space-y-6 overflow-y-auto px-5 pb-6 pt-2">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold">Which product do you want to learn?</h1>
          <p className="text-sm text-muted-foreground">Pick one or more. Change them any time from the feed.</p>
        </div>
        {group('Products', PRODUCT_TOPICS)}
        {savedCount > 0 && group(`Your saved cards (${savedCount})`, [SAVED_TOPIC])}
      </div>
      <div className="mx-auto w-full max-w-md px-5 pb-[max(env(safe-area-inset-bottom),1.25rem)] pt-2">
        <Button className="h-12 w-full text-base" disabled={picked.length === 0} onClick={() => onStart(picked)}>
          {picked.length === 0 ? 'Pick a topic to start' : 'Start'}
        </Button>
      </div>
    </div>
  )
}
