import { useState } from 'react'
import { BedDouble, Activity, DoorOpen, Plus, Star, Check, Upload, Stethoscope, Pencil, MapPin, Globe2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useMoney } from '@/i18n'
import { DISCHARGE_CHECKLIST } from '@/data'
import { categoryName } from '@/data/reference'
import { formatDate, relativeDay, diffDays, timeAgo } from '@/lib/dates'
import { coverStyle, hospitalInitials } from '@/lib/hospitals'
import { Avatar, Badge, Button, Card, EmptyState, Progress, StatusBadge, Timeline, useToast } from '@/components/ui'
import { HospitalForm } from '@/components/network/HospitalForm'
import { FormModal } from '../admin/case/kit'
import { HHeader, CaseLine } from './HospitalMain'
import { useHospitalScope } from './scope'

const notifyAdmin = (title, body, link) => actions.notify({ type: 'info', title, body, link })
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/* ============================== Admissions ============================== */
export function HospitalAdmissions() {
  const s = useHospitalScope()
  const toast = useToast()
  const [confirming, setConfirming] = useState(null)
  const list = [...s.admissions].sort((a, b) => new Date(a.admitDate) - new Date(b.admitDate))
  const confirm = (v) => {
    actions.update('admissions', confirming.id, { status: 'Confirmed', ward: v.ward, room: v.room, procedureDate: v.procedureDate || confirming.procedureDate, expectedDischarge: v.expectedDischarge || confirming.expectedDischarge })
    actions.update('patients', confirming.patientId, (p) => (['Approval', 'Travel', 'Arrival'].includes(p.stage) ? { status: 'Admission Confirmed' } : {}))
    actions.logActivity(confirming.patientId, 'Admission confirmed by hospital', `${v.ward}, ${v.room}`, s.hospital.name)
    notifyAdmin('Admission confirmed', `${s.hospital.name} · ${s.P(confirming.patientId)?.name} · ${v.ward} ${v.room}`, '/admin/admissions')
    toast('Admission confirmed', { description: `${v.ward}, room ${v.room}` })
    return undefined
  }
  const admit = (a) => {
    actions.update('admissions', a.id, { status: 'Admitted' })
    actions.update('patients', a.patientId, (p) => (['Approval', 'Travel', 'Arrival', 'Admission'].includes(p.stage) ? { stage: 'Admission', status: 'Admitted', lastActivity: new Date().toISOString() } : {}))
    actions.logActivity(a.patientId, 'Patient admitted', `${a.ward}, ${a.room}`, s.hospital.name)
    toast(`${s.P(a.patientId)?.name} admitted`)
  }
  return (
    <div className="animate-fade-in">
      <HHeader title="Admissions" description="Confirm admission requests and record when the patient is admitted." />
      {list.length === 0 ? <Card><EmptyState icon={BedDouble} title="No admission requests" /></Card> : (
        <Card padded={false}><ul className="divide-y divide-line">{list.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
            <div className="w-24"><p className={cn('text-xs font-semibold', diffDays(a.admitDate) === 0 ? 'text-gold-700' : 'text-brand-700')}>{relativeDay(a.admitDate)}</p><p className="text-2xs text-ink-500">{formatDate(a.admitDate)}</p></div>
            <div className="w-56 min-w-0"><CaseLine p={s.P(a.patientId)} sub={s.P(a.patientId)?.treatment} /></div>
            <p className="min-w-0 flex-1 truncate text-[13px] text-ink-700">{a.ward} · room {a.room}{a.procedureDate ? ` · procedure ${formatDate(a.procedureDate)}` : ''}</p>
            <StatusBadge size="sm" status={a.status} />
            {a.status === 'Requested' && <Button size="sm" onClick={() => setConfirming(a)}>Confirm</Button>}
            {a.status === 'Confirmed' && <Button size="sm" variant="secondary" onClick={() => admit(a)}>Mark admitted</Button>}
          </li>
        ))}</ul></Card>
      )}
      <FormModal open={!!confirming} onClose={() => setConfirming(null)} title="Confirm admission" subtitle={confirming ? `${s.P(confirming.patientId)?.name} · ${formatDate(confirming.admitDate)}` : ''} icon={BedDouble} submitLabel="Confirm admission"
        initial={confirming ? { ward: confirming.ward === 'To be allotted' ? '' : confirming.ward, room: confirming.room === 'Pending' ? '' : confirming.room, procedureDate: confirming.procedureDate ?? '', expectedDischarge: confirming.expectedDischarge ?? '' } : {}}
        fields={[{ name: 'ward', label: 'Ward', required: true }, { name: 'room', label: 'Room', required: true }, { name: 'procedureDate', label: 'Procedure date', type: 'date' }, { name: 'expectedDischarge', label: 'Expected discharge', type: 'date' }]}
        onSubmit={confirm} />
    </div>
  )
}

