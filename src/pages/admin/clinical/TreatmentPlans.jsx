import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, Check, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useT, useMoney } from '@/i18n'
import { quoteTotal } from '@/data'
import { JOURNEY_STAGES, categoryName } from '@/data/reference'
import { formatDate, diffDays } from '@/lib/dates'
import { Button, Card, EmptyState, PageHeader, SearchInput, StatusBadge } from '@/components/ui'
import { StatStrip, PatientCell, useData } from './shared'

/** Builds one treatment plan per patient from their approved quotation / accepted recommendation. */
export function usePlans() {
  const d = useData()
  return useMemo(() => d.patients.map((p) => {
    const quote = d.quotations.find((q) => q.patientId === p.id && q.status === 'Approved')
    const rec = d.recommendations.find((r) => r.patientId === p.id && r.status === 'Accepted')
    if (!quote && !rec) return null
    const adm = d.admissions.find((a) => a.patientId === p.id && a.status !== 'Cancelled')
    const dis = d.discharges.find((x) => x.patientId === p.id)
    const steps = [
      ['Quotation approved', !!quote],
      ['Admission confirmed', !!adm && ['Confirmed', 'Admitted', 'Discharged'].includes(adm.status)],
      ['Procedure done', !!adm?.procedureDate && diffDays(adm.procedureDate) < 0],
      ['Discharged', adm?.status === 'Discharged' || dis?.status === 'Completed'],
      ['Fit to travel', dis?.fitToTravel === 'Confirmed'],
    ]
    const idx = JOURNEY_STAGES.indexOf(p.stage)
    const status = !quote ? 'Awaiting approval' : idx >= JOURNEY_STAGES.indexOf('Return') || dis?.status === 'Completed' ? 'Completed' : adm?.status === 'Admitted' || idx >= JOURNEY_STAGES.indexOf('Treatment') ? 'In progress' : 'Approved'
    return {
      id: p.id, patient: p, quote, rec, adm, dis, steps, status,
      hospitalId: quote?.hospitalId ?? rec?.hospitalId, doctorId: quote?.doctorId ?? rec?.doctorId,
      treatment: quote?.treatment ?? rec?.treatment, cost: quote ? quoteTotal(quote.breakdown) : rec?.estCost, duration: quote?.duration ?? rec?.duration,
    }
  }).filter(Boolean), [d])
}

const STATUS_TONE = { 'Awaiting approval': 'Pending', Approved: 'Approved', 'In progress': 'In Progress', Completed: 'Completed' }

export default function TreatmentPlans() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const plans = usePlans()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const rows = plans.filter((x) => (tab === 'all' || x.status === tab) && (!q || [x.patient.name, x.treatment, d.hospitals.find((h) => h.id === x.hospitalId)?.name].some((v) => v?.toLowerCase().includes(q.toLowerCase()))))
  const needPlan = d.patients.filter((p) => ['Consultation', 'Quotation'].includes(p.stage) && !plans.some((x) => x.id === p.id))
  const count = (s) => plans.filter((x) => x.status === s).length

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.treatmentPlans')} description="The treatment each patient agreed with their hospital, and how far it has progressed." />
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'Awaiting approval', label: 'Awaiting approval', value: count('Awaiting approval'), dot: 'bg-amber-500', tone: 'gold', hint: 'hospital chosen, quote pending' },
        { key: 'Approved', label: 'Approved', value: count('Approved'), dot: 'bg-sky-500', hint: 'before admission' },
        { key: 'In progress', label: 'In progress', value: count('In progress'), dot: 'bg-brand-500', hint: 'patient in treatment' },
        { key: 'Completed', label: 'Completed', value: count('Completed'), dot: 'bg-ink-300', hint: 'treatment finished' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search patient, treatment, hospital…" className="w-full sm:w-80" />
        {tab !== 'all' && <Button size="sm" variant="ghost" onClick={() => setTab('all')}>Show all {plans.length} plans</Button>}
      </div>
      {rows.length === 0 ? <Card><EmptyState icon={ClipboardList} title="No treatment plans match" description="Plans appear once a patient accepts a hospital or approves a quotation." /></Card> : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {rows.map((x) => {
            const h = d.hospitals.find((hh) => hh.id === x.hospitalId)
            const doc = d.doctors.find((dd) => dd.id === x.doctorId)
            const done = x.steps.filter(([, ok]) => ok).length
            return (
              <Card key={x.id} padded={false} className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 p-5">
                  <PatientCell patient={x.patient} tab="treatment-plan" sub={`${categoryName(x.patient.category)} · ${x.patient.id}`} />
                  <StatusBadge size="sm" status={STATUS_TONE[x.status]} />
                </div>
                <div className="grid grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
                  {[['Hospital', h?.name], ['Doctor', doc?.name ?? '—'], ['Estimated cost', x.cost ? money(x.cost) : '—'], ['Duration', x.duration]].map(([k, v]) => (
                    <div key={k} className="bg-white px-4 py-3"><p className="text-2xs text-ink-500">{k}</p><p className="truncate text-[13px] font-semibold text-ink-900" title={v}>{v}</p></div>
                  ))}
                </div>
                <div className="p-5">
                  <p className="mb-3 text-[13px] text-ink-700"><b className="font-semibold text-ink-900">{x.treatment}</b>{x.adm && <span className="text-ink-500"> · admission {formatDate(x.adm.admitDate)}{x.adm.procedureDate ? ` · procedure ${formatDate(x.adm.procedureDate)}` : ''}</span>}</p>
                  <ol className="flex items-start">
                    {x.steps.map(([label, ok], i) => (
                      <li key={label} className="relative flex flex-1 flex-col items-center text-center">
                        {i < x.steps.length - 1 && <span className={cn('absolute top-[11px] h-0.5 w-[calc(100%-22px)] start-[calc(50%+11px)]', ok && x.steps[i + 1][1] ? 'bg-brand-500' : 'bg-ink-200')} />}
                        <span className={cn('relative grid h-6 w-6 place-items-center rounded-full text-2xs font-semibold', ok ? 'bg-brand-600 text-white' : 'border-2 border-ink-200 bg-white text-ink-400')}>{ok ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
                        <span className={cn('mt-1.5 px-1 text-2xs leading-tight', ok ? 'text-ink-900' : 'text-ink-400')}>{label}</span>
                      </li>
                    ))}
                  </ol>
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
                    <span className="text-xs text-ink-500">{done} of {x.steps.length} milestones</span>
                    <Link to={`/admin/cases/${x.id}?tab=treatment-plan`} className="inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline">Open plan <ArrowRight size={14} className="rtl:rotate-180" /></Link>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      {needPlan.length > 0 && tab === 'all' && (
        <Card className="mt-6">
          <h3 className="text-[15px] font-semibold text-ink-900">Waiting for a decision</h3>
          <p className="mb-3 text-[13px] text-ink-500">These patients are consulting or reviewing quotations — a plan is created once they choose.</p>
          <ul className="divide-y divide-line">
            {needPlan.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1"><PatientCell patient={p} tab="quotations" /></div>
                <StatusBadge size="sm" status={p.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}
