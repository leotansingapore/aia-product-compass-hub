// NorthStar - /north-star: the scroll-to-learn feed we are building towards,
// each item laid against what the academy has today. Fed by src/data/northStar.ts;
// work that ships flips its item there. Filters live in the URL (?area= &status=
// &phase=) and every card has an anchor (#<id>), so a link lands on one item.
// Same layout as ActivityTracker's /north-star.

import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Play, X } from 'lucide-react'
import { InfoTip } from '@/components/InfoTip'
import { LeoOnly } from '@/components/LeoOnly'
import { cn } from '@/lib/utils'
import { NS_AREAS, NS_AREA_ORDER, NS_ITEMS, NS_PHASES, NS_THESIS, type NsItem, type NsStatus } from '@/data/northStar'

const STATUS_ORDER: NsStatus[] = ['missing', 'partial', 'have']
const STATUS_META: Record<NsStatus, { label: string; chip: string; bar: string }> = {
  have: { label: 'Built', chip: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300', bar: 'bg-emerald-500' },
  partial: { label: 'Partly built', chip: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300', bar: 'bg-amber-400' },
  missing: { label: 'Not built', chip: 'bg-muted text-muted-foreground', bar: 'bg-muted-foreground/25' },
}

const rollup = (items: NsItem[]) => ({
  have: items.filter((i) => i.status === 'have').length,
  partial: items.filter((i) => i.status === 'partial').length,
  missing: items.filter((i) => i.status === 'missing').length,
})

function ProgressBar({ items, className }: { items: NsItem[]; className?: string }) {
  const r = rollup(items)
  const total = items.length || 1
  return (
    <div className={cn('flex h-2 w-full overflow-hidden rounded-full bg-muted', className)} aria-hidden>
      {(['have', 'partial', 'missing'] as NsStatus[]).map((s) => (
        <div key={s} className={STATUS_META[s].bar} style={{ width: `${(r[s] / total) * 100}%` }} />
      ))}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'min-h-[36px] shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors [@media(pointer:coarse)]:min-h-[44px]',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:text-foreground',
      )}
    >
      {children}
    </button>
  )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[76px_1fr] gap-2 text-xs sm:grid-cols-[96px_1fr]">
      <dt className="font-semibold text-muted-foreground">{label}</dt>
      <dd className="leading-relaxed">{children}</dd>
    </div>
  )
}

function ItemCard({ item, highlighted }: { item: NsItem; highlighted: boolean }) {
  return (
    <article
      id={item.id}
      data-testid="north-star-item"
      className={cn('scroll-mt-24 space-y-2.5 rounded-xl border bg-card p-3.5', highlighted && 'ring-2 ring-primary')}
    >
      <div className="flex items-start gap-2">
        <h3 className="flex-1 text-sm font-bold leading-snug">{item.title}</h3>
        <span className={cn('shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold', STATUS_META[item.status].chip)}>
          {STATUS_META[item.status].label}
        </span>
      </div>
      <dl className="space-y-1.5">
        <Row label={item.ref}>{item.theirs}</Row>
        <Row label="We have">{item.ours}</Row>
        <Row label="To build">{item.build}</Row>
      </dl>
      <span className="inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">Phase {item.phase}</span>
    </article>
  )
}

export default function NorthStarPage() {
  return (
    <LeoOnly>
      <NorthStar />
    </LeoOnly>
  )
}