/* ============================== Treatment progress ============================== */
export function HospitalTreatment() {
  const s = useHospitalScope()
  const toast = useToast()
  const [updateFor, setUpdateFor] = useState(null)
  const admitted = s.admissions.filter((a) => a.status === 'Admitted')
  const outpatients = s.cases.filter((p) => s.isMatched(p) && p.stage === 'Treatment' && !admitted.some((a) => a.patientId === p.id))
  const people = [...admitted.map((a) => ({ p: s.P(a.patientId), adm: a })), ...outpatients.map((p) => ({ p, adm: null }))]
  const add = (v) => {
    const p = updateFor
    actions.add('treatmentUpdates', { id: `TU-${Date.now()}`, patientId: p.id, date: new Date().toISOString(), title: v.title, note: v.note, by: v.by, type: v.type })
    if (v.type === 'milestone' && p.stage === 'Admission') actions.update('patients', p.id, { stage: 'Treatment', status: 'In Treatment' })
    actions.logActivity(p.id, 'Treatment update from hospital', v.title, s.hospital.name)
    toast('Update shared with the patient’s coordinator and family')
    return undefined
  }
  return (
    <div className="animate-fade-in">
      <HHeader title="Treatment progress" description="Share a short daily update for each international patient — families abroad rely on it." />
      {people.length === 0 ? <Card><EmptyState icon={Activity} title="No patients in treatment" /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {people.map(({ p, adm }) => {
            const ups = s.updates.filter((u) => u.patientId === p.id).sort((a, b) => new Date(b.date) - new Date(a.date))
            const today = ups[0] && diffDays(ups[0].date) === 0
            return (
              <Card key={p.id}>
                <div className="flex items-start justify-between gap-3"><CaseLine p={p} sub={adm ? `${adm.ward} · ${adm.room} · day ${-diffDays(adm.admitDate) + 1}` : 'Outpatient'} /><Button size="xs" icon={Plus} onClick={() => setUpdateFor(p)}>Update</Button></div>
                {!today && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">No update shared today</p>}
                <div className="mt-4">{ups.length ? <Timeline items={ups.slice(0, 3).map((u) => ({ id: u.id, title: u.title, description: u.note, time: u.date, by: u.by, icon: u.type === 'milestone' ? Star : Activity, tone: u.type === 'milestone' ? 'gold' : 'brand' }))} /> : <p className="text-[13px] text-ink-500">No updates yet.</p>}</div>
              </Card>
            )
          })}
        </div>
      )}
      <FormModal open={!!updateFor} onClose={() => setUpdateFor(null)} title="Share treatment update" subtitle={updateFor?.name} icon={Activity} submitLabel="Share update"
        initial={{ type: 'update', by: s.doctors[0]?.name ?? '' }}
        fields={[
          { name: 'title', label: 'Headline', required: true, span: 2, placeholder: 'e.g. Walking with support, pain controlled' },
          { name: 'type', label: 'Type', type: 'select', options: [{ value: 'update', label: 'Progress update' }, { value: 'milestone', label: 'Milestone (surgery, ICU step-down…)' }] },
          { name: 'by', label: 'Reported by', required: true },
          { name: 'note', label: 'Details', type: 'textarea', required: true },
        ]}
        onSubmit={add} />
    </div>
  )
}

