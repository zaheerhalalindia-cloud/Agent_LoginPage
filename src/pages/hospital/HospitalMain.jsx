import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Inbox, Video, FileSpreadsheet, BedDouble, Lock, Eye, FileText, Check, X, HelpCircle, CalendarCheck, ArrowRight, ShieldCheck, Stethoscope, Plus,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useMoney } from '@/i18n'
import { QUOTE_LINES, quoteTotal } from '@/data'
import { categoryName, countryName } from '@/data/reference'
import { nextConsultDates } from '@/lib/hospitals'
import { formatDate, formatTime, relativeDay, diffDays, timeAgo, dayOffset } from '@/lib/dates'
import { Avatar, Badge, Button, Card, EmptyState, Modal, PillTabs, StatusBadge, Textarea, formatBytes, useToast } from '@/components/ui'
import { FormModal, StatusMenu } from '../admin/case/kit'
import { StatStrip } from '../admin/clinical/shared'
import { useHospitalScope, logDocumentAccess } from './scope'

export const HHeader = ({ title, description, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-[22px] font-bold text-ink-900 sm:text-2xl">{title}</h1>{description && <p className="mt-1 text-sm text-ink-500">{description}</p>}</div>
    {action}
  </div>
)

/** Case identity shown to hospitals — no phone, email or address. */
export const CaseLine = ({ p, sub }) => (
  <div className="flex min-w-0 items-center gap-3">
    <Avatar name={p?.name} size="sm" />
    <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{p?.name}</p><p className="truncate text-xs text-ink-500">{sub ?? `${p?.id} · ${p?.gender}, ${p?.age} · ${countryName(p?.country)}`}</p></div>
  </div>
)

const notifyAdmin = (title, body, link) => actions.notify({ type: 'info', title, body, link })

/* ============================== Dashboard ============================== */
export function HospitalDashboard() {
  const s = useHospitalScope()
  const money = useMoney()
  if (!s.hospital) return <Card><EmptyState title="Hospital account not found" description="Sign in again from the login screen." /></Card>
  const h = s.hospital
  const consultReq = s.appointments.filter((a) => a.status === 'Requested')
  const quoteReq = s.quotations.filter((q) => q.status === 'Requested')
  const admReq = s.admissions.filter((a) => a.status === 'Requested')
  const inHospital = s.admissions.filter((a) => a.status === 'Admitted')
  const today = s.appointments.filter((a) => diffDays(a.date) === 0)
  const queue = [
    ...s.enquiries.map((p) => ({ id: `e-${p.id}`, icon: Inbox, title: `Review case — ${p.name}`, meta: `${categoryName(p.category)} · ${p.condition}`, to: '/hospital/enquiries' })),
    ...consultReq.map((a) => ({ id: a.id, icon: Video, title: `Schedule ${a.kind.toLowerCase()} — ${s.P(a.patientId)?.name}`, meta: `Requested ${relativeDay(a.date).toLowerCase()} · ${a.mode}`, to: '/hospital/consultations' })),
    ...quoteReq.map((q) => ({ id: q.id, icon: FileSpreadsheet, title: `Send quotation — ${s.P(q.patientId)?.name}`, meta: `${q.treatment} · requested ${formatDate(q.createdAt)}`, to: '/hospital/quotations' })),
    ...admReq.map((a) => ({ id: a.id, icon: BedDouble, title: `Confirm admission — ${s.P(a.patientId)?.name}`, meta: `Planned ${formatDate(a.admitDate)}`, to: '/hospital/admissions' })),
  ]
  return (
    <div className="animate-fade-in space-y-6">
      <HHeader title={`Assalamu alaikum, ${(h.contact?.name ?? '').replace(/^(Mr|Ms|Mrs|Dr)\.\s*/, '').split(' ')[0]}`} description={`${h.name} · international patient desk`} />
      <StatStrip className="!mb-0" items={[
        { label: 'Cases to review', value: s.enquiries.length, dot: 'bg-gold-500', tone: 'gold', hint: 'shared by Halal Medical Tourism' },
        { label: 'Requests waiting', value: consultReq.length + quoteReq.length + admReq.length, dot: 'bg-amber-500', hint: 'consultations, quotes, admissions' },
        { label: 'In hospital', value: inHospital.length, dot: 'bg-brand-500', hint: 'international patients' },
        { label: 'Quoted value', value: money(s.quotations.filter((q) => q.status === 'Approved').reduce((a, q) => a + quoteTotal(q.breakdown), 0), { compact: true }), dot: 'bg-sky-500', hint: 'approved by patients' },
      ]} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card padded={false}>
          <div className="px-5 pb-2 pt-5"><h2 className="text-[15px] font-semibold text-ink-900">Needs a response</h2><p className="text-[13px] text-ink-500">Faster replies mean patients choose you sooner. Your average: ~{h.responseHours} h.</p></div>
          {queue.length === 0 ? <EmptyState icon={Check} title="All caught up" description="New requests appear here." /> : (
            <ul className="divide-y divide-line">{queue.map((x) => (
              <li key={x.id}><Link to={x.to} className="flex items-center gap-3 px-5 py-3.5 hover:bg-mint-soft">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700"><x.icon size={16} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold text-ink-900">{x.title}</span><span className="block truncate text-xs text-ink-500">{x.meta}</span></span>
                <ArrowRight size={16} className="text-ink-300 rtl:rotate-180" />
              </Link></li>
            ))}</ul>
          )}
        </Card>
        <div className="space-y-5">
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Today at the hospital</h2>
            {today.length === 0 ? <p className="text-[13px] text-ink-500">No international patient appointments today.</p> : (
              <ul className="space-y-3">{today.map((a) => (
                <li key={a.id} className="flex items-center gap-3"><span className="tabular w-12 text-sm font-bold text-ink-900">{formatTime(a.date)}</span><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{a.kind} — {s.P(a.patientId)?.name}</span><span className="text-xs text-ink-500">{s.D(a.doctorId)?.name}</span></span><StatusBadge size="sm" status={a.status} /></li>
              ))}</ul>
            )}
          </Card>
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink-900">International patients</h2>
            <ul className="space-y-2.5">{s.cases.filter(s.isMatched).map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3"><CaseLine p={p} sub={p.treatment} /><StatusBadge size="sm" status={p.status} /></li>
            ))}</ul>
          </Card>
        </div>
      </div>
    </div>
  )
}

