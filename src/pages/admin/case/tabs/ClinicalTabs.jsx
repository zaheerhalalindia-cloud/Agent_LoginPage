import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileText, Image as ImageIcon, Download, Eye, Trash2, ShieldCheck, ShieldAlert, Sparkles, Plus, Video, MapPin, Star,
  ClipboardList, FileSpreadsheet, ChevronDown, BedDouble, Activity, DoorOpen, Pill, HeartPulse, CalendarClock, Check, Lock,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useMoney } from '@/i18n'
import { categoryName } from '@/data/reference'
import { QUOTE_LINES, quoteTotal, DISCHARGE_CHECKLIST } from '@/data'
import { formatDate, formatDateTime, formatShortDate, timeAgo, relativeDay, diffDays, dayOffset } from '@/lib/dates'
import { Badge, Button, Card, FileUpload, Modal, Progress, StatusBadge, Switch, Timeline, formatBytes, useConfirm, useToast } from '@/components/ui'
import { TabSection, EmptyTab, KV, StatusMenu, RowMenu, FormModal } from '../kit'

const log = (p, a, d) => actions.logActivity(p.id, a, d)

/* ============================== Overview ============================== */
export function OverviewTab({ c, goTab }) {
  const { patient: p } = c
  const L = useLookups()
  const money = useMoney()
  const quote = c.quotations.find((q) => q.status === 'Approved') ?? c.quotations[0]
  const total = quote ? quoteTotal(quote.breakdown) : 0
  const paid = c.payments.filter((x) => x.status === 'Received').reduce((s, x) => s + x.amount, 0)
  const upcoming = [
    ...c.appointments.filter((a) => diffDays(a.date) >= 0 && a.status !== 'Completed').map((a) => ({ id: a.id, date: a.date, title: a.kind, sub: `${L.hospital(a.hospitalId)?.name} · ${a.mode}`, tab: 'consultations', icon: Video })),
    ...c.transports.filter((x) => diffDays(x.date) >= 0 && x.status !== 'Completed').map((x) => ({ id: x.id, date: x.date, title: x.type, sub: x.destination, tab: 'transportation', icon: MapPin })),
    ...c.followUps.filter((f) => f.stage !== 'Completed' && diffDays(f.date) >= -1).map((f) => ({ id: f.id, date: f.date, title: `${f.method} follow-up`, sub: f.purpose, tab: 'follow-ups', icon: CalendarClock })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 5)

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="space-y-5">
        <TabSection title="Case summary" action={<Button size="sm" variant="ghost" onClick={() => goTab('medical')}>Medical profile</Button>}>
          <KV rows={[
            ['Condition', p.condition], ['Diagnosis', p.diagnosis || 'Awaiting review'],
            ['Treatment', `${categoryName(p.category)} — ${p.treatment}`], ['Hospital', L.hospital(p.hospitalId)?.name ?? 'Not matched yet'],
            ['Doctor', L.doctor(p.doctorId)?.name], ['Budget', p.budget?.max ? `${money(p.budget.min)} – ${money(p.budget.max)}` : 'Not given'],
            ['Companions', p.companions ?? 0], ['Doctor preference', p.doctorGender ?? 'No preference'],
          ]} />
          {p.special?.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-xs text-ink-500">Halal hospitality & special requirements</p>
              <div className="flex flex-wrap gap-1.5">{p.special.map((s) => <Badge key={s} tone="success">{s}</Badge>)}</div>
            </div>
          )}
        </TabSection>
        <TabSection title="Coming up" subtitle="Appointments, transfers and follow-ups for this patient">
          {upcoming.length === 0 ? <p className="text-[13px] text-ink-500">Nothing scheduled yet.</p> : (
            <ul className="divide-y divide-line">
              {upcoming.map((u) => (
                <li key={u.id}>
                  <button onClick={() => goTab(u.tab)} className="flex w-full items-center gap-3 py-3 text-start hover:bg-mint-soft">
                    <span className="w-16 shrink-0 text-center">
                      <span className="block text-xs font-semibold text-brand-700">{relativeDay(u.date)}</span>
                      <span className="tabular block text-2xs text-ink-500">{formatShortDate(u.date)}</span>
                    </span>
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-brand-700"><u.icon size={16} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-ink-900">{u.title}</span>
                      <span className="block truncate text-xs text-ink-500">{u.sub}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </TabSection>
      </div>
      <div className="space-y-5">
        <TabSection title="Financial snapshot" action={<Button size="sm" variant="ghost" onClick={() => goTab('payments')}>Payments</Button>}>
          {quote ? (
            <>
              <div className="grid grid-cols-3 gap-3 text-center">
                {[['Quoted', total], ['Paid', paid], ['Balance', Math.max(0, total - paid)]].map(([k, v]) => (
                  <div key={k} className="rounded-xl bg-canvas/70 p-3">
                    <p className="text-2xs text-ink-500">{k}</p>
                    <p className="tabular mt-1 text-[15px] font-bold text-ink-900">{money(v, { compact: true })}</p>
                  </div>
                ))}
              </div>
              <Progress className="mt-4" value={total ? (paid / total) * 100 : 0} label="Paid of quotation" />
            </>
          ) : <p className="text-[13px] text-ink-500">No quotation yet.</p>}
        </TabSection>
        <TabSection title="Recent activity" action={<Button size="sm" variant="ghost" onClick={() => goTab('activity')}>All activity</Button>}>
          {c.activities.length ? (
            <Timeline items={c.activities.slice(0, 4).map((a) => ({ id: a.id, title: a.action, description: a.detail, time: a.time, by: a.by, icon: Activity }))} />
          ) : <p className="text-[13px] text-ink-500">No activity recorded yet.</p>}
        </TabSection>
      </div>
    </div>
  )
}

/* ============================== Medical profile ============================== */
export function MedicalTab({ c, onEdit }) {
  const p = c.patient
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
      <TabSection title="Medical information" subtitle="Shared with hospitals only for cases they are matched to" action={<Button size="sm" variant="secondary" onClick={() => onEdit(2)}>Edit medical details</Button>}>
        <KV cols={2} rows={[['Medical condition', p.condition], ['Diagnosis', p.diagnosis], ['Medical history', p.history], ['Allergies', p.allergies], ['Blood group', p.bloodGroup], ['Doctor preference', p.doctorGender ?? 'No preference']]} />
      </TabSection>
      <div className="space-y-5">
        <TabSection title="Current medications">
          {p.medications?.length ? (
            <ul className="space-y-2">{p.medications.map((m) => <li key={m} className="flex items-center gap-2.5 text-[13px] text-ink-900"><Pill size={15} className="text-brand-600" />{m}</li>)}</ul>
          ) : <p className="text-[13px] text-ink-500">None recorded.</p>}
        </TabSection>
        <TabSection title="Treatment requirement">
          <KV cols={2} rows={[['Category', categoryName(p.category)], ['Treatment', p.treatment], ['Priority', p.priority], ['Preferred travel', p.travelDate ? formatDate(p.travelDate) : 'Not decided']]} />
        </TabSection>
        <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-ink-500">
          <HeartPulse size={14} className="mt-0.5 shrink-0 text-brand-600" />
          The platform records what patients and hospitals share. Diagnosis and treatment decisions are made by the treating doctors.
        </p>
      </div>
    </div>
  )
}

/* ============================== Documents ============================== */
export function DocumentsTab({ c }) {
  const p = c.patient
  const toast = useToast()
  const confirm = useConfirm()
  const [preview, setPreview] = useState(null)
  const docs = p.documents ?? []

  const add = (f) => {
    actions.update('patients', p.id, (x) => ({ documents: [{ id: f.id, name: f.name, size: f.size, type: /passport/i.test(f.name) ? 'Passport' : /mri|ct|scan|xray|echo/i.test(f.name) ? 'Scan / imaging' : 'Medical report', uploadedAt: f.uploadedAt, by: 'Coordinator' }, ...(x.documents ?? [])], lastActivity: new Date().toISOString() }))
    log(p, 'Document uploaded', f.name)
  }
  const remove = async (d) => {
    if (!(await confirm({ title: `Delete ${d.name}?`, message: 'The file will be removed from this case. Hospitals will no longer see it.', confirmLabel: 'Delete file', tone: 'danger' }))) return
    actions.update('patients', p.id, (x) => ({ documents: x.documents.filter((y) => y.id !== d.id) }))
    log(p, 'Document deleted', d.name)
    toast('Document deleted', { type: 'warning' })
  }

  return (
    <div className="space-y-5">
      <div className={cn('flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3', p.consent ? 'border-brand-200 bg-mint-soft' : 'border-amber-200 bg-amber-50')}>
        {p.consent ? <ShieldCheck size={18} className="text-brand-700" /> : <ShieldAlert size={18} className="text-amber-700" />}
        <p className="min-w-0 flex-1 text-[13px] text-ink-700">
          {p.consent ? 'Patient has consented to share medical documents with matched hospitals.' : 'No sharing consent yet — hospitals cannot see these documents.'}
        </p>
        <Switch checked={!!p.consent} onChange={(v) => { actions.update('patients', p.id, { consent: v }); log(p, v ? 'Consent recorded' : 'Consent withdrawn', 'Document sharing with hospitals'); toast(v ? 'Consent recorded' : 'Consent withdrawn', { type: v ? 'success' : 'warning' }) }} />
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.6fr_1fr]">
        <TabSection title={`Documents (${docs.length})`} subtitle="Private to this case" padded={false}>
          {docs.length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No documents yet. Upload reports on the right.</p> : (
            <ul className="divide-y divide-line border-t border-line">
              {docs.map((d) => {
                const img = /\.(jpe?g|png)$/i.test(d.name)
                return (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-mint text-brand-700">{img ? <ImageIcon size={17} /> : <FileText size={17} />}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink-900">{d.title ?? d.name}</p>
                      <p className="truncate text-xs text-ink-500">{d.type} · {formatBytes(d.size)} · {d.by ?? 'Coordinator'} · {timeAgo(d.uploadedAt)}</p>
                    </div>
                    <Button variant="ghost" size="icon-sm" aria-label={`Preview ${d.name}`} onClick={() => setPreview(d)}><Eye size={16} /></Button>
                    <RowMenu items={[
                      { label: 'Preview', icon: Eye, onClick: () => setPreview(d) },
                      { label: 'Download', icon: Download, onClick: () => toast(`${d.name} downloaded`, { description: 'Demo — no real file' }) },
                      { divider: true },
                      { label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => remove(d) },
                    ]} />
                  </li>
                )
              })}
            </ul>
          )}
        </TabSection>
        <TabSection title="Upload">
          <FileUpload compact onUploaded={(f) => { add(f); toast(`${f.name} added to the case`) }} />
        </TabSection>
      </div>
      <Modal open={!!preview} onClose={() => setPreview(null)} title={preview?.title ?? preview?.name} subtitle={preview && `${preview.type} · ${formatBytes(preview.size)} · uploaded ${formatDate(preview.uploadedAt)}`} icon={FileText} size="lg"
        footer={<><Button variant="secondary" onClick={() => setPreview(null)}>Close</Button><Button icon={Download} onClick={() => toast(`${preview.name} downloaded`, { description: 'Demo — no real file' })}>Download</Button></>}>
        <div className="mx-auto aspect-[1/1.3] max-w-md rounded-xl border border-line bg-white p-8 shadow-card">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="h-3 w-28 rounded bg-brand-600/30" />
            <div className="h-2 w-16 rounded bg-ink-900/10" />
          </div>
          <p className="mt-4 text-sm font-semibold text-ink-900">{preview?.title ?? preview?.type}</p>
          <p className="text-xs text-ink-500">{p.name} · {p.id}</p>
          <div className="mt-5 space-y-2">{[90, 76, 84, 60, 88, 70, 52].map((w, i) => <div key={i} className="h-2 rounded bg-ink-900/[0.07]" style={{ width: `${w}%` }} />)}</div>
          <div className="mt-6 h-28 rounded-lg bg-canvas" />
          <p className="mt-6 flex items-center gap-1.5 text-2xs text-ink-400"><Lock size={11} /> Preview of a demo document</p>
        </div>
      </Modal>
    </div>
  )
}

/* ============================== Recommendations ============================== */
export function RecommendationsTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const hospitals = c.data.hospitals
  const doctors = c.data.doctors

  const setStatus = (r, status) => {
    actions.update('recommendations', r.id, { status })
    if (status === 'Accepted') {
      actions.update('patients', p.id, { hospitalId: r.hospitalId, doctorId: r.doctorId, lastActivity: new Date().toISOString() })
      log(p, 'Recommendation accepted', `${L.hospital(r.hospitalId)?.name} · ${L.doctor(r.doctorId)?.name}`)
    } else log(p, `Recommendation ${status.toLowerCase()}`, L.hospital(r.hospitalId)?.name)
    toast(`Recommendation ${status.toLowerCase()}`, { description: L.hospital(r.hospitalId)?.name })
  }

  const add = (v) => {
    actions.add('recommendations', { id: nextId('recommendations', 'REC-'), patientId: p.id, hospitalId: v.hospitalId, doctorId: v.doctorId, treatment: v.treatment || p.treatment, estCost: Number(v.estCost) || 0, duration: v.duration, status: 'Sent', notes: v.notes, createdAt: dayOffset(0) })
    if (['Enquiry', 'Medical Review', 'Hospital Matching'].includes(p.stage)) actions.update('patients', p.id, { stage: 'Hospital Matching', status: 'Recommendation Sent', lastActivity: new Date().toISOString() })
    log(p, 'Hospital recommended', `${L.hospital(v.hospitalId)?.name} · ${money(Number(v.estCost))}`)
    toast('Recommendation sent to patient', { description: L.hospital(v.hospitalId)?.name })
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] text-ink-500">{c.recommendations.length} hospitals recommended · matched on specialty, budget and preferences</p>
        <div className="flex gap-2">
          <Link to="/admin/recommendations"><Button variant="secondary" size="sm">Compare hospitals</Button></Link>
          <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Recommend hospital</Button>
        </div>
      </div>
      {c.recommendations.length === 0 ? (
        <EmptyTab icon={Sparkles} title="No hospitals recommended yet" description="Shortlist hospitals that treat this condition and fit the patient's budget." action={<Button icon={Plus} onClick={() => setOpen(true)}>Recommend hospital</Button>} />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {c.recommendations.map((r) => {
            const h = L.hospital(r.hospitalId)
            const d = L.doctor(r.doctorId)
            return (
              <Card key={r.id} padded={false} className={cn('overflow-hidden', r.status === 'Accepted' && 'ring-2 ring-brand-500')}>
                <div className="flex items-start gap-4 p-5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: `hsl(${h?.hue ?? 160} 42% 30%)` }}>
                    {h?.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link to={`/admin/hospitals/${h?.id}`} className="font-semibold text-ink-900 hover:text-brand-700">{h?.name}</Link>
                      <StatusMenu status={r.status} options={['Draft', 'Sent', 'Accepted', 'Declined']} onChange={(s) => setStatus(r, s)} size="sm" />
                    </div>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-500">
                      <span className="inline-flex items-center gap-1"><MapPin size={12} />{h?.city}</span>
                      <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold-500 text-gold-500" />{h?.rating}</span>
                      {h?.accreditation.map((a) => <span key={a}>{a}</span>)}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3 border-t border-line bg-canvas/50 px-5 py-3">
                  <div><p className="text-2xs text-ink-500">Doctor</p><p className="truncate text-[13px] font-semibold text-ink-900">{d?.name ?? '—'}</p></div>
                  <div><p className="text-2xs text-ink-500">Estimated cost</p><p className="tabular text-[13px] font-semibold text-ink-900">{money(r.estCost)}</p></div>
                  <div><p className="text-2xs text-ink-500">Duration</p><p className="text-[13px] font-semibold text-ink-900">{r.duration}</p></div>
                </div>
                {r.notes && <p className="px-5 py-3 text-[13px] leading-relaxed text-ink-700">{r.notes}</p>}
                {r.status !== 'Accepted' && r.status !== 'Declined' && (
                  <div className="flex gap-2 border-t border-line px-5 py-3">
                    <Button size="xs" onClick={() => setStatus(r, 'Accepted')}>Patient accepted</Button>
                    <Button size="xs" variant="ghost" onClick={() => setStatus(r, 'Declined')}>Declined</Button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
      <FormModal
        open={open} onClose={() => setOpen(false)} title="Recommend hospital" subtitle={`${p.name} · ${categoryName(p.category)}`} icon={Sparkles} submitLabel="Send recommendation"
        initial={{ treatment: p.treatment }}
        fields={[
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, span: 2, placeholder: 'Select hospital', options: hospitals.filter((h) => h.status === 'Active').sort((a, b) => b.specialties.includes(p.category) - a.specialties.includes(p.category)).map((h) => ({ value: h.id, label: `${h.name} — ${h.city}${h.specialties.includes(p.category) ? ' ★ specialty match' : ''}` })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, span: 2, placeholder: 'Select doctor', options: (v) => doctors.filter((d) => d.hospitalId === v.hospitalId).map((d) => ({ value: d.id, label: `${d.name} — ${d.department}` })) },
          { name: 'treatment', label: 'Treatment', span: 2 },
          { name: 'estCost', label: 'Estimated cost (USD)', type: 'number', required: true, min: 0 },
          { name: 'duration', label: 'Estimated duration', placeholder: 'e.g. 12–14 days', required: true },
          { name: 'notes', label: 'Message to patient', type: 'textarea', placeholder: 'Why this hospital suits the patient' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Consultations ============================== */
export function ConsultationsTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = [...c.appointments].sort((a, b) => new Date(b.date) - new Date(a.date))
  const setStatus = (a, status) => { actions.update('appointments', a.id, { status }); log(p, `Appointment ${status.toLowerCase()}`, a.kind); toast(`${a.kind} marked ${status.toLowerCase()}`) }
  const add = (v) => {
    actions.add('appointments', { id: nextId('appointments', 'APT-'), patientId: p.id, hospitalId: v.hospitalId, doctorId: v.doctorId, kind: v.kind, mode: v.mode, date: `${v.date}T${v.time}:00`, status: 'Scheduled', notes: v.notes })
    if (['Hospital Matching', 'Medical Review'].includes(p.stage)) actions.update('patients', p.id, { stage: 'Consultation', status: 'Consultation Scheduled' })
    log(p, 'Consultation scheduled', `${v.kind} · ${v.date} ${v.time} · ${L.doctor(v.doctorId)?.name}`)
    toast('Consultation scheduled', { description: `${v.date} at ${v.time}` })
  }
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Schedule consultation</Button></div>
      {list.length === 0 ? <EmptyTab icon={Video} title="No consultations yet" description="Schedule a video consultation with a doctor at a recommended hospital." action={<Button icon={Plus} onClick={() => setOpen(true)}>Schedule consultation</Button>} /> : (
        <TabSection padded={false}>
          <ul className="divide-y divide-line">
            {list.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="w-20 shrink-0 text-center">
                  <p className="text-xs font-semibold text-brand-700">{relativeDay(a.date)}</p>
                  <p className="tabular text-[13px] font-semibold text-ink-900">{formatShortDate(a.date)}</p>
                  <p className="tabular text-2xs text-ink-500">{new Date(a.date).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">{a.kind} <span className="font-normal text-ink-500">· {a.mode}</span></p>
                  <p className="text-[13px] text-ink-700">{L.doctor(a.doctorId)?.name} · {L.hospital(a.hospitalId)?.name}</p>
                  {a.notes && <p className="mt-0.5 text-xs text-ink-500">{a.notes}</p>}
                </div>
                <StatusMenu status={a.status} options={['Requested', 'Scheduled', 'Completed', 'Cancelled']} onChange={(s) => setStatus(a, s)} />
                {a.mode === 'Video' && a.status === 'Scheduled' && <Button size="xs" variant="soft" icon={Video} onClick={() => toast('Video link copied', { description: 'meet.halalmedtour.demo/' + a.id.toLowerCase() })}>Copy link</Button>}
              </li>
            ))}
          </ul>
        </TabSection>
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title="Schedule consultation" subtitle={p.name} icon={Video} submitLabel="Schedule"
        initial={{ hospitalId: p.hospitalId ?? '', doctorId: p.doctorId ?? '', kind: 'Consultation', mode: 'Video', date: dayOffset(2), time: '11:00' }}
        fields={[
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, span: 2, placeholder: 'Select hospital', options: c.data.hospitals.map((h) => ({ value: h.id, label: `${h.name} — ${h.city}` })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, span: 2, placeholder: 'Select doctor', options: (v) => c.data.doctors.filter((d) => d.hospitalId === v.hospitalId).map((d) => ({ value: d.id, label: `${d.name} — ${d.department} (${d.available.join(', ')})` })) },
          { name: 'kind', label: 'Type', type: 'select', options: ['Consultation', 'Medical opinion', 'Pre-op consultation', 'Remote follow-up'] },
          { name: 'mode', label: 'Mode', type: 'select', options: ['Video', 'In-person'] },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Interpreter, reports to review…' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Treatment plan ============================== */
export function TreatmentPlanTab({ c, goTab }) {
  const p = c.patient
  const L = useLookups()
  const money = useMoney()
  const rec = c.recommendations.find((r) => r.status === 'Accepted')
  const quote = c.quotations.find((q) => q.status === 'Approved')
  const adm = c.admissions[0]
  if (!rec && !quote) {
    return <EmptyTab icon={ClipboardList} title="No treatment plan yet" description="The plan is created once the patient accepts a hospital recommendation and approves a quotation." action={<Button variant="secondary" onClick={() => goTab('recommendations')}>View recommendations</Button>} />
  }
  const hospitalId = quote?.hospitalId ?? rec?.hospitalId
  const doctorId = quote?.doctorId ?? rec?.doctorId
  const steps = [
    ['Pre-admission tests', adm ? formatDate(adm.admitDate) : 'On arrival', !!adm && diffDays(adm.admitDate) < 0],
    ['Admission', adm ? formatDate(adm.admitDate) : 'To be confirmed', adm?.status === 'Admitted' || adm?.status === 'Discharged'],
    ['Procedure', adm?.procedureDate ? formatDate(adm.procedureDate) : 'To be confirmed', !!adm?.procedureDate && diffDays(adm.procedureDate) < 0],
    ['Discharge', adm?.expectedDischarge ? formatDate(adm.expectedDischarge) : 'To be confirmed', adm?.status === 'Discharged'],
    ['Fit to travel review', c.discharge?.fitToTravel ?? 'After discharge', c.discharge?.fitToTravel === 'Confirmed'],
  ]
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.3fr_1fr]">
      <TabSection title="Agreed treatment plan" subtitle="Prepared by the treating hospital">
        <KV rows={[['Hospital', L.hospital(hospitalId)?.name], ['Doctor', L.doctor(doctorId)?.name], ['Treatment', quote?.treatment ?? rec?.treatment], ['Estimated duration', quote?.duration ?? rec?.duration], ['Estimated cost', money(quote ? quoteTotal(quote.breakdown) : rec.estCost)], ['Plan status', quote ? 'Approved by patient' : 'Awaiting quotation']]} />
      </TabSection>
      <TabSection title="Plan schedule">
        <ol className="space-y-3">
          {steps.map(([label, when, done], i) => (
            <li key={label} className="flex items-center gap-3">
              <span className={cn('grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold', done ? 'bg-brand-600 text-white' : 'bg-ink-900/[0.06] text-ink-500')}>{done ? <Check size={13} strokeWidth={3} /> : i + 1}</span>
              <span className="flex-1 text-[13px] font-medium text-ink-900">{label}</span>
              <span className="text-xs text-ink-500">{when}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs text-ink-500">Required documents: passport, visa, original medical reports, consent forms{p.category === 'transplant' ? ', donor relationship documents' : ''}.</p>
      </TabSection>
    </div>
  )
}

/* ============================== Quotations ============================== */
export function QuotationsTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const [expanded, setExpanded] = useState(c.quotations[0]?.id)

  const setStatus = (q, status) => {
    actions.update('quotations', q.id, { status })
    if (status === 'Approved') actions.update('patients', p.id, { stage: 'Approval', status: 'Treatment Approved', hospitalId: q.hospitalId, doctorId: q.doctorId, lastActivity: new Date().toISOString() })
    if (status === 'Sent to Patient' && ['Hospital Matching', 'Consultation', 'Quotation'].includes(p.stage)) actions.update('patients', p.id, { stage: 'Quotation', status: 'Quotation Sent to Patient' })
    log(p, `Quotation ${status.toLowerCase()}`, `${q.id} · ${money(quoteTotal(q.breakdown))}`)
    toast(`Quotation ${q.id} — ${status}`)
  }
  const create = (v) => {
    const breakdown = Object.fromEntries(QUOTE_LINES.map(([k]) => [k, Number(v[k]) || 0]))
    if (quoteTotal(breakdown) <= 0) return 'Enter at least one cost line'
    const id = nextId('quotations', 'QT-')
    actions.add('quotations', { id, patientId: p.id, hospitalId: v.hospitalId, doctorId: v.doctorId, treatment: v.treatment, status: 'Draft', createdAt: dayOffset(0), validUntil: dayOffset(30), duration: v.duration, currency: 'USD', breakdown })
    log(p, 'Quotation created', `${id} · ${money(quoteTotal(breakdown))}`)
    toast(`Quotation ${id} created as draft`, { description: money(quoteTotal(breakdown)) })
    setExpanded(id)
  }

  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Create quotation</Button></div>
      {c.quotations.length === 0 ? <EmptyTab icon={FileSpreadsheet} title="No quotations yet" description="Request a quotation from a recommended hospital or create one from its estimate." action={<Button icon={Plus} onClick={() => setOpen(true)}>Create quotation</Button>} /> : c.quotations.map((q) => {
        const total = quoteTotal(q.breakdown)
        const isOpen = expanded === q.id
        return (
          <Card key={q.id} padded={false} className="overflow-hidden">
            <button type="button" onClick={() => setExpanded(isOpen ? null : q.id)} className="flex w-full flex-wrap items-center gap-4 px-5 py-4 text-start hover:bg-canvas/50" aria-expanded={isOpen}>
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-brand-700"><FileSpreadsheet size={18} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-ink-900">{q.id} · {q.treatment}</span>
                <span className="block text-xs text-ink-500">{L.hospital(q.hospitalId)?.name} · {L.doctor(q.doctorId)?.name} · {q.duration}{q.validUntil ? ` · valid until ${formatDate(q.validUntil)}` : ''}</span>
              </span>
              <span className="tabular text-lg font-bold text-ink-900">{total ? money(total) : '—'}</span>
              <StatusBadge status={q.status} />
              <ChevronDown size={18} className={cn('text-ink-400 transition-transform', isOpen && 'rotate-180')} />
            </button>
            {isOpen && (
              <div className="border-t border-line px-5 py-4">
                {total === 0 ? <p className="text-[13px] text-ink-500">Waiting for the hospital to send its cost breakdown.</p> : (
                  <table className="w-full max-w-xl text-[13px]">
                    <tbody>
                      {QUOTE_LINES.filter(([k]) => q.breakdown[k]).map(([k, label]) => (
                        <tr key={k} className="border-b border-line/70"><td className="py-2 text-ink-700">{label}</td><td className="tabular py-2 text-end font-medium text-ink-900">{money(q.breakdown[k])}</td></tr>
                      ))}
                      <tr><td className="pt-3 font-semibold text-ink-900">Total estimate</td><td className="tabular pt-3 text-end text-base font-bold text-ink-900">{money(total)}</td></tr>
                    </tbody>
                  </table>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  {['Draft', 'Received', 'Requested'].includes(q.status) && total > 0 && <Button size="sm" variant="gold" onClick={() => setStatus(q, 'Sent to Patient')}>Send to patient</Button>}
                  {['Sent to Patient', 'Received'].includes(q.status) && <Button size="sm" onClick={() => setStatus(q, 'Approved')}>Patient approved</Button>}
                  {['Sent to Patient', 'Received', 'Draft'].includes(q.status) && <Button size="sm" variant="ghost" onClick={() => setStatus(q, 'Rejected')}>Rejected</Button>}
                  <Button size="sm" variant="secondary" icon={Download} onClick={() => toast(`${q.id}.pdf downloaded`, { description: 'Demo — no real file' })}>Download PDF</Button>
                </div>
              </div>
            )}
          </Card>
        )
      })}
      <FormModal open={open} onClose={() => setOpen(false)} title="Create quotation" subtitle={`${p.name} · amounts in USD`} icon={FileSpreadsheet} submitLabel="Create draft" size="lg"
        initial={{ hospitalId: p.hospitalId ?? '', doctorId: p.doctorId ?? '', treatment: p.treatment }}
        fields={[
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, placeholder: 'Select hospital', options: c.data.hospitals.map((h) => ({ value: h.id, label: h.name })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, placeholder: 'Select doctor', options: (v) => c.data.doctors.filter((d) => d.hospitalId === v.hospitalId).map((d) => ({ value: d.id, label: d.name })) },
          { name: 'treatment', label: 'Treatment', required: true },
          { name: 'duration', label: 'Estimated duration', required: true, placeholder: 'e.g. 12–14 days' },
          { label: 'Cost breakdown', type: 'heading' },
          ...QUOTE_LINES.map(([k, label]) => ({ name: k, label, type: 'number', min: 0, placeholder: '0' })),
        ]}
        onSubmit={create}
      />
    </div>
  )
}

/* ============================== Admission ============================== */
export function AdmissionTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const setStatus = (a, status) => {
    actions.update('admissions', a.id, { status })
    if (status === 'Admitted') actions.update('patients', p.id, { stage: 'Admission', status: 'Admitted' })
    if (status === 'Confirmed') actions.update('patients', p.id, (x) => (['Approval', 'Travel', 'Arrival'].includes(x.stage) ? { status: 'Admission Confirmed' } : {}))
    log(p, `Admission ${status.toLowerCase()}`, `${L.hospital(a.hospitalId)?.name} · ${a.ward}`)
    toast(`Admission ${status.toLowerCase()}`)
  }
  const add = (v) => {
    actions.add('admissions', { id: nextId('admissions', 'ADM-'), patientId: p.id, hospitalId: v.hospitalId, admitDate: v.admitDate, procedureDate: v.procedureDate || null, expectedDischarge: v.expectedDischarge || null, ward: v.ward || 'To be allotted', room: 'Pending', status: 'Requested' })
    log(p, 'Admission requested', `${L.hospital(v.hospitalId)?.name} · ${v.admitDate}`)
    toast('Admission requested', { description: 'The hospital will confirm the ward and room' })
  }
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Request admission</Button></div>
      {c.admissions.length === 0 ? <EmptyTab icon={BedDouble} title="No admission yet" description="Request admission once the patient approves the treatment plan." /> : c.admissions.map((a) => (
        <TabSection key={a.id} title={L.hospital(a.hospitalId)?.name} subtitle={`${a.id} · ${a.ward}, room ${a.room}`} action={<StatusMenu status={a.status} options={['Requested', 'Confirmed', 'Admitted', 'Discharged', 'Cancelled']} onChange={(s) => setStatus(a, s)} />}>
          <KV cols={4} rows={[['Admission date', `${formatDate(a.admitDate)} (${relativeDay(a.admitDate)})`], ['Procedure date', a.procedureDate ? formatDate(a.procedureDate) : '—'], ['Expected discharge', a.expectedDischarge ? formatDate(a.expectedDischarge) : '—'], ['Length of stay', a.expectedDischarge ? `${Math.max(1, Math.round((new Date(a.expectedDischarge) - new Date(a.admitDate)) / 86400000))} days` : '—']]} />
          {a.status === 'Requested' && <div className="mt-4"><Button size="sm" onClick={() => setStatus(a, 'Confirmed')}>Mark confirmed by hospital</Button></div>}
          {a.status === 'Confirmed' && <div className="mt-4"><Button size="sm" onClick={() => setStatus(a, 'Admitted')}>Mark patient admitted</Button></div>}
        </TabSection>
      ))}
      <FormModal open={open} onClose={() => setOpen(false)} title="Request admission" subtitle={p.name} icon={BedDouble} submitLabel="Send request"
        initial={{ hospitalId: p.hospitalId ?? '', admitDate: dayOffset(3) }}
        fields={[
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, span: 2, placeholder: 'Select hospital', options: c.data.hospitals.map((h) => ({ value: h.id, label: h.name })) },
          { name: 'admitDate', label: 'Admission date', type: 'date', required: true },
          { name: 'procedureDate', label: 'Procedure date', type: 'date' },
          { name: 'expectedDischarge', label: 'Expected discharge', type: 'date' },
          { name: 'ward', label: 'Ward preference', placeholder: 'e.g. Private room' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Treatment progress ============================== */
export function TreatmentProgressTab({ c }) {
  const p = c.patient
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = useMemo(() => [...c.updates].sort((a, b) => new Date(b.date) - new Date(a.date)), [c.updates])
  const add = (v) => {
    actions.add('treatmentUpdates', { id: `TU-${Date.now()}`, patientId: p.id, date: new Date().toISOString(), title: v.title, note: v.note, by: v.by || 'Coordinator', type: v.type })
    log(p, 'Treatment update', v.title)
    toast('Update added — family and agent are notified')
  }
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
      <TabSection title="Treatment timeline" subtitle="Updates from the hospital and coordinator" action={<Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Add update</Button>}>
        {list.length === 0 ? <p className="text-[13px] text-ink-500">No treatment updates yet. They appear here once the patient is admitted.</p> : (
          <Timeline relative={false} items={list.map((u) => ({ id: u.id, title: u.title, description: u.note, time: u.date, by: u.by, icon: u.type === 'milestone' ? Star : Activity, tone: u.type === 'milestone' ? 'gold' : 'brand' }))} />
        )}
      </TabSection>
      <TabSection title="Current status">
        <KV cols={2} rows={[['Stage', p.stage], ['Status', <StatusBadge key="s" status={p.status} />], ['Admission', c.admissions[0] ? `${c.admissions[0].ward}, ${c.admissions[0].room}` : '—'], ['Last update', list[0] ? timeAgo(list[0].date) : '—']]} />
      </TabSection>
      <FormModal open={open} onClose={() => setOpen(false)} title="Add treatment update" subtitle={p.name} icon={Activity} submitLabel="Add update"
        initial={{ type: 'update' }}
        fields={[
          { name: 'title', label: 'Headline', required: true, span: 2, placeholder: 'e.g. Walking with physiotherapist' },
          { name: 'type', label: 'Type', type: 'select', options: [{ value: 'update', label: 'Progress update' }, { value: 'milestone', label: 'Milestone (surgery, discharge…)' }] },
          { name: 'by', label: 'Reported by', placeholder: 'Doctor or nurse name' },
          { name: 'note', label: 'Details', type: 'textarea', required: true },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Discharge ============================== */
export function DischargeTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const d = c.discharge
  if (!d) {
    const plan = () => {
      actions.add('discharges', { id: nextId('discharges', 'DIS-'), patientId: p.id, hospitalId: p.hospitalId, date: c.admissions[0]?.expectedDischarge ?? dayOffset(7), status: 'Planned', fitToTravel: 'Pending', summaryUploaded: false, checklist: Object.fromEntries(DISCHARGE_CHECKLIST.map(([k]) => [k, false])) })
      log(p, 'Discharge planned', '')
      toast('Discharge checklist created')
    }
    return <EmptyTab icon={DoorOpen} title="Discharge not planned yet" description="Create the discharge checklist once the treatment date is known." action={<Button icon={Plus} onClick={plan}>Plan discharge</Button>} />
  }
  const done = DISCHARGE_CHECKLIST.filter(([k]) => d.checklist[k]).length
  const toggle = (k) => actions.update('discharges', d.id, (x) => ({ checklist: { ...x.checklist, [k]: !x.checklist[k] }, ...(k === 'fitness' ? { fitToTravel: !x.checklist[k] ? 'Confirmed' : 'Pending' } : {}) }))
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.3fr]">
      <TabSection title="Discharge" subtitle={L.hospital(d.hospitalId)?.name} action={<StatusMenu status={d.status} options={['Planned', 'Scheduled', 'Completed']} onChange={(s) => { actions.update('discharges', d.id, { status: s }); if (s === 'Completed') actions.update('patients', p.id, { stage: 'Discharge', status: 'Discharged' }); log(p, `Discharge ${s.toLowerCase()}`, ''); toast(`Discharge ${s.toLowerCase()}`) }} />}>
        <KV cols={2} rows={[['Discharge date', `${formatDate(d.date)} (${relativeDay(d.date)})`], ['Fit to travel', d.fitToTravel], ['Checklist', `${done} of ${DISCHARGE_CHECKLIST.length} done`], ['Return flight', c.travel?.outbound ? `${c.travel.outbound.flightNo} · ${formatDateTime(c.travel.outbound.depart)}` : 'Not booked']]} />
        <Progress className="mt-5" value={(done / DISCHARGE_CHECKLIST.length) * 100} label="Ready for discharge" />
        <p className="mt-4 text-xs text-ink-500">Fitness to travel is confirmed by the treating medical team.</p>
      </TabSection>
      <TabSection title="Discharge checklist">
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DISCHARGE_CHECKLIST.map(([k, label]) => (
            <li key={k}>
              <button type="button" onClick={() => toggle(k)} className={cn('flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-start text-[13px] transition', d.checklist[k] ? 'border-brand-200 bg-mint-soft text-ink-900' : 'border-line hover:border-ink-200')}>
                <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', d.checklist[k] ? 'bg-brand-600 text-white' : 'border-2 border-ink-200')}>{d.checklist[k] && <Check size={12} strokeWidth={3} />}</span>
                {label}
              </button>
            </li>
          ))}
        </ul>
      </TabSection>
    </div>
  )
}