/* ============================== Discharge ============================== */
export function HospitalDischarge() {
  const s = useHospitalScope()
  const toast = useToast()
  const [summaryFor, setSummaryFor] = useState(null)
  const hospitalItems = ['summary', 'prescriptions', 'reports', 'instructions', 'followupPlan', 'fitness']
  const items = DISCHARGE_CHECKLIST.filter(([k]) => hospitalItems.includes(k))
  const toggle = (x, k) => actions.update('discharges', x.id, (r) => ({ checklist: { ...r.checklist, [k]: !r.checklist[k] }, ...(k === 'fitness' ? { fitToTravel: !r.checklist[k] ? 'Confirmed' : 'Pending' } : {}) }))
  const upload = (v) => {
    const x = summaryFor
    actions.update('discharges', x.id, (r) => ({ summaryUploaded: true, followUpAdvice: v.advice, checklist: { ...r.checklist, summary: true, followupPlan: !!v.advice || r.checklist.followupPlan } }))
    actions.update('patients', x.patientId, (p) => ({ documents: [{ id: `dis-${Date.now()}`, name: 'discharge_summary.pdf', title: 'Discharge summary', type: 'Medical report', size: 380000, uploadedAt: new Date().toISOString(), by: 'Hospital' }, ...(p.documents ?? [])] }))
    actions.logActivity(x.patientId, 'Discharge summary uploaded', v.advice ? `Follow-up: ${v.advice}` : '', s.hospital.name)
    notifyAdmin('Discharge summary received', `${s.hospital.name} · ${s.P(x.patientId)?.name}`, '/admin/discharge')
    toast('Discharge summary shared')
    return undefined
  }
  return (
    <div className="animate-fade-in">
      <HHeader title="Discharge" description="Discharge papers, fitness to travel and follow-up advice for patients going home." />
      {s.discharges.length === 0 ? <Card><EmptyState icon={DoorOpen} title="No discharges planned" /></Card> : (
        <div className="space-y-4">{s.discharges.map((x) => {
          const done = items.filter(([k]) => x.checklist[k]).length
          return (
            <Card key={x.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CaseLine p={s.P(x.patientId)} sub={`Discharge ${relativeDay(x.date).toLowerCase()} · ${formatDate(x.date)}`} />
                <div className="flex items-center gap-2"><Badge tone={x.fitToTravel === 'Confirmed' ? 'success' : 'warning'} dot>Fit to travel: {x.fitToTravel}</Badge><StatusBadge size="sm" status={x.status} /></div>
              </div>
              <Progress className="mt-4" size="sm" value={(done / items.length) * 100} label={`${done} of ${items.length} hospital items`} />
              <ul className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3">{items.map(([k, label]) => (
                <li key={k}><button type="button" onClick={() => toggle(x, k)} className={cn('flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start text-[13px]', x.checklist[k] ? 'border-brand-200 bg-mint-soft' : 'border-line hover:border-ink-200')}>
                  <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', x.checklist[k] ? 'bg-brand-600 text-white' : 'border-2 border-ink-200')}>{x.checklist[k] && <Check size={12} strokeWidth={3} />}</span>{label}
                </button></li>
              ))}</ul>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Button size="sm" variant={x.summaryUploaded ? 'secondary' : 'primary'} icon={Upload} onClick={() => setSummaryFor(x)}>{x.summaryUploaded ? 'Update summary' : 'Upload discharge summary'}</Button>
                {x.followUpAdvice && <p className="text-xs text-ink-500">Follow-up advice: {x.followUpAdvice}</p>}
              </div>
            </Card>
          )
        })}</div>
      )}
      <FormModal open={!!summaryFor} onClose={() => setSummaryFor(null)} title="Discharge summary" subtitle={summaryFor ? s.P(summaryFor.patientId)?.name : ''} icon={Upload} submitLabel="Share summary"
        initial={{ advice: summaryFor?.followUpAdvice ?? '' }}
        fields={[
          { name: 'advice', label: 'Follow-up recommendations', type: 'textarea', required: true, placeholder: 'e.g. Remote review at 2 weeks and 6 weeks; physiotherapy daily; suture removal on day 12.' },
        ]}
        onSubmit={upload} />
      <p className="mt-4 text-xs text-ink-400">The discharge summary file is generated from your hospital system in the live version. Here a demo file is attached.</p>
    </div>
  )
}

