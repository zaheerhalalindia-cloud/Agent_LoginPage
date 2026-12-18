import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BedDouble, Hotel, PlaneLanding, PlaneTakeoff, Car, Stethoscope, Check, Plus, AlertTriangle, Phone, MessageCircle, MapPin, ListChecks, HeartHandshake } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { STAFF, HOTELS, countryName } from '@/data/reference'
import { diffDays, formatTime, relativeDay, dayOffset } from '@/lib/dates'
import { Avatar, Badge, Button, Card, EmptyState, PageHeader, PillTabs, PriorityBadge, useToast } from '@/components/ui'
import { FormModal } from '../case/kit'
import { StatStrip, useData, patientOptions } from '../clinical/shared'

const LOC = {
  hospital: { label: 'In hospital', icon: BedDouble, tone: 'bg-mint text-brand-700' },
  stay: { label: 'At accommodation', icon: Hotel, tone: 'bg-sky-50 text-sky-700' },
  arriving: { label: 'Arriving', icon: PlaneLanding, tone: 'bg-gold-50 text-gold-700' },
  departing: { label: 'Departing', icon: PlaneTakeoff, tone: 'bg-violet-50 text-violet-700' },
}

/** Patients physically in India right now, where they are and what they need today. */
export function useInCountry() {
  const d = useData()
  return useMemo(() => {
    const rows = []
    d.patients.forEach((p) => {
      const tr = d.travel.find((x) => x.patientId === p.id)
      const adm = d.admissions.find((a) => a.patientId === p.id && a.status === 'Admitted')
      const stay = d.accommodations.find((a) => a.patientId === p.id && !['Cancelled', 'Completed'].includes(a.status) && diffDays(a.checkIn) <= 0 && diffDays(a.checkOut) >= 0)
      const arrivingSoon = tr?.inbound && diffDays(tr.inbound.arrive) >= 0 && diffDays(tr.inbound.arrive) <= 2 && !tr.arrived
      const landed = tr?.inbound && diffDays(tr.inbound.arrive) < 0
      const leavingSoon = tr?.outbound && diffDays(tr.outbound.depart) >= 0 && diffDays(tr.outbound.depart) <= 2 && !tr.departed
      if (!adm && !stay && !arrivingSoon && !(landed && !tr?.departed && ['Arrival', 'Admission', 'Treatment', 'Discharge', 'Return'].includes(p.stage))) return
      const where = adm ? 'hospital' : leavingSoon ? 'departing' : arrivingSoon && !landed ? 'arriving' : 'stay'
      const openTasks = d.tasks.filter((t) => t.patientId === p.id && t.status !== 'Done')
      const complaints = d.complaints.filter((c) => c.patientId === p.id && c.status !== 'Resolved')
      const urgentFollow = d.followUps.filter((f) => f.patientId === p.id && f.stage !== 'Completed' && (f.priority === 'Urgent' || (f.nextDate && diffDays(f.nextDate) < 0)))
      const escalation = complaints.length || urgentFollow.some((f) => f.priority === 'Urgent') ? 'High' : urgentFollow.length || openTasks.some((t) => t.priority === 'High') ? 'Medium' : 'Low'
      const todayItems = [
        ...d.appointments.filter((a) => a.patientId === p.id && diffDays(a.date) === 0).map((a) => ({ time: a.date, text: a.kind, icon: Stethoscope })),
        ...d.transports.filter((x) => x.patientId === p.id && diffDays(x.date) === 0).map((x) => ({ time: x.date, text: x.type, icon: Car })),
      ].sort((a, b) => new Date(a.time) - new Date(b.time))
      rows.push({ p, where, adm, stay, tr, openTasks, complaints, urgentFollow, escalation, todayItems })
    })
    return rows
  }, [d])
}