/* ============================== Patient enquiries ============================== */
export function HospitalEnquiries() {
  const s = useHospitalScope()
  const toast = useToast()
  const [tab, setTab] = useState('new')
  const [reviewing, setReviewing] = useState(null)
  const [form, setForm] = useState({ opinion: '', treatment: '', duration: '' })
  const hid = s.hospital.id
  const reviewed = s.cases.filter((p) => p.hospitalReview?.[hid]?.decision)
  const list = tab === 'new' ? s.enquiries : reviewed

  const decide = (decision) => {
    const p = reviewing
    if (decision === 'Accepted' && form.opinion.trim().length < 10) { toast('Add a short medical opinion for the patient', { type: 'error' }); return }
    actions.update('patients', p.id, (x) => ({ hospitalReview: { ...(x.hospitalReview ?? {}), [hid]: { decision, ...form, at: new Date().toISOString(), by: s.hospital.contact?.name } } }))
    actions.logActivity(p.id, `Hospital review: ${decision}`, `${s.hospital.name}${form.opinion ? ` — ${form.opinion.slice(0, 80)}` : ''}`, s.hospital.name)
    notifyAdmin(decision === 'Accepted' ? 'Hospital can treat the patient' : decision === 'Declined' ? 'Hospital declined a case' : 'Hospital needs more information', `${s.hospital.name} · ${p.name}`, `/admin/cases/${p.id}?tab=recommendations`)
    toast(decision === 'Accepted' ? 'Opinion sent to Halal Medical Tourism' : decision === 'Declined' ? 'Case declined' : 'Request for more information sent', { type: decision === 'Declined' ? 'warning' : 'success' })
    setReviewing(null)
  }
  const open = (p) => { setReviewing(p); setForm({ opinion: '', treatment: p.treatment, duration: '' }) }

  return (
    <div className="animate-fade-in">
      <HHeader title="Patient enquiries" description="Cases shared with your hospital for a medical opinion. Contact details stay with Halal Medical Tourism." />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'new', label: 'To review', count: s.enquiries.length }, { value: 'done', label: 'Reviewed', count: reviewed.length }]} />
      {list.length === 0 ? <Card><EmptyState icon={Inbox} title={tab === 'new' ? 'No cases waiting' : 'Nothing reviewed yet'} description="New cases appear here when our team shares them." /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {list.map((p) => {
            const rv = p.hospitalReview?.[hid]
            return (
              <Card key={p.id}>
                <div className="flex items-start justify-between gap-3"><CaseLine p={p} />{rv ? <StatusBadge size="sm" status={rv.decision === 'More info' ? 'Pending' : rv.decision} /> : <PriorityBadgeLite priority={p.priority} />}</div>
                <dl className="mt-4 space-y-2 text-[13px]">
                  <div><dt className="text-2xs text-ink-500">Condition</dt><dd className="font-medium text-ink-900">{p.condition}</dd></div>
                  <div><dt className="text-2xs text-ink-500">Diagnosis (referring doctor)</dt><dd className="text-ink-700">{p.diagnosis || 'Not provided'}</dd></div>
                  <div><dt className="text-2xs text-ink-500">Requested</dt><dd className="text-ink-700">{categoryName(p.category)} — {p.treatment}</dd></div>
                </dl>
                <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs text-ink-500">{p.consent ? <><ShieldCheck size={13} className="text-brand-600" />{p.documents?.length ?? 0} reports shared</> : <><Lock size={13} />Reports awaiting consent</>}</span>
                  {!rv ? <Button size="sm" onClick={() => open(p)}>Review case</Button> : <span className="text-xs text-ink-500">{timeAgo(rv.at)}</span>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <Modal open={!!reviewing} onClose={() => setReviewing(null)} size="lg" title={reviewing ? `Review — ${reviewing.name}` : ''} subtitle={reviewing ? `${reviewing.gender}, ${reviewing.age} · ${countryName(reviewing.country)}` : ''} icon={Stethoscope}
        footer={<div className="flex w-full flex-wrap gap-2"><Button variant="ghost" icon={X} onClick={() => decide('Declined')}>Cannot treat</Button><Button variant="secondary" icon={HelpCircle} onClick={() => decide('More info')}>Need more information</Button><span className="flex-1" /><Button icon={Check} onClick={() => decide('Accepted')}>We can treat — send opinion</Button></div>}>
        {reviewing && (
          <div className="space-y-4">
            <div className="rounded-xl bg-canvas/70 p-4 text-[13px]">
              <p className="font-semibold text-ink-900">{reviewing.condition}</p>
              <p className="mt-1 text-ink-700">{reviewing.diagnosis}</p>
              <p className="mt-2 text-ink-500">History: {reviewing.history || '—'} · Medicines: {reviewing.medications?.join(', ') || '—'} · Allergies: {reviewing.allergies}</p>
            </div>
            {reviewing.consent && reviewing.documents?.length > 0 && (
              <div className="flex flex-wrap gap-2">{reviewing.documents.map((d) => <Badge key={d.id}><FileText size={11} className="me-1 inline" />{d.title ?? d.name}</Badge>)}</div>
            )}
            <Textarea label="Medical opinion for the patient" rows={4} value={form.opinion} onChange={(e) => setForm({ ...form, opinion: e.target.value })} placeholder="e.g. Suitable for minimally invasive TLIF. Requires MRI review on arrival." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Textarea label="Suggested treatment" rows={2} value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} />
              <Textarea label="Estimated stay" rows={2} value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} placeholder="e.g. 14–18 days" />
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
const PriorityBadgeLite = ({ priority }) => <Badge tone={priority === 'Urgent' ? 'danger' : priority === 'High' ? 'warning' : 'neutral'} size="sm">{priority}</Badge>

/* ============================== Medical documents ============================== */
export function HospitalDocuments() {
  const s = useHospitalScope()
  const [viewing, setViewing] = useState(null)
  const view = (p, d) => { logDocumentAccess(p.id, d.name); setViewing({ p, d }) }
  return (
    <div className="animate-fade-in">
      <HHeader title="Medical documents" description="Reports shared with patient consent. Every document you open is recorded in the patient's audit trail." />
      <div className="space-y-4">
        {s.cases.map((p) => (
          <Card key={p.id} padded={false} className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4"><CaseLine p={p} sub={`${p.id} · ${p.treatment}`} />{p.consent ? <Badge tone="success"><ShieldCheck size={11} className="me-1 inline" />Consent given</Badge> : <Badge tone="warning"><Lock size={11} className="me-1 inline" />No consent</Badge>}</div>
            {p.consent && p.documents?.length ? (
              <ul className="divide-y divide-line border-t border-line">{p.documents.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                  <FileText size={16} className="text-brand-600" /><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{d.title ?? d.name}</span><span className="text-xs text-ink-500">{d.type} · {formatBytes(d.size)}</span></span>
                  <Button size="xs" variant="secondary" icon={Eye} onClick={() => view(p, d)}>View</Button>
                </li>
              ))}</ul>
            ) : <p className="flex items-center gap-2 border-t border-line px-5 py-3.5 text-[13px] text-ink-500"><Lock size={14} />{p.consent ? 'No reports uploaded yet.' : 'The patient has not consented to sharing reports with hospitals yet.'}</p>}
          </Card>
        ))}
      </div>
      <Modal open={!!viewing} onClose={() => setViewing(null)} size="lg" title={viewing?.d.title ?? viewing?.d.name} subtitle={viewing ? `${viewing.p.name} · access logged ${formatDate(new Date().toISOString())}` : ''} icon={FileText}>
        <div className="mx-auto aspect-[1/1.25] max-w-md rounded-xl border border-line bg-white p-8 shadow-card">
          <div className="h-3 w-28 rounded bg-brand-600/30" />
          <p className="mt-4 text-sm font-semibold text-ink-900">{viewing?.d.title ?? viewing?.d.type}</p>
          <div className="mt-5 space-y-2">{[90, 76, 84, 60, 88, 70].map((w, i) => <div key={i} className="h-2 rounded bg-ink-900/[0.07]" style={{ width: `${w}%` }} />)}</div>
          <div className="mt-6 h-32 rounded-lg bg-canvas" />
          <p className="mt-5 flex items-center gap-1.5 text-2xs text-ink-400"><Lock size={11} />Confidential — shared for treatment planning only</p>
        </div>
      </Modal>
    </div>
  )
}

/* ============================== Consultation requests ============================== */
export function HospitalConsultations() {
  const s = useHospitalScope()
  const toast = useToast()
  const [scheduling, setScheduling] = useState(null)
  const req = s.appointments.filter((a) => a.status === 'Requested')
  const upcoming = s.appointments.filter((a) => a.status === 'Scheduled' && diffDays(a.date) >= 0)
  const save = (v) => {
    actions.update('appointments', scheduling.id, { doctorId: v.doctorId, date: `${v.date}T${v.time}:00`, mode: v.mode, status: 'Scheduled', notes: v.notes || scheduling.notes })
    actions.logActivity(scheduling.patientId, 'Consultation confirmed by hospital', `${s.D(v.doctorId)?.name} · ${v.date} ${v.time}`, s.hospital.name)
    notifyAdmin('Consultation confirmed', `${s.hospital.name} · ${s.P(scheduling.patientId)?.name} · ${v.date} ${v.time}`, '/admin/consultations')
    toast('Consultation confirmed', { description: `${formatDate(v.date)} · ${v.time}` })
    return undefined
  }
  const Row = ({ a, action }) => (
    <li className="flex flex-wrap items-center gap-4 px-5 py-3.5">
      <div className="w-24"><p className="text-xs font-semibold text-brand-700">{relativeDay(a.date)}</p><p className="tabular text-sm font-bold text-ink-900">{formatTime(a.date)}</p></div>
      <div className="w-52 min-w-0"><CaseLine p={s.P(a.patientId)} /></div>
      <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-ink-900">{a.kind} · {a.mode}</p><p className="truncate text-xs text-ink-500">{s.D(a.doctorId)?.name ?? 'Doctor not assigned'}{a.notes ? ` · ${a.notes}` : ''}</p></div>
      {action}
    </li>
  )
  return (
    <div className="animate-fade-in space-y-6">
      <HHeader title="Consultation requests" description="Confirm a doctor and time slot for each request." />
      <section>
        <h2 className="mb-2 text-[13px] font-semibold text-ink-500">Waiting for a slot · {req.length}</h2>
        {req.length === 0 ? <Card><EmptyState icon={Video} title="No requests" description="New consultation requests appear here." /></Card> : <Card padded={false}><ul className="divide-y divide-line">{req.map((a) => <Row key={a.id} a={a} action={<Button size="sm" icon={CalendarCheck} onClick={() => setScheduling(a)}>Confirm slot</Button>} />)}</ul></Card>}
      </section>
      <section>
        <h2 className="mb-2 text-[13px] font-semibold text-ink-500">Scheduled · {upcoming.length}</h2>
        {upcoming.length > 0 && <Card padded={false}><ul className="divide-y divide-line">{upcoming.map((a) => <Row key={a.id} a={a} action={<StatusBadge size="sm" status={a.status} />} />)}</ul></Card>}
      </section>
      <FormModal open={!!scheduling} onClose={() => setScheduling(null)} title="Confirm consultation slot" subtitle={scheduling ? `${s.P(scheduling.patientId)?.name} · ${scheduling.kind}` : ''} icon={CalendarCheck} submitLabel="Confirm slot"
        initial={scheduling ? { doctorId: scheduling.doctorId ?? s.doctors[0]?.id, date: nextConsultDates(s.D(scheduling.doctorId) ?? s.doctors[0], 1)[0] ?? dayOffset(2), time: '11:00', mode: scheduling.mode } : {}}
        fields={[
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, span: 2, options: s.doctors.map((x) => ({ value: x.id, label: `${x.name} — ${x.available.join(', ')}` })) },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'time', label: 'Time (IST)', type: 'time', required: true },
          { name: 'mode', label: 'Mode', type: 'select', options: ['Video', 'In-person'] }, { name: 'notes', label: 'Notes for the patient', type: 'textarea' },
        ]}
        onSubmit={save} />
    </div>
  )
}

/* ============================== Quotations ============================== */
export function HospitalQuotations() {
  const s = useHospitalScope()
  const money = useMoney()
  const toast = useToast()
  const [editing, setEditing] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const lines = QUOTE_LINES.filter(([k]) => !['accommodation', 'transport', 'visa', 'service'].includes(k)) // hospital-side costs only
  const submit = (v) => {
    const breakdown = { ...(editing.breakdown ?? {}), ...Object.fromEntries(lines.map(([k]) => [k, Number(v[k]) || 0])) }
    if (lines.every(([k]) => !breakdown[k])) return 'Enter at least one cost'
    actions.update('quotations', editing.id, { breakdown, duration: v.duration, status: ['Requested', 'Draft'].includes(editing.status) ? 'Received' : editing.status, validUntil: dayOffset(30) })
    actions.logActivity(editing.patientId, 'Quotation submitted by hospital', `${editing.id} · ${money(quoteTotal(breakdown))}`, s.hospital.name)
    notifyAdmin('Hospital quotation received', `${s.hospital.name} · ${s.P(editing.patientId)?.name} · ${money(quoteTotal(breakdown))}`, '/admin/quotations')
    toast('Quotation sent to Halal Medical Tourism', { description: money(quoteTotal(breakdown)) })
    return undefined
  }
  const create = (v) => {
    const id = nextId('quotations', 'QT-')
    const breakdown = Object.fromEntries(lines.map(([k]) => [k, Number(v[k]) || 0]))
    actions.add('quotations', { id, patientId: v.patientId, hospitalId: s.hospital.id, doctorId: v.doctorId, treatment: v.treatment, status: 'Received', createdAt: dayOffset(0), validUntil: dayOffset(30), duration: v.duration, currency: 'USD', breakdown })
    notifyAdmin('Hospital quotation received', `${s.hospital.name} · ${s.P(v.patientId)?.name}`, '/admin/quotations')
    toast(`Quotation ${id} sent`)
    return undefined
  }
  return (
    <div className="animate-fade-in">
      <HHeader title="Quotations" description="Enter your hospital charges. Travel, stay and service costs are added by Halal Medical Tourism." action={<Button icon={Plus} onClick={() => setCreateOpen(true)}>New quotation</Button>} />
      {s.quotations.length === 0 ? <Card><EmptyState icon={FileSpreadsheet} title="No quotations" /></Card> : (
        <Card padded={false}>
          <ul className="divide-y divide-line">{[...s.quotations].sort((a, b) => (a.status === 'Requested' ? -1 : 1) - (b.status === 'Requested' ? -1 : 1)).map((q) => (
            <li key={q.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
              <div className="w-24"><p className="tabular font-semibold text-ink-900">{q.id}</p><p className="text-2xs text-ink-500">{formatDate(q.createdAt)}</p></div>
              <div className="w-52 min-w-0"><CaseLine p={s.P(q.patientId)} /></div>
              <p className="min-w-0 flex-1 truncate text-[13px] text-ink-700">{q.treatment}</p>
              <span className="tabular font-bold text-ink-900">{quoteTotal(q.breakdown) ? money(quoteTotal(q.breakdown)) : '—'}</span>
              <StatusBadge size="sm" status={q.status === 'Received' ? 'Sent' : q.status} />
              {['Requested', 'Draft', 'Received'].includes(q.status) && <Button size="xs" variant={q.status === 'Requested' ? 'primary' : 'secondary'} onClick={() => setEditing(q)}>{q.status === 'Requested' ? 'Prepare quotation' : 'Edit'}</Button>}
            </li>
          ))}</ul>
        </Card>
      )}
      <FormModal open={!!editing} onClose={() => setEditing(null)} title={editing ? `Quotation ${editing.id}` : ''} subtitle={editing ? `${s.P(editing.patientId)?.name} · ${editing.treatment} · USD` : ''} icon={FileSpreadsheet} submitLabel="Send quotation" size="lg"
        initial={editing ? { duration: editing.duration ?? '', ...Object.fromEntries(lines.map(([k]) => [k, editing.breakdown?.[k] ? String(editing.breakdown[k]) : ''])) } : {}}
        fields={[{ name: 'duration', label: 'Estimated hospital stay', required: true, span: 2 }, ...lines.map(([k, label]) => ({ name: k, label, type: 'number', min: 0, placeholder: '0' }))]}
        onSubmit={submit} />
      <FormModal open={createOpen} onClose={() => setCreateOpen(false)} title="New quotation" icon={FileSpreadsheet} submitLabel="Send quotation" size="lg"
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select a shared case', options: s.cases.map((p) => ({ value: p.id, label: `${p.name} — ${p.treatment}` })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, placeholder: 'Select doctor', options: s.doctors.map((x) => ({ value: x.id, label: x.name })) },
          { name: 'treatment', label: 'Treatment', required: true }, { name: 'duration', label: 'Estimated stay', required: true, span: 2 },
          ...lines.map(([k, label]) => ({ name: k, label, type: 'number', min: 0, placeholder: '0' })),
        ]}
        onSubmit={create} />
    </div>
  )
}

/* ============================== Appointments ============================== */
export function HospitalAppointments() {
  const s = useHospitalScope()
  const toast = useToast()
  const list = s.appointments.filter((a) => diffDays(a.date) >= -1 && a.status !== 'Requested')
  return (
    <div className="animate-fade-in">
      <HHeader title="Appointments" description="International patients' appointments at your hospital." />
      {list.length === 0 ? <Card><EmptyState icon={CalendarCheck} title="No appointments" /></Card> : (
        <Card padded={false}><ul className="divide-y divide-line">{list.map((a) => (
          <li key={a.id} className={cn('flex flex-wrap items-center gap-4 px-5 py-3.5', diffDays(a.date) < 0 && 'opacity-60')}>
            <div className="w-24"><p className="text-xs font-semibold text-brand-700">{relativeDay(a.date)}</p><p className="tabular text-sm font-bold text-ink-900">{formatTime(a.date)}</p></div>
            <div className="w-52 min-w-0"><CaseLine p={s.P(a.patientId)} /></div>
            <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-ink-900">{a.kind} · {a.mode}</p><p className="truncate text-xs text-ink-500">{s.D(a.doctorId)?.name}</p></div>
            <StatusMenu size="sm" status={a.status} options={['Scheduled', 'Completed', 'Cancelled']} onChange={(st) => { actions.update('appointments', a.id, { status: st }); actions.logActivity(a.patientId, `Appointment ${st.toLowerCase()}`, a.kind, s.hospital.name); toast(`${a.kind} — ${st}`) }} />
          </li>
        ))}</ul></Card>
      )}
    </div>
  )
}

