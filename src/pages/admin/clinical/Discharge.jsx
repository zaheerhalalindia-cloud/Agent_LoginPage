import { useMemo, useState } from 'react'
import { DoorOpen, Check, Plus, Plane, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { DISCHARGE_CHECKLIST } from '@/data'
import { formatDate, formatDateTime, relativeDay, diffDays } from '@/lib/dates'
import { Badge, Button, Card, EmptyState, PageHeader, Progress, useToast } from '@/components/ui'
import { FormModal, StatusMenu } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from './shared'

export default function Discharge() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [filter, setFilter] = useState('open')
  const [expanded, setExpanded] = useState(() => d.discharges.find((x) => x.status !== 'Completed')?.id ?? null)
  const [planOpen, setPlanOpen] = useState(false)
  const P = (id) => d.patients.find((p) => p.id === id)
  const H = (id) => d.hospitals.find((h) => h.id === id)

  const rows = useMemo(() => d.discharges.filter((x) => filter === 'all' || (filter === 'open' ? x.status !== 'Completed' : filter === 'today' ? diffDays(x.date) === 0 : x.status === filter))
    .sort((a, b) => new Date(a.date) - new Date(b.date)), [d.discharges, filter])

  const toggle = (x, k) => actions.update('discharges', x.id, (r) => ({ checklist: { ...r.checklist, [k]: !r.checklist[k] }, ...(k === 'fitness' ? { fitToTravel: !r.checklist[k] ? 'Confirmed' : 'Pending' } : {}) }))
  const setStatus = (x, s) => {
    const done = DISCHARGE_CHECKLIST.filter(([k]) => x.checklist[k]).length
    if (s === 'Completed' && done < DISCHARGE_CHECKLIST.length - 2) { toast('Finish the checklist first', { type: 'error', description: `${done} of ${DISCHARGE_CHECKLIST.length} items done` }); return }
    actions.update('discharges', x.id, { status: s })
    if (s === 'Completed') {
      actions.update('patients', x.patientId, { stage: 'Discharge', status: 'Discharged', lastActivity: new Date().toISOString() })
      const adm = d.admissions.find((a) => a.patientId === x.patientId && a.status === 'Admitted')
      if (adm) actions.update('admissions', adm.id, { status: 'Discharged' })
    }
    actions.logActivity(x.patientId, `Discharge ${s.toLowerCase()}`, H(x.hospitalId)?.name)
    toast(`${P(x.patientId)?.name} — discharge ${s.toLowerCase()}`)
  }
  const plan = (v) => {
    if (d.discharges.some((x) => x.patientId === v.patientId)) return 'This patient already has a discharge plan'
    const p = P(v.patientId)
    actions.add('discharges', { id: nextId('discharges', 'DIS-'), patientId: v.patientId, hospitalId: p.hospitalId, date: v.date, status: 'Planned', fitToTravel: 'Pending', summaryUploaded: false, checklist: Object.fromEntries(DISCHARGE_CHECKLIST.map(([k]) => [k, false])) })
    actions.logActivity(v.patientId, 'Discharge planned', v.date)
    toast('Discharge checklist created', { description: p.name })
    return undefined
  }
  const eligible = d.patients.filter((p) => ['Admission', 'Treatment'].includes(p.stage) && !d.discharges.some((x) => x.patientId === p.id))

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.discharge')} description="Discharge checklists, fitness to travel and the journey home." actions={<Button icon={Plus} onClick={() => setPlanOpen(true)} disabled={!eligible.length}>Plan discharge</Button>} />
      <StatStrip active={filter} onPick={(k) => setFilter(k === 'all' ? 'open' : k)} items={[
        { key: 'today', label: 'Discharging today', value: d.discharges.filter((x) => diffDays(x.date) === 0).length, dot: 'bg-gold-500' },
        { key: 'open', label: 'Open checklists', value: d.discharges.filter((x) => x.status !== 'Completed').length, dot: 'bg-amber-500', tone: 'gold' },
        { key: 'Planned', label: 'Planned', value: d.discharges.filter((x) => x.status === 'Planned').length, dot: 'bg-sky-500' },
        { key: 'Completed', label: 'Completed', value: d.discharges.filter((x) => x.status === 'Completed').length, dot: 'bg-brand-500' },
      ]} />
      {rows.length === 0 ? <Card><EmptyState icon={DoorOpen} title="No discharges here" description="Plan a discharge once the treating team gives an expected date." /></Card> : (
        <div className="space-y-3">
          {rows.map((x) => {
            const p = P(x.patientId)
            const done = DISCHARGE_CHECKLIST.filter(([k]) => x.checklist[k]).length
            const tr = d.travel.find((y) => y.patientId === x.patientId)
            const isOpen = expanded === x.id
            return (
              <Card key={x.id} padded={false} className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="w-24 shrink-0"><p className={cn('text-[13px] font-bold', diffDays(x.date) === 0 ? 'text-gold-700' : 'text-ink-900')}>{relativeDay(x.date)}</p><p className="text-2xs text-ink-500">{formatDate(x.date)}</p></div>
                  <div className="w-56 min-w-0"><PatientCell patient={p} tab="discharge" /></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-ink-900">{H(x.hospitalId)?.name}</p>
                    <p className="flex items-center gap-1.5 truncate text-xs text-ink-500"><Plane size={12} />{tr?.outbound ? `${tr.outbound.airline} ${tr.outbound.flightNo} · ${formatDateTime(tr.outbound.depart)}` : 'Return flight not booked'}</p></div>
                  <Badge tone={x.fitToTravel === 'Confirmed' ? 'success' : 'warning'} dot>Fit to travel: {x.fitToTravel}</Badge>
                  <div className="w-32"><Progress size="sm" value={(done / DISCHARGE_CHECKLIST.length) * 100} /><p className="mt-1 text-2xs text-ink-500">{done} of {DISCHARGE_CHECKLIST.length} done</p></div>
                  <StatusMenu size="sm" status={x.status} options={['Planned', 'Scheduled', 'Completed']} onChange={(s) => setStatus(x, s)} />
                  <button type="button" onClick={() => setExpanded(isOpen ? null : x.id)} className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 hover:bg-canvas" aria-expanded={isOpen} aria-label="Show checklist"><ChevronDown size={18} className={cn('transition-transform', isOpen && 'rotate-180')} /></button>
                </div>
                {isOpen && (
                  <ul className="grid grid-cols-1 gap-2 border-t border-line bg-canvas/40 p-4 sm:grid-cols-2 lg:grid-cols-5">
                    {DISCHARGE_CHECKLIST.map(([k, label]) => (
                      <li key={k}>
                        <button type="button" onClick={() => toggle(x, k)} className={cn('flex h-full w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start text-[13px] transition', x.checklist[k] ? 'border-brand-200 bg-white' : 'border-line bg-white/60 hover:border-ink-200')}>
                          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', x.checklist[k] ? 'bg-brand-600 text-white' : 'border-2 border-ink-200')}>{x.checklist[k] && <Check size={12} strokeWidth={3} />}</span>
                          <span className={x.checklist[k] ? 'text-ink-900' : 'text-ink-700'}>{label}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )
          })}
        </div>
      )}
      <p className="mt-3 text-xs text-ink-400">Fitness to travel is confirmed by the treating medical team before the return flight.</p>
      <FormModal open={planOpen} onClose={() => setPlanOpen(false)} title="Plan discharge" icon={DoorOpen} submitLabel="Create checklist"
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient in hospital', options: patientOptions(eligible) },
          { name: 'date', label: 'Expected discharge date', type: 'date', required: true, span: 2 },
        ]}
        onSubmit={plan} />
    </div>
  )
}
