import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { PlaneLanding, Car, Stethoscope, BedDouble, Activity, DoorOpen, PhoneCall, ListChecks, CalendarDays, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState } from '@/store/store'
import { formatTime } from '@/lib/dates'
import { DRIVERS } from '@/data/reference'
import { CONTACT_METHODS } from '@/data'
import { Button, Card, Modal, PillTabs, PriorityBadge, Select, StatusBadge, Textarea, Input, EmptyState, useToast } from '@/components/ui'

export const OPS_CATEGORIES = {
  arrivals: { label: 'Arrivals', icon: PlaneLanding, tone: 'bg-sky-50 text-sky-700' },
  pickups: { label: 'Pickups & transfers', icon: Car, tone: 'bg-amber-50 text-amber-700' },
  appointments: { label: 'Appointments', icon: Stethoscope, tone: 'bg-violet-50 text-violet-700' },
  admissions: { label: 'Admissions', icon: BedDouble, tone: 'bg-mint text-brand-700' },
  treatment: { label: 'Treatment', icon: Activity, tone: 'bg-mint text-brand-700' },
  discharges: { label: 'Discharges', icon: DoorOpen, tone: 'bg-gold-50 text-gold-700' },
  followups: { label: 'Follow-ups', icon: PhoneCall, tone: 'bg-rose-50 text-rose-700' },
  tasks: { label: 'Pending tasks', icon: ListChecks, tone: 'bg-ink-900/[0.05] text-ink-700' },
}

const patientName = (id) => getState().data.patients.find((p) => p.id === id)?.name ?? ''

/** Advances the patient's journey stage only forward (never moves a case backwards). */
const advancePatient = (patientId, stage, status) => {
  const stages = ['Enquiry', 'Medical Review', 'Hospital Matching', 'Consultation', 'Quotation', 'Approval', 'Travel', 'Arrival', 'Admission', 'Treatment', 'Discharge', 'Return', 'Follow-up', 'Completed']
  const p = getState().data.patients.find((x) => x.id === patientId)
  if (!p) return
  if (stages.indexOf(stage) >= stages.indexOf(p.stage)) actions.update('patients', patientId, { stage, status, lastActivity: new Date().toISOString() })
}

