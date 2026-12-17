import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import {
  UserPlus, ArrowLeft, Phone, MessageCircle, Building2, FileText, Video, PlaneLanding, Activity, Star, StickyNote, ShieldCheck, Users,
} from 'lucide-react'
import { actions, nextId } from '@/store/store'
import { useMoney, useT } from '@/i18n'
import { JOURNEY_STAGES, JOURNEY_PHASES, STAFF, categoryName, countryName } from '@/data/reference'
import { CONTACT_METHODS, quoteTotal } from '@/data'
import { buildJourney } from '@/lib/journey'
import { formatDate, formatDateTime, relativeDay, diffDays, timeAgo, dayOffset } from '@/lib/dates'
import {
  Avatar, Button, Card, Checkbox, EmptyState, FileUpload, JourneyMini, JourneyTracker, PillTabs, PriorityBadge, SearchInput, StatusBadge, Timeline, useToast,
} from '@/components/ui'
import { FormModal } from '../admin/case/kit'
import { useAgentScope } from './scope'

/* ============================== List ============================== */
export function AgentPatientList() {
  const t = useT()
  const s = useAgentScope()
  const [q, setQ] = useState('')
  const [phase, setPhase] = useState('all')
  const phaseOf = (p) => JOURNEY_PHASES.find((ph) => ph.stages.includes(p.stage))?.id
  const rows = s.patients.filter((p) => (phase === 'all' || phaseOf(p) === phase) && (!q || [p.name, p.id, p.treatment].some((v) => v.toLowerCase().includes(q.toLowerCase()))))

  return (
    <div className="animate-fade-in">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-[22px] font-bold text-ink-900 sm:text-2xl">My patients</h1><p className="mt-1 text-sm text-ink-500">{s.patients.length} patients you referred · tap one to see their progress</p></div>
        <Link to="/agent/new-enquiry"><Button icon={UserPlus}>Add enquiry</Button></Link>
      </div>
      <SearchInput value={q} onChange={setQ} placeholder="Search name, ID or treatment" className="mb-3 w-full sm:w-80" />
      <PillTabs className="mb-4" value={phase} onChange={setPhase} tabs={[{ value: 'all', label: 'All', count: s.patients.length }, ...JOURNEY_PHASES.map((ph) => ({ value: ph.id, label: ph.label, count: s.patients.filter((p) => phaseOf(p) === ph.id).length })).filter((x) => x.count)]} />
      {rows.length === 0 ? <Card><EmptyState icon={Users} title={s.patients.length ? 'No patients match' : 'No patients yet'} description={s.patients.length ? 'Try a different search.' : 'Add a patient enquiry to get started.'} action={!s.patients.length && <Link to="/agent/new-enquiry"><Button icon={UserPlus}>Add enquiry</Button></Link>} /></Card> : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rows.map((p) => {
            const idx = JOURNEY_STAGES.indexOf(p.stage)
            return (
              <Link key={p.id} to={`/agent/patients/${p.id}`} className="rounded-2xl border border-line/80 bg-white p-4 shadow-card transition hover:border-brand-300 hover:shadow-lift">
                <div className="flex items-start gap-3">
                  <Avatar name={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2"><p className="truncate font-semibold text-ink-900">{p.name}</p><PriorityBadge priority={p.priority} /></div>
                    <p className="text-xs text-ink-500">{p.id} · {p.gender}, {p.age} · {countryName(p.country)}</p>
                  </div>
                </div>
                <p className="mt-3 truncate text-[13px] text-ink-700">{categoryName(p.category)} — {p.treatment}</p>
                <div className="mt-3 flex items-center justify-between gap-2"><StatusBadge size="sm" status={p.status} /><span className="text-2xs text-ink-400">updated {timeAgo(p.lastActivity)}</span></div>
                <JourneyMini className="mt-3" stageIndex={idx} label={`${t(`journey.${p.stage}`)} · stage ${idx + 1} of 14`} />
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ============================== Detail ============================== */
export function AgentPatientDetail() {
  const { id } = useParams()
  const t = useT()
  const money = useMoney()
  const toast = useToast()
  const s = useAgentScope()
  const [noteOpen, setNoteOpen] = useState(false)
  const [consent, setConsent] = useState(false)
  const p = s.patients.find((x) => x.id === id)
  const journey = useMemo(() => (p ? buildJourney(p) : []), [p])
  if (!p) return <Navigate to="/agent/patients" replace />

  const coordinator = STAFF.find((x) => x.id === p.coordinatorId)
  const hospital = s.H(p.hospitalId)
  const recs = s.recommendations.filter((r) => r.patientId === p.id)
  const quotes = s.quotations.filter((q) => q.patientId === p.id)
  const schedule = [
    ...s.appointments.filter((a) => a.patientId === p.id && diffDays(a.date) >= -1).map((a) => ({ id: a.id, icon: Video, date: a.date, title: a.kind, sub: `${s.D(a.doctorId)?.name} · ${a.mode} · ${a.status}` })),
    ...s.mine(s.d.travel).filter((x) => x.patientId === p.id && x.inbound).map((x) => ({ id: x.id, icon: PlaneLanding, date: x.inbound.arrive, title: 'Arrival', sub: `${x.inbound.airline} ${x.inbound.flightNo} → ${x.inbound.to}` })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date))
  const updates = s.updates.filter((u) => u.patientId === p.id).sort((a, b) => new Date(b.date) - new Date(a.date))
  const notes = s.followUps.filter((f) => f.patientId === p.id).sort((a, b) => new Date(b.date) - new Date(a.date))

  const addNote = (v) => {
    const done = !v.nextDate
    actions.add('followUps', {
      id: nextId('followUps', 'FU-'), patientId: p.id, agentId: s.agent.id, coordinatorId: p.coordinatorId, date: new Date().toISOString(), method: v.method,
      purpose: v.summary, notes: v.details, outcome: v.outcome, nextDate: v.nextDate || null, priority: 'Medium', stage: done ? 'Completed' : 'Follow-up Scheduled',
    })
    actions.logActivity(p.id, 'Agent call note', `${v.method} — ${v.summary}`, s.agent.name)
    toast('Note saved', { description: done ? 'Your coordinator can see it' : `Reminder set for ${formatDate(v.nextDate)}` })
    return undefined
  }
  const uploaded = (f) => {
    actions.update('patients', p.id, (x) => ({ documents: [{ id: f.id, name: f.name, size: f.size, type: 'Medical report', uploadedAt: f.uploadedAt, by: 'Agent' }, ...(x.documents ?? [])], consent: true, lastActivity: new Date().toISOString() }))
    actions.logActivity(p.id, 'Document uploaded by agent', f.name, s.agent.name)
    toast(`${f.name} shared with the medical team`)
  }

  return (
    <div className="animate-fade-in space-y-5">
      <Link to="/agent/patients" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500 hover:text-ink-900"><ArrowLeft size={15} className="rtl:rotate-180" /> My patients</Link>

      <Card>
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={p.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-bold text-ink-900">{p.name}</h1><StatusBadge status={p.status} /></div>
            <p className="mt-0.5 text-[13px] text-ink-500">{p.id} · {p.gender}, {p.age} · {countryName(p.country)}</p>
            <p className="mt-2 text-sm text-ink-900">{categoryName(p.category)} — {p.treatment}</p>
          </div>
        </div>
        {coordinator && (
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-canvas/70 px-4 py-3">
            <Avatar name={coordinator.name} size="sm" />
            <div className="min-w-0 flex-1"><p className="text-2xs text-ink-500">Patient coordinator</p><p className="text-[13px] font-semibold text-ink-900">{coordinator.name}</p></div>
            <a href={`tel:${coordinator.phone}`}><Button size="sm" variant="secondary" icon={Phone}>Call</Button></a>
            <Link to="/agent/messages"><Button size="sm" variant="soft" icon={MessageCircle}>Message</Button></Link>
          </div>
        )}
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between"><h2 className="text-[15px] font-semibold text-ink-900">Journey</h2><span className="text-xs text-ink-500">Stage {JOURNEY_STAGES.indexOf(p.stage) + 1} of 14</span></div>
        <JourneyTracker stages={journey} t={t} compact />
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 flex items-center gap-2 text-[15px] font-semibold text-ink-900"><Building2 size={16} className="text-brand-600" />Hospital & quotation</h2>
          {hospital ? <p className="text-sm text-ink-900"><b className="font-semibold">{hospital.name}</b>, {hospital.city}{s.D(p.doctorId) && <span className="text-ink-500"> · {s.D(p.doctorId).name}</span>}</p> : <p className="text-[13px] text-ink-500">Our medical team is shortlisting hospitals.</p>}
          {recs.length > 0 && (
            <ul className="mt-3 space-y-2">{recs.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5"><span className="min-w-0"><span className="block truncate text-[13px] font-semibold text-ink-900">{s.H(r.hospitalId)?.name}</span><span className="text-xs text-ink-500">Est. {money(r.estCost)} · {r.duration}</span></span><StatusBadge size="sm" status={r.status === 'Sent' ? 'Recommendation Sent' : r.status} /></li>
            ))}</ul>
          )}
          {quotes.length > 0 && (
            <ul className="mt-3 space-y-2">{quotes.map((q) => (
              <li key={q.id} className="flex items-center justify-between gap-3 rounded-xl bg-mint-soft px-3 py-2.5"><span className="min-w-0"><span className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-900"><FileText size={13} />{q.id} · {money(quoteTotal(q.breakdown))}</span><span className="text-xs text-ink-500">{q.duration}</span></span><StatusBadge size="sm" status={q.status} /></li>
            ))}</ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Schedule</h2>
          {schedule.length === 0 ? <p className="text-[13px] text-ink-500">Nothing scheduled yet.</p> : (
            <ul className="space-y-3">{schedule.map((x) => (
              <li key={x.id} className="flex items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-brand-700"><x.icon size={16} /></span><span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold text-ink-900">{x.title}</span><span className="block truncate text-xs text-ink-500">{x.sub}</span></span><span className="shrink-0 text-end text-xs"><span className="block font-semibold text-brand-700">{relativeDay(x.date)}</span><span className="text-ink-500">{formatDate(x.date, 'en-GB', { year: undefined })}</span></span></li>
            ))}</ul>
          )}
        </Card>
      </div>

      {updates.length > 0 && (
        <Card>
          <h2 className="mb-4 text-[15px] font-semibold text-ink-900">Treatment updates</h2>
          <Timeline relative={false} items={updates.map((u) => ({ id: u.id, title: u.title, description: u.note, time: u.date, icon: u.type === 'milestone' ? Star : Activity, tone: u.type === 'milestone' ? 'gold' : 'brand' }))} />
        </Card>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold text-ink-900">My notes & follow-ups</h2><Button size="sm" variant="soft" icon={StickyNote} onClick={() => setNoteOpen(true)}>Add note</Button></div>
          {notes.length === 0 ? <p className="text-[13px] text-ink-500">Log your calls with the patient so the coordinator stays in the loop.</p> : (
            <ul className="space-y-2.5">{notes.map((f) => (
              <li key={f.id} className="rounded-xl bg-canvas/70 px-3.5 py-2.5"><div className="flex items-center justify-between gap-2"><p className="text-[13px] font-semibold text-ink-900">{f.purpose}</p><StatusBadge size="sm" status={f.stage} /></div><p className="text-xs text-ink-500">{f.method} · {formatDateTime(f.date)}{f.nextDate && f.stage !== 'Completed' ? ` · next ${formatDate(f.nextDate)}` : ''}</p></li>
            ))}</ul>
          )}
        </Card>
        <Card>
          <h2 className="mb-1 text-[15px] font-semibold text-ink-900">Share medical documents</h2>
          <p className="mb-3 text-xs text-ink-500">{p.documents?.length ?? 0} documents on file. New files go straight to the medical team.</p>
          <Checkbox className="mb-3" checked={consent} onChange={setConsent} label="The patient has agreed to share these reports" description="Required before uploading medical documents." />
          {consent ? <FileUpload compact onUploaded={uploaded} /> : <p className="flex items-center gap-2 rounded-xl border border-dashed border-ink-200 px-4 py-5 text-[13px] text-ink-500"><ShieldCheck size={16} className="text-ink-400" />Tick the consent box to upload.</p>}
        </Card>
      </div>

      <FormModal open={noteOpen} onClose={() => setNoteOpen(false)} title="Add call note" subtitle={`${p.name} · visible to your coordinator`} icon={StickyNote} submitLabel="Save note"
        initial={{ method: 'WhatsApp', outcome: 'Spoke with patient' }}
        fields={[
          { name: 'summary', label: 'Summary', required: true, span: 2, placeholder: 'e.g. Family agreed to the Medina quotation' },
          { name: 'method', label: 'Channel', type: 'select', options: CONTACT_METHODS },
          { name: 'outcome', label: 'Outcome', type: 'select', options: ['Spoke with patient', 'Spoke with family', 'No answer', 'Patient has questions'] },
          { name: 'details', label: 'Details', type: 'textarea' },
          { name: 'nextDate', label: 'Remind me to follow up on', type: 'date', min: dayOffset(0), span: 2, hint: 'Leave empty if no follow-up is needed' },
        ]}
        onSubmit={addNote} />
    </div>
  )
}
