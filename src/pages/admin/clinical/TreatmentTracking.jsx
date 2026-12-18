import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, Plus, Star, AlertTriangle, BedDouble, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useT } from '@/i18n'
import { categoryName } from '@/data/reference'
import { diffDays, formatDate, timeAgo } from '@/lib/dates'
import { Button, Card, EmptyState, PageHeader, StatusBadge, Timeline, useToast } from '@/components/ui'
import { FormModal } from '../case/kit'
import { StatStrip, PatientCell, useData } from './shared'

const IN_CARE = ['Admission', 'Treatment', 'Discharge']

export default function TreatmentTracking() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [updateFor, setUpdateFor] = useState(null)
  const [filter, setFilter] = useState('all')

  const active = useMemo(() => d.patients.filter((p) => IN_CARE.includes(p.stage) || d.admissions.some((a) => a.patientId === p.id && a.status === 'Admitted')).map((p) => {
    const adm = d.admissions.find((a) => a.patientId === p.id && ['Admitted', 'Confirmed'].includes(a.status)) ?? d.admissions.find((a) => a.patientId === p.id)
    const updates = d.treatmentUpdates.filter((u) => u.patientId === p.id).sort((a, b) => new Date(b.date) - new Date(a.date))
    // A discharged admission means the patient now continues as an outpatient (e.g. chemotherapy cycles).
    const outpatient = !adm || adm.status === 'Discharged'
    const inBed = adm && !outpatient && diffDays(adm.admitDate) <= 0
    const days = inBed ? -diffDays(adm.admitDate) + 1 : 0
    const updatedToday = updates[0] && diffDays(updates[0].date) === 0
    const nextAppt = d.appointments.filter((a) => a.patientId === p.id && a.status === 'Scheduled' && diffDays(a.date) >= 0).sort((a, b) => new Date(a.date) - new Date(b.date))[0]
    const next = !outpatient && adm.procedureDate && diffDays(adm.procedureDate) >= 0 ? ['Procedure', adm.procedureDate]
      : !outpatient && adm.expectedDischarge && diffDays(adm.expectedDischarge) >= 0 ? ['Expected discharge', adm.expectedDischarge]
        : nextAppt ? [`Next: ${nextAppt.kind}`, nextAppt.date] : null
    return { p, adm, updates, days, updatedToday, next, outpatient }
  }), [d])

  const rows = active.filter((x) => filter === 'all' || (filter === 'missing' ? !x.updatedToday && x.adm?.status === 'Admitted' : x.p.stage === filter))
  const feed = useMemo(() => [...d.treatmentUpdates].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 8), [d.treatmentUpdates])

  const add = (v) => {
    const p = updateFor
    actions.add('treatmentUpdates', { id: `TU-${Date.now()}`, patientId: p.id, date: new Date().toISOString(), title: v.title, note: v.note, by: v.by || 'Coordinator', type: v.type })
    if (v.type === 'milestone' && p.stage === 'Admission') actions.update('patients', p.id, { stage: 'Treatment', status: 'In Treatment' })
    actions.update('patients', p.id, { lastActivity: new Date().toISOString() })
    actions.logActivity(p.id, 'Treatment update', v.title)
    toast('Update shared', { description: `${p.name}'s family and agent are notified` })
    return undefined
  }

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.treatmentTracking')} description="Patients in hospital, their progress and whether the family received today's update." />
      <StatStrip active={filter} onPick={setFilter} items={[
        { label: 'In care', value: active.length, dot: 'bg-brand-500', hint: 'admitted or in treatment' },
        { key: 'missing', label: 'No update today', value: active.filter((x) => !x.updatedToday && x.adm?.status === 'Admitted').length, dot: 'bg-rose-500', tone: 'rose', hint: 'families waiting to hear' },
        { key: 'Treatment', label: 'In treatment', value: active.filter((x) => x.p.stage === 'Treatment').length, dot: 'bg-sky-500', hint: 'surgery done or ongoing care' },
        { key: 'Discharge', label: 'Being discharged', value: active.filter((x) => x.p.stage === 'Discharge').length, dot: 'bg-gold-500', hint: 'discharge checklist open' },
      ]} />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-3">
          {rows.length === 0 ? <Card><EmptyState icon={BedDouble} title="Nobody in this group" description="Patients appear here from admission until discharge." /></Card> : rows.map((x) => (
            <Card key={x.p.id} padded={false} className="overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-4">
                <PatientCell patient={x.p} tab="treatment" sub={`${categoryName(x.p.category)} · ${x.p.treatment}`} />
                <div className="flex items-center gap-2">
                  <StatusBadge size="sm" status={x.p.status} />
                  <Button size="xs" icon={Plus} onClick={() => setUpdateFor(x.p)}>Update</Button>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-px border-y border-line bg-line">
                <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">Hospital · ward</p><p className="truncate text-[13px] font-semibold text-ink-900">{x.adm ? `${d.hospitals.find((h) => h.id === x.adm.hospitalId)?.name.split(' ')[0]} · ${x.outpatient ? 'Outpatient clinic' : x.adm.ward}` : '—'}</p></div>
                <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">{x.outpatient ? 'Care setting' : 'Day in hospital'}</p><p className="tabular text-[13px] font-semibold text-ink-900">{x.outpatient ? 'Outpatient' : x.days ? `Day ${x.days}` : 'Not admitted yet'}</p></div>
                <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">{x.next?.[0] ?? 'Next milestone'}</p><p className="text-[13px] font-semibold text-ink-900">{x.next ? formatDate(x.next[1]) : '—'}</p></div>
              </div>
              <div className="flex items-start gap-3 px-5 py-3.5">
                {x.updates[0] ? (
                  <>
                    <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full', x.updates[0].type === 'milestone' ? 'bg-gold-50 text-gold-700' : 'bg-mint text-brand-700')}>{x.updates[0].type === 'milestone' ? <Star size={14} /> : <Activity size={14} />}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-semibold text-ink-900">{x.updates[0].title} <span className="font-normal text-ink-400">· {timeAgo(x.updates[0].date)}</span></p>
                      <p className="text-xs text-ink-500">{x.updates[0].note}</p>
                    </div>
                  </>
                ) : <p className="text-[13px] text-ink-500">No treatment updates yet.</p>}
              </div>
              {!x.updatedToday && x.adm?.status === 'Admitted' && (
                <p className="flex items-center gap-2 border-t border-rose-100 bg-rose-50/60 px-5 py-2.5 text-xs font-medium text-rose-700"><AlertTriangle size={14} />No update shared today — the family is expecting one.</p>
              )}
            </Card>
          ))}
        </div>
        <Card>
          <div className="mb-4 flex items-center justify-between"><h3 className="text-[15px] font-semibold text-ink-900">Latest updates</h3></div>
          <Timeline items={feed.map((u) => ({ id: u.id, title: u.title, description: `${d.patients.find((p) => p.id === u.patientId)?.name} — ${u.note}`, time: u.date, by: u.by, icon: u.type === 'milestone' ? Star : Activity, tone: u.type === 'milestone' ? 'gold' : 'brand' }))} />
          <Link to="/admin/admissions" className="mt-4 inline-flex items-center gap-1 text-[13px] font-semibold text-brand-700 hover:underline">Admissions <ArrowRight size={14} className="rtl:rotate-180" /></Link>
        </Card>
      </div>
      <FormModal open={!!updateFor} onClose={() => setUpdateFor(null)} title="Share treatment update" subtitle={updateFor ? `${updateFor.name} · visible to family, agent and coordinator` : ''} icon={Activity} submitLabel="Share update"
        initial={{ type: 'update' }}
        fields={[
          { name: 'title', label: 'Headline', required: true, span: 2, placeholder: 'e.g. Walking with the physiotherapist' },
          { name: 'type', label: 'Type', type: 'select', options: [{ value: 'update', label: 'Progress update' }, { value: 'milestone', label: 'Milestone (surgery, ICU step-down…)' }] },
          { name: 'by', label: 'Reported by', placeholder: 'Doctor or nurse' },
          { name: 'note', label: 'Details', type: 'textarea', required: true },
        ]}
        onSubmit={add} />
    </div>
  )
}