export function TodayOperations({ events }) {
  const toast = useToast()
  const [tab, setTab] = useState('all')
  const [driverFor, setDriverFor] = useState(null)
  const [followUpFor, setFollowUpFor] = useState(null)

  const counts = useMemo(() => events.reduce((m, e) => ({ ...m, [e.category]: (m[e.category] ?? 0) + 1 }), {}), [events])
  const shown = tab === 'all' ? events : events.filter((e) => e.category === tab)
  const done = events.filter((e) => e.status === 'Completed' || e.status === 'Done').length

  const tabs = [
    { value: 'all', label: 'All', count: events.length },
    ...Object.entries(OPS_CATEGORIES).filter(([k]) => counts[k]).map(([k, v]) => ({ value: k, label: v.label, count: counts[k] })),
  ]

  /** The single next step for each kind of event. */
  const actionFor = (e) => {
    const { collection, id, kind } = e.ref
    const log = (action, detail) => actions.logActivity(e.patientId, action, detail)
    if (e.status === 'Completed' || e.status === 'Done') return null
    switch (kind) {
      case 'arrival':
        return { label: 'Mark arrived', run: () => { actions.update(collection, id, { arrived: true }); advancePatient(e.patientId, 'Arrival', 'Arrival Confirmed'); log('Patient arrived', e.detail); toast(`${patientName(e.patientId)} marked as arrived`) } }
      case 'departure':
        return { label: 'Mark departed', run: () => { actions.update(collection, id, { departed: true }); advancePatient(e.patientId, 'Return', 'Returned Home'); log('Patient departed', e.detail); toast(`${patientName(e.patientId)} marked as departed`) } }
      case 'transport':
        if (!e.driverId) return { label: 'Assign driver', run: () => setDriverFor(e) }
        if (e.status === 'In Progress') return { label: 'Complete trip', run: () => { actions.update(collection, id, { status: 'Completed' }); log('Trip completed', e.title); toast('Trip completed') } }
        return { label: 'Start trip', run: () => { actions.update(collection, id, { status: 'In Progress' }); log('Trip started', e.title); toast('Trip started', { type: 'info' }) } }
      case 'appointment':
        return { label: 'Mark done', run: () => { actions.update(collection, id, { status: 'Completed' }); log('Appointment completed', e.title); toast('Appointment marked as done') } }
      case 'admission':
        if (e.status === 'Admitted') return null
        return { label: 'Mark admitted', run: () => { actions.update(collection, id, { status: 'Admitted' }); advancePatient(e.patientId, 'Admission', 'Admitted'); log('Patient admitted', e.detail); toast(`${patientName(e.patientId)} admitted`) } }
      case 'discharge':
        return { label: 'Complete discharge', run: () => { actions.update(collection, id, { status: 'Completed' }); advancePatient(e.patientId, 'Discharge', 'Discharged'); log('Patient discharged', e.detail); toast(`${patientName(e.patientId)} discharged`) } }
      case 'followup':
        return { label: 'Log outcome', run: () => setFollowUpFor(e) }
      case 'task':
        return { label: 'Mark done', run: () => { actions.update(collection, id, { status: 'Done' }); toast('Task completed') } }
      default:
        return null
    }
  }

  return (
    <Card className="flex flex-col !p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-forest-900 text-gold-300"><CalendarDays size={18} /></span>
          <div>
            <h3 className="text-[15px] font-semibold text-ink-900">Today's operations</h3>
            <p className="text-[13px] text-ink-500">{events.length} items · {done} done</p>
          </div>
        </div>
        <div className="hidden h-1.5 w-40 overflow-hidden rounded-full bg-ink-900/[0.06] sm:block" title={`${done} of ${events.length} done`}>
          <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${events.length ? (done / events.length) * 100 : 0}%` }} />
        </div>
      </div>
      <PillTabs className="px-5 pb-3" tabs={tabs} value={tab} onChange={setTab} />

      <ol className="scroll-thin max-h-[560px] flex-1 overflow-y-auto border-t border-line">
        {shown.length === 0 && <EmptyState icon={CheckCircle2} title="Nothing scheduled here today" description="Switch to another category or view all items." />}
        {shown.map((e) => {
          const cat = OPS_CATEGORIES[e.category]
          const act = actionFor(e)
          const finished = e.status === 'Completed' || e.status === 'Done' || (e.ref.kind === 'admission' && e.status === 'Admitted')
          return (
            <li key={e.id} className={cn('flex items-start gap-3 border-b border-line/70 px-5 py-3.5 last:border-0', finished && 'bg-canvas/50')}>
              <span className={cn('tabular w-12 shrink-0 pt-1.5 text-[13px] font-semibold', finished ? 'text-ink-300' : 'text-ink-900')}>
                {e.time ? formatTime(e.time) : 'Any'}
              </span>
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', cat.tone, finished && 'opacity-50')}>
                <cat.icon size={16} />
              </span>
              <div className="min-w-0 flex-1">
                <Link to={`/admin/cases/${e.patientId}`} className={cn('block truncate text-sm font-semibold hover:text-brand-700', finished ? 'text-ink-400 line-through decoration-ink-300' : 'text-ink-900')}>
                  {e.title}
                </Link>
                <p className="mt-0.5 truncate text-xs text-ink-500">{e.detail}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <StatusBadge status={e.status === 'Done' ? 'Completed' : e.status} size="sm" />
                  {e.priority && <PriorityBadge priority={e.priority} />}
                  {e.driverId && <span className="text-2xs text-ink-400">Driver: {DRIVERS.find((d) => d.id === e.driverId)?.name}</span>}
                </div>
              </div>
              {act && (
                <Button size="xs" variant={act.label === 'Assign driver' ? 'gold' : 'secondary'} onClick={act.run} className="mt-1 shrink-0">
                  {act.label}
                </Button>
              )}
            </li>
          )
        })}
      </ol>

      <AssignDriverModal event={driverFor} onClose={() => setDriverFor(null)} />
      <FollowUpOutcomeModal event={followUpFor} onClose={() => setFollowUpFor(null)} />
    </Card>
  )
}

function AssignDriverModal({ event, onClose }) {
  const toast = useToast()
  const [driverId, setDriverId] = useState('')
  if (!event) return null
  const driver = DRIVERS.find((d) => d.id === driverId)
  const save = () => {
    actions.update('transports', event.ref.id, { driverId, status: 'Confirmed' })
    actions.logActivity(event.patientId, 'Driver assigned', `${driver.name} · ${driver.vehicle}`)
    toast(`${driver.name} assigned`, { description: event.title })
    setDriverId('')
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Assign driver"
      subtitle={event.title}
      icon={Car}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button disabled={!driverId} onClick={save}>Assign driver</Button></>}
    >
      <div className="space-y-2">
        {DRIVERS.map((d) => (
          <label key={d.id} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition', driverId === d.id ? 'border-brand-500 bg-mint-soft shadow-ring' : 'border-line hover:border-ink-200')}>
            <input type="radio" name="driver" className="accent-brand-600" checked={driverId === d.id} onChange={() => setDriverId(d.id)} />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-ink-900">{d.name}</span>
              <span className="block text-xs text-ink-500">{d.vehicle} · {d.plate} · {d.type}</span>
            </span>
            <span className="text-xs text-ink-400">{d.phone}</span>
          </label>
        ))}
      </div>
    </Modal>
  )
}

function FollowUpOutcomeModal({ event, onClose }) {
  const toast = useToast()
  const [outcome, setOutcome] = useState('Contacted')
  const [notes, setNotes] = useState('')
  const [next, setNext] = useState('')
  if (!event) return null
  const save = () => {
    const done = outcome !== 'No answer'
    actions.update('followUps', event.ref.id, (f) => ({
      outcome, notes: notes || f.notes, nextDate: next || f.nextDate, stage: done ? 'Completed' : 'Contact Pending',
      ...(done ? {} : { date: next ? `${next}T11:00:00` : f.date }),
    }))
    actions.logActivity(event.patientId, 'Follow-up logged', `${outcome}${notes ? ` — ${notes}` : ''}`)
    toast(done ? 'Follow-up completed' : 'Marked as no answer', { description: next ? `Next follow-up ${next}` : undefined, type: done ? 'success' : 'warning' })
    setNotes(''); setNext(''); setOutcome('Contacted')
    onClose()
  }
  return (
    <Modal
      open
      onClose={onClose}
      title="Log follow-up outcome"
      subtitle={`${event.title} · ${event.detail}`}
      icon={PhoneCall}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Save outcome</Button></>}
    >
      <div className="space-y-4">
        <Select label="Outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} options={['Contacted', 'No answer', 'Rescheduled by patient', 'Issue escalated']} />
        <Textarea label="Notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What was discussed, any concerns raised" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Next follow-up" type="date" value={next} onChange={(e) => setNext(e.target.value)} />
          <Select label="Channel" defaultValue={event.title.split(' — ')[0]} options={CONTACT_METHODS} />
        </div>
      </div>
    </Modal>
  )
}