/* ============================== Doctors ============================== */
export function HospitalDoctors() {
  const s = useHospitalScope()
  const money = useMoney()
  const toast = useToast()
  const toggleDay = (doc, day) => {
    const available = doc.available.includes(day) ? doc.available.filter((d) => d !== day) : DAYS.filter((d) => d === day || doc.available.includes(d))
    if (!available.length) { toast('Keep at least one consultation day', { type: 'error' }); return }
    actions.update('doctors', doc.id, { available })
    toast(`${doc.name} — availability updated`)
  }
  return (
    <div className="animate-fade-in">
      <HHeader title="Our doctors" description="Keep consultation days up to date — patients see them when booking." />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {s.doctors.map((d) => (
          <Card key={d.id}>
            <div className="flex items-center gap-3"><Avatar name={d.name} size="lg" /><div className="min-w-0"><p className="font-semibold text-ink-900">{d.name}</p><p className="text-xs text-ink-500">{d.title}</p><p className="text-xs text-ink-500">{d.department} · {d.experience} yrs · {money(d.consultFee)}</p></div></div>
            <p className="mb-2 mt-4 text-xs text-ink-500">Consultation days</p>
            <div className="grid grid-cols-7 gap-1">{DAYS.map((day) => (
              <button key={day} type="button" onClick={() => toggleDay(d, day)} aria-pressed={d.available.includes(day)} className={cn('rounded-lg py-2 text-xs font-semibold transition', d.available.includes(day) ? 'bg-brand-600 text-white' : 'bg-canvas text-ink-400 hover:bg-mint')}>{day}</button>
            ))}</div>
            <p className="mt-3 text-xs text-ink-500">{d.languages.join(', ')}</p>
          </Card>
        ))}
        {s.doctors.length === 0 && <Card><EmptyState icon={Stethoscope} title="No doctors listed" description="Ask Halal Medical Tourism to add your doctors." /></Card>}
      </div>
    </div>
  )
}

/* ============================== Hospital profile ============================== */
export function HospitalProfilePage() {
  const s = useHospitalScope()
  const money = useMoney()
  const [edit, setEdit] = useState(false)
  const h = s.hospital
  return (
    <div className="animate-fade-in space-y-5">
      <Card padded={false} className="overflow-hidden">
        <div className="relative h-32" style={coverStyle(h.hue)}><div className="girih absolute inset-0 opacity-[0.12]" aria-hidden /><div className="absolute end-4 top-4"><Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEdit(true)}>Edit profile</Button></div></div>
        <div className="relative px-5 pb-5">
          <span className="absolute -top-9 start-5 grid h-[72px] w-[72px] place-items-center rounded-2xl border-4 border-white bg-white text-xl font-bold shadow-card" style={{ color: `hsl(${h.hue} 45% 26%)` }}>{hospitalInitials(h.name)}</span>
          <div className="pt-11">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-bold text-ink-900">{h.name}</h1><StatusBadge size="sm" status={h.status} />{h.accreditation.map((a) => <Badge key={a} tone="gold" size="sm">{a}</Badge>)}</div>
            <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-500"><MapPin size={13} />{h.address}</p>
            <p className="mt-1 text-[13px] text-ink-700">{h.specialties.map(categoryName).join(' · ')} · {h.beds} beds · ★ {h.rating} ({h.reviews})</p>
          </div>
        </div>
      </Card>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card><h2 className="mb-3 text-[15px] font-semibold text-ink-900">Departments</h2><div className="flex flex-wrap gap-1.5">{h.departments.map((x) => <Badge key={x}>{x}</Badge>)}</div></Card>
        <Card><h2 className="mb-3 text-[15px] font-semibold text-ink-900">International services</h2><ul className="space-y-1.5">{h.intlServices.map((x) => <li key={x} className="flex items-center gap-2 text-[13px] text-ink-700"><Globe2 size={14} className="text-brand-600" />{x}</li>)}</ul></Card>
        <Card className="lg:col-span-2"><h2 className="mb-3 text-[15px] font-semibold text-ink-900">Published price ranges</h2>
          <ul className="divide-y divide-line">{Object.entries(h.costRanges).map(([n, [lo, hi]]) => <li key={n} className="flex items-center justify-between gap-3 py-2.5 text-[13px]"><span className="font-medium text-ink-900">{n}</span><span className="tabular font-semibold text-ink-900">{money(lo)} – {money(hi)}</span></li>)}</ul>
        </Card>
      </div>
      <p className="text-xs text-ink-400">Last updated {timeAgo(new Date(Date.now() - 86400000 * 12).toISOString())}. Changes are reviewed by Halal Medical Tourism before patients see them.</p>
      <HospitalForm open={edit} hospital={h} onClose={() => setEdit(false)} />
    </div>
  )
}