function NorthStar() {
  const { hash } = useLocation()
  const [params, setParams] = useSearchParams()
  const area = NS_AREA_ORDER.find((a) => a === params.get('area'))
  const status = STATUS_ORDER.find((s) => s === params.get('status'))
  const phase = NS_PHASES.find((p) => String(p.n) === params.get('phase'))
  const filtered = Boolean(area || status || phase)
  const target = hash.slice(1)

  const setFilter = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params)
    if (value === undefined || next.get(key) === value) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  const clearFilters = () => setParams(new URLSearchParams(), { replace: true })

  // A phase filters a list below the fold, so the tap brings it into view.
  const specRef = useRef<HTMLElement>(null)
  const showPhase = (n: number) => {
    const turningOn = params.get('phase') !== String(n)
    setFilter('phase', String(n))
    if (turningOn) requestAnimationFrame(() => specRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }))
  }

  // A shared link lands on its card (#item-id), or on the filtered spec.
  useEffect(() => {
    if (!target && !filtered) return
    const t = window.setTimeout(() => {
      const el = target ? document.getElementById(target) : specRef.current
      el?.scrollIntoView?.({ block: 'start' })
    }, 60)
    return () => window.clearTimeout(t)
    // Only on arrival: a filter tapped later scrolls through showPhase.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const shown = useMemo(
    () => NS_ITEMS.filter((i) => (!area || i.area === area) && (!status || i.status === status) && (!phase || i.phase === phase.n)),
    [area, status, phase],
  )
  const byArea = NS_AREA_ORDER.map((a) => ({ area: a, items: shown.filter((i) => i.area === a) })).filter((g) => g.items.length > 0)
  const all = rollup(NS_ITEMS)

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 pb-16" data-testid="north-star-page">
      <header className="space-y-3">
        <div className="flex items-center gap-2">
          <h1 className="flex flex-1 items-center gap-1 text-lg font-bold">
            North star: learn by scrolling
            <InfoTip label="About the north star">Measured against 26 learning-feed apps and the research on attention and memory. The long spec is docs/north-star/ in the repo.</InfoTip>
          </h1>
          <Link
            to="/scroll"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
          >
            <Play className="h-3.5 w-3.5" aria-hidden />
            Try the feed
          </Link>
        </div>
        <div className="space-y-1.5" data-testid="north-star-progress">
          <ProgressBar items={NS_ITEMS} className="h-2.5" />
          <p className="text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">{all.have} of {NS_ITEMS.length} built</span>
            {' · '}{all.partial} partly built{' · '}{all.missing} not built
          </p>
        </div>
      </header>

      <div className="space-y-2 rounded-2xl border bg-muted/20 p-4">
        {NS_THESIS.map((p) => (
          <p key={p} className="text-sm leading-relaxed">{p}</p>
        ))}
      </div>

      <section className="space-y-2" aria-labelledby="ns-phases">
        <h2 id="ns-phases" className="text-sm font-bold">Build order</h2>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {NS_PHASES.map((p) => {
            const items = NS_ITEMS.filter((i) => i.phase === p.n)
            const active = phase?.n === p.n
            return (
              <button
                key={p.n}
                type="button"
                onClick={() => showPhase(p.n)}
                aria-pressed={active}
                className={cn('space-y-1.5 rounded-xl border bg-card p-3 text-left transition-colors hover:border-primary/50', active && 'border-primary ring-1 ring-primary')}
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Phase {p.n}</p>
                <p className="text-sm font-bold leading-snug">{p.title}</p>
                <p className="text-xs leading-snug text-muted-foreground">{p.goal}</p>
                <ProgressBar items={items} />
                <p className="text-[11px] tabular-nums text-muted-foreground">{rollup(items).have} of {items.length} built</p>
              </button>
            )
          })}
        </div>
      </section>

      <section ref={specRef} className="scroll-mt-24 space-y-3" aria-labelledby="ns-spec">
        <div className="flex items-center gap-2">
          <h2 id="ns-spec" className="flex-1 text-sm font-bold">The spec</h2>
          {filtered && (
            <button type="button" onClick={clearFilters} className="inline-flex min-h-[44px] items-center gap-1 text-xs font-semibold text-primary hover:underline">
              <X className="h-3.5 w-3.5" aria-hidden />
              Clear filters
            </button>
          )}
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by status">
          <Chip active={!status} onClick={() => setFilter('status', undefined)}>All {NS_ITEMS.length}</Chip>
          {STATUS_ORDER.map((s) => (
            <Chip key={s} active={status === s} onClick={() => setFilter('status', s)}>{STATUS_META[s].label} {all[s]}</Chip>
          ))}
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by area">
          <Chip active={!area} onClick={() => setFilter('area', undefined)}>Every area</Chip>
          {NS_AREA_ORDER.map((a) => (
            <Chip key={a} active={area === a} onClick={() => setFilter('area', a)}>{NS_AREAS[a].label}</Chip>
          ))}
        </div>

        {byArea.length === 0 ? (
          <div className="space-y-2 rounded-xl border border-dashed p-6 text-center">
            <p className="text-sm text-muted-foreground">Nothing matches these filters.</p>
            <button type="button" onClick={clearFilters} className="min-h-[44px] text-xs font-semibold text-primary hover:underline">Clear filters</button>
          </div>
        ) : (
          byArea.map(({ area: a, items }) => (
            <div key={a} className="space-y-2" data-testid={`north-star-area-${a}`}>
              <div className="flex items-center gap-2 pt-2">
                <h3 className="text-base font-bold">{NS_AREAS[a].label}</h3>
                <span className="text-xs tabular-nums text-muted-foreground">{rollup(items).have}/{items.length}</span>
                <InfoTip label={`About ${NS_AREAS[a].label}`}>{NS_AREAS[a].hint}</InfoTip>
              </div>
              <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                {items.map((item) => <ItemCard key={item.id} item={item} highlighted={item.id === target} />)}
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  )
}
