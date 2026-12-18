import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Clock, UserPlus, Columns3, List } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useCollection } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useT } from '@/i18n'
import { COORDINATORS, JOURNEY_PHASES, JOURNEY_STAGES, PRIORITIES, countryName, categoryName } from '@/data/reference'
import { timeAgo, toDate } from '@/lib/dates'
import { Avatar, Button, CountryChip, PageHeader, PriorityBadge, SearchInput, Segmented, Select, StatusBadge, JourneyMini, Card, EmptyState } from '@/components/ui'

const PHASE_DOT = { enquiry: 'bg-gold-500', planning: 'bg-sky-500', travel: 'bg-violet-500', care: 'bg-brand-500', after: 'bg-brand-300', closed: 'bg-ink-300' }
const PRIORITY_ORDER = { Urgent: 0, High: 1, Medium: 2, Low: 3 }

function CaseCard({ p, L, t }) {
  const idx = JOURNEY_STAGES.indexOf(p.stage)
  return (
    <Link to={`/admin/cases/${p.id}`} className="block rounded-xl border border-line bg-white p-3.5 shadow-card transition hover:border-brand-300 hover:shadow-lift">
      <div className="flex items-start gap-2.5">
        <Avatar name={p.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13.5px] font-semibold text-ink-900">{p.name}</p>
          <p className="tabular truncate text-2xs text-ink-500">{p.id} · {countryName(p.country)}</p>
        </div>
        <PriorityBadge priority={p.priority} />
      </div>
      <p className="mt-2.5 truncate text-[13px] text-ink-700">{categoryName(p.category)} — {p.treatment}</p>
      <div className="mt-2.5"><StatusBadge size="sm" status={p.status} /></div>
      <JourneyMini className="mt-3" stageIndex={idx} label={`${t(`journey.${p.stage}`)} · ${idx + 1}/14`} />
      <div className="mt-3 flex items-center justify-between border-t border-line pt-2.5 text-2xs text-ink-500">
        <span className="truncate">{L.staff(p.coordinatorId)?.name}</span>
        <span className="inline-flex shrink-0 items-center gap-1"><Clock size={11} />{timeAgo(p.lastActivity)}</span>
      </div>
    </Link>
  )
}

export default function CaseBoard() {
  const t = useT()
  const L = useLookups()
  const patients = useCollection('patients')
  const [q, setQ] = useState('')
  const [coordinator, setCoordinator] = useState('')
  const [priority, setPriority] = useState('')
  const [view, setView] = useState('board')

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return patients
      .filter((p) => (!s || [p.name, p.id, p.treatment, p.condition].some((v) => v?.toLowerCase().includes(s))) && (!coordinator || p.coordinatorId === coordinator) && (!priority || p.priority === priority))
      .sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || toDate(b.lastActivity) - toDate(a.lastActivity))
  }, [patients, q, coordinator, priority])

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.cases')}
        description="Every open case by where it is in the journey. Urgent cases come first in each column."
        actions={<Link to="/admin/patients?new=1"><Button icon={UserPlus}>Register patient</Button></Link>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search name, ID, treatment…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-48" value={coordinator} onChange={(e) => setCoordinator(e.target.value)} placeholder="All coordinators" options={COORDINATORS.map((c) => ({ value: c.id, label: c.name }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-40" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="All priorities" options={PRIORITIES} />
        <Segmented className="ms-auto hidden md:inline-flex" value={view} onChange={setView} options={[{ value: 'board', label: 'Board', icon: Columns3 }, { value: 'list', label: 'List', icon: List }]} />
      </div>

      {view === 'board' ? (
        <div className="scroll-thin -mx-4 flex gap-3 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          {JOURNEY_PHASES.map((ph) => {
            const list = rows.filter((p) => ph.stages.includes(p.stage))
            return (
              <section key={ph.id} className="flex w-[272px] shrink-0 flex-col rounded-2xl border border-line/70 bg-canvas/80" aria-label={ph.label}>
                <header className="flex items-center justify-between px-3.5 pb-2 pt-3">
                  <h2 className="flex items-center gap-2 text-[13px] font-semibold text-ink-900"><span className={cn('h-2 w-2 rounded-full', PHASE_DOT[ph.id])} />{ph.label}</h2>
                  <span className="tabular rounded-full bg-white px-2 py-0.5 text-2xs font-semibold text-ink-500 ring-1 ring-line">{list.length}</span>
                </header>
                <p className="px-3.5 pb-2 text-2xs text-ink-400">{ph.stages.map((s) => t(`journey.${s}`)).join(' · ')}</p>
                <div className="flex flex-1 flex-col gap-2 p-2 pt-0">
                  {list.map((p) => <CaseCard key={p.id} p={p} L={L} t={t} />)}
                  {list.length === 0 && <p className="grid flex-1 place-items-center rounded-xl border border-dashed border-ink-200 px-3 py-8 text-center text-xs text-ink-400">No cases here</p>}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <Card padded={false} className="overflow-hidden">
          {rows.length === 0 && <EmptyState title="No cases match" description="Try a different search or clear the filters." />}
          <ul className="divide-y divide-line">
            {rows.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/cases/${p.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-mint-soft">
                  <Avatar name={p.name} size="sm" />
                  <div className="w-52 min-w-0"><p className="truncate text-sm font-semibold text-ink-900">{p.name}</p><p className="tabular text-xs text-ink-500">{p.id}</p></div>
                  <CountryChip code={p.country} name={countryName(p.country)} className="w-36" />
                  <p className="min-w-0 flex-1 truncate text-[13px] text-ink-700">{categoryName(p.category)} — {p.treatment}</p>
                  <JourneyMini className="w-40" stageIndex={JOURNEY_STAGES.indexOf(p.stage)} label={t(`journey.${p.stage}`)} />
                  <StatusBadge size="sm" status={p.status} />
                  <PriorityBadge priority={p.priority} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