export default function PatientCare() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const people = useInCountry()
  const [filter, setFilter] = useState('all')
  const [taskOpen, setTaskOpen] = useState(false)
  const [taskTab, setTaskTab] = useState('open')

  const assistance = people.filter((x) => x.escalation !== 'Low')
  const rows = people.filter((x) => filter === 'all' || (filter === 'help' ? x.escalation !== 'Low' : x.where === filter))
  const tasks = d.tasks.filter((x) => (taskTab === 'open' ? x.status !== 'Done' : x.status === 'Done')).sort((a, b) => new Date(a.due) - new Date(b.due))
  const pendingHosp = d.hospitality.filter((h) => ['Pending', 'In Progress'].includes(h.status)).length

  const addTask = (v) => {
    actions.add('tasks', { id: nextId('tasks', 'TSK-'), title: v.title, patientId: v.patientId || null, assigneeId: v.assigneeId, due: v.due, status: 'Pending', priority: v.priority, category: v.category })
    toast('Task added', { description: STAFF.find((s) => s.id === v.assigneeId)?.name })
    return undefined
  }
  const toggleTask = (x) => { actions.update('tasks', x.id, { status: x.status === 'Done' ? 'Pending' : 'Done' }); toast(x.status === 'Done' ? 'Task reopened' : 'Task done') }

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.patientCare')} description="Coordinators' live view of every patient in India — where they are, what's happening today and who needs help." />
      <StatStrip active={filter} onPick={setFilter} items={[
        { key: 'all', label: 'In the country', value: people.length, dot: 'bg-brand-500', hint: 'patients with us now' },
        { key: 'hospital', label: 'In hospital', value: people.filter((x) => x.where === 'hospital').length, dot: 'bg-sky-500', hint: `${people.filter((x) => x.where === 'stay').length} at accommodation` },
        { key: 'arriving', label: 'Arrivals & pickups today', value: `${d.travel.filter((x) => x.inbound && diffDays(x.inbound.arrive) === 0).length} · ${d.transports.filter((x) => x.type === 'Airport pickup' && diffDays(x.date) === 0).length}`, dot: 'bg-gold-500', hint: `${d.appointments.filter((a) => diffDays(a.date) === 0).length} appointments today` },
        { key: 'help', label: 'Need assistance', value: assistance.length, dot: 'bg-rose-500', tone: 'rose', hint: `${pendingHosp} hospitality tasks · ${d.followUps.filter((f) => f.stage !== 'Completed' && diffDays(f.date) === 0).length} follow-ups due` },
      ]} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.7fr_1fr]">
        <div className="space-y-3">
          {rows.length === 0 ? <Card><EmptyState icon={HeartHandshake} title="No patients in this group" /></Card> : rows.map((x) => {
            const L = LOC[x.where]
            const coord = STAFF.find((s) => s.id === x.p.coordinatorId)
            return (
              <Card key={x.p.id} padded={false} className={cn('overflow-hidden', x.escalation === 'High' && 'ring-1 ring-rose-200')}>
                <div className="flex flex-wrap items-start gap-3 p-4">
                  <Avatar name={x.p.name} />
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/cases/${x.p.id}`} className="font-semibold text-ink-900 hover:text-brand-700">{x.p.name}</Link>
                    <p className="text-xs text-ink-500">{x.p.id} · {countryName(x.p.country)} · {x.p.treatment}</p>
                  </div>
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', L.tone)}><L.icon size={13} />{L.label}</span>
                </div>
                <div className="grid grid-cols-1 gap-px border-y border-line bg-line sm:grid-cols-3">
                  <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">Where</p><p className="truncate text-[13px] font-semibold text-ink-900">{x.adm ? `${d.hospitals.find((h) => h.id === x.adm.hospitalId)?.name.split(' ')[0]} · ${x.adm.ward} ${x.adm.room}` : x.stay ? HOTELS.find((h) => h.id === x.stay.hotelId)?.name : x.tr?.inbound ? `${x.tr.inbound.flightNo} · ${formatTime(x.tr.inbound.arrive)}` : '—'}</p></div>
                  <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">Coordinator</p><p className="truncate text-[13px] font-semibold text-ink-900">{coord?.name}</p></div>
                  <div className="bg-white px-4 py-2.5"><p className="text-2xs text-ink-500">Escalation</p><PriorityBadge priority={x.escalation} /></div>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 text-xs">
                  {x.todayItems.length ? x.todayItems.map((it, i) => <span key={i} className="inline-flex items-center gap-1.5 text-ink-700"><it.icon size={13} className="text-brand-600" /><b className="tabular font-semibold">{formatTime(it.time)}</b> {it.text}</span>) : <span className="text-ink-400">Nothing scheduled today</span>}
                  {x.complaints.length > 0 && <Badge tone="danger" size="sm"><AlertTriangle size={10} className="me-1 inline" />{x.complaints.length} open complaint</Badge>}
                  {x.urgentFollow.length > 0 && <Badge tone="warning" size="sm">{x.urgentFollow.length} follow-up overdue / urgent</Badge>}
                  <span className="ms-auto flex gap-1.5">
                    <a href={`tel:${x.p.phone}`}><Button size="xs" variant="secondary" icon={Phone}>Call</Button></a>
                    <Link to={`/admin/cases/${x.p.id}?tab=communication`}><Button size="xs" variant="soft" icon={MessageCircle}>Message</Button></Link>
                  </span>
                </div>
              </Card>
            )
          })}
        </div>

        <Card padded={false} className="h-fit">
          <div className="flex items-center justify-between px-5 pb-3 pt-5">
            <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink-900"><ListChecks size={17} className="text-brand-600" />Patient care checklist</h2>
            <Button size="xs" icon={Plus} onClick={() => setTaskOpen(true)}>Task</Button>
          </div>
          <PillTabs className="px-5 pb-3" value={taskTab} onChange={setTaskTab} tabs={[{ value: 'open', label: 'To do', count: d.tasks.filter((x) => x.status !== 'Done').length }, { value: 'done', label: 'Done', count: d.tasks.filter((x) => x.status === 'Done').length }]} />
          <ul className="divide-y divide-line border-t border-line">
            {tasks.length === 0 && <li className="px-5 py-6 text-center text-[13px] text-ink-500">Nothing here.</li>}
            {tasks.map((x) => (
              <li key={x.id} className="flex items-start gap-3 px-5 py-3">
                <button type="button" onClick={() => toggleTask(x)} className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md border transition', x.status === 'Done' ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 hover:border-brand-500')} aria-label={x.status === 'Done' ? 'Reopen task' : 'Mark done'}>{x.status === 'Done' && <Check size={12} strokeWidth={3} />}</button>
                <div className="min-w-0 flex-1">
                  <p className={cn('text-[13px] font-medium', x.status === 'Done' ? 'text-ink-400 line-through' : 'text-ink-900')}>{x.title}</p>
                  <p className="text-2xs text-ink-500">{x.category} · {STAFF.find((s) => s.id === x.assigneeId)?.name} · <span className={diffDays(x.due) < 0 && x.status !== 'Done' ? 'font-semibold text-rose-700' : ''}>{relativeDay(x.due)}</span></p>
                </div>
                <PriorityBadge priority={x.priority} />
              </li>
            ))}
          </ul>
          <div className="border-t border-line px-5 py-3 text-xs"><MapPin size={12} className="me-1 inline text-ink-400" /><Link to="/admin/hospitality" className="font-semibold text-brand-700 hover:underline">{pendingHosp} hospitality services pending</Link></div>
        </Card>
      </div>

      <FormModal open={taskOpen} onClose={() => setTaskOpen(false)} title="Add care task" icon={ListChecks} submitLabel="Add task"
        initial={{ due: dayOffset(0), priority: 'Medium', category: 'Hospitality', assigneeId: 'ST-06' }}
        fields={[
          { name: 'title', label: 'Task', required: true, span: 2, placeholder: 'e.g. Deliver halal dinner to attendant at Noor Heart' },
          { name: 'patientId', label: 'Patient', type: 'select', placeholder: 'Not linked to a patient', options: patientOptions(d.patients, (p) => people.some((x) => x.p.id === p.id)) },
          { name: 'assigneeId', label: 'Assign to', type: 'select', options: STAFF.map((s) => ({ value: s.id, label: s.name })) },
          { name: 'category', label: 'Category', type: 'select', options: ['Hospitality', 'Transport', 'Accommodation', 'Medical review', 'Visa', 'Discharge', 'Other'] },
          { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High', 'Urgent'] },
          { name: 'due', label: 'Due', type: 'date', required: true },
        ]}
        onSubmit={addTask} />
    </div>
  )
}
