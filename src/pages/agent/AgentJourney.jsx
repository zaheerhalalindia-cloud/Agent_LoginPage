import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Sparkles, Video, FileText, Activity, MapPin, Star, ChevronDown, BellRing, BedDouble } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useMoney } from '@/i18n'
import { QUOTE_LINES, quoteTotal } from '@/data'
import { coverStyle, hospitalInitials } from '@/lib/hospitals'
import { formatDate, formatTime, relativeDay, diffDays, timeAgo } from '@/lib/dates'
import { Avatar, Button, Card, EmptyState, PillTabs, StatusBadge, useToast } from '@/components/ui'
import { useAgentScope } from './scope'

export const AgentHeader = ({ title, description, action }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-[22px] font-bold text-ink-900 sm:text-2xl">{title}</h1>{description && <p className="mt-1 text-sm text-ink-500">{description}</p>}</div>
    {action}
  </div>
)

const PatientLine = ({ p }) => (
  <Link to={`/agent/patients/${p?.id}`} className="flex items-center gap-2.5 hover:text-brand-700">
    <Avatar name={p?.name} size="xs" /><span className="truncate text-[13px] font-semibold text-ink-900">{p?.name}</span>
  </Link>
)

/** Sends a polite nudge to the patient (demo: logs activity + toast). */
const useRemind = () => {
  const toast = useToast()
  return (p, what, agentName) => {
    actions.logActivity(p.id, 'Agent sent a reminder', what, agentName)
    toast(`Reminder sent to ${p.name}`, { description: `${what} — via WhatsApp` })
  }
}

/* ============================== Recommendations ============================== */
export function AgentRecommendations() {
  const s = useAgentScope()
  const money = useMoney()
  const remind = useRemind()
  const list = [...s.recommendations].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Hospital recommendations" description="Hospitals our medical team recommended for your patients. Help them decide — the final choice is theirs." />
      {list.length === 0 ? <Card><EmptyState icon={Sparkles} title="No recommendations yet" description="They appear once our team reviews your patients’ reports." /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {list.map((r) => {
            const h = s.H(r.hospitalId)
            const p = s.P(r.patientId)
            return (
              <Card key={r.id} padded={false} className="overflow-hidden">
                <div className="flex items-center gap-3 p-4">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-sm font-bold text-white" style={coverStyle(h?.hue)}>{hospitalInitials(h?.name)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink-900">{h?.name}</p>
                    <p className="flex items-center gap-3 text-xs text-ink-500"><span className="inline-flex items-center gap-1"><MapPin size={11} />{h?.city}</span><span className="inline-flex items-center gap-1"><Star size={11} className="fill-gold-500 text-gold-500" />{h?.rating}</span></p>
                  </div>
                  <StatusBadge size="sm" status={r.status === 'Sent' ? 'Recommendation Sent' : r.status} />
                </div>
                <div className="grid grid-cols-3 gap-px border-y border-line bg-line text-center">
                  {[['Patient', <PatientLine key="p" p={p} />], ['Estimated cost', money(r.estCost)], ['Duration', r.duration]].map(([k, v]) => (
                    <div key={k} className="flex flex-col items-center justify-center bg-white px-2 py-2.5"><p className="text-2xs text-ink-500">{k}</p><div className="mt-0.5 text-[13px] font-semibold text-ink-900">{v}</div></div>
                  ))}
                </div>
                <div className="p-4">
                  <p className="text-[13px] leading-relaxed text-ink-700">{r.notes}</p>
                  <p className="mt-2 text-xs text-ink-500">Doctor: {s.D(r.doctorId)?.name ?? '—'}</p>
                  {r.status === 'Sent' && <Button className="mt-3" size="sm" variant="soft" icon={BellRing} onClick={() => remind(p, `Please review the ${h?.name} recommendation`, s.agent.name)}>Remind patient</Button>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ============================== Consultations ============================== */
export function AgentConsultations() {
  const s = useAgentScope()
  const [tab, setTab] = useState('upcoming')
  const list = s.appointments.filter((a) => (tab === 'upcoming' ? diffDays(a.date) >= 0 && a.status !== 'Cancelled' : diffDays(a.date) < 0 || a.status === 'Completed'))
    .sort((a, b) => (tab === 'upcoming' ? new Date(a.date) - new Date(b.date) : new Date(b.date) - new Date(a.date)))
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Consultations" description="Doctor consultations and hospital visits for your patients." />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'upcoming', label: 'Upcoming', count: s.appointments.filter((a) => diffDays(a.date) >= 0 && a.status !== 'Cancelled').length }, { value: 'past', label: 'Past' }]} />
      {list.length === 0 ? <Card><EmptyState icon={Video} title={tab === 'upcoming' ? 'Nothing scheduled' : 'No past consultations'} description="Our coordinators schedule consultations once a hospital is shortlisted." /></Card> : (
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-line">
            {list.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-4 px-4 py-3.5 sm:px-5">
                <div className="w-20 shrink-0"><p className="text-xs font-semibold text-brand-700">{relativeDay(a.date)}</p><p className="tabular text-sm font-bold text-ink-900">{formatTime(a.date)}</p></div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-semibold text-ink-900">{a.kind} <span className="font-normal text-ink-500">· {a.mode}</span></p>
                  <p className="truncate text-xs text-ink-500">{s.D(a.doctorId)?.name} · {s.H(a.hospitalId)?.name}</p>
                  <div className="mt-1.5"><PatientLine p={s.P(a.patientId)} /></div>
                </div>
                <StatusBadge size="sm" status={a.status} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  )
}

/* ============================== Quotations ============================== */
export function AgentQuotations() {
  const s = useAgentScope()
  const money = useMoney()
  const remind = useRemind()
  const [open, setOpen] = useState(null)
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Quotations" description="Treatment quotations shared with your patients. Patients approve them in their own portal." />
      {s.quotations.length === 0 ? <Card><EmptyState icon={FileText} title="No quotations yet" description="Hospitals send quotations after a consultation." /></Card> : (
        <div className="space-y-3">
          {s.quotations.map((q) => {
            const isOpen = open === q.id
            const p = s.P(q.patientId)
            return (
              <Card key={q.id} padded={false} className="overflow-hidden">
                <button type="button" onClick={() => setOpen(isOpen ? null : q.id)} className="flex w-full flex-wrap items-center gap-3 px-4 py-4 text-start sm:px-5" aria-expanded={isOpen}>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-mint text-brand-700"><FileText size={18} /></span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-ink-900">{p?.name} · {q.treatment}</span><span className="block truncate text-xs text-ink-500">{s.H(q.hospitalId)?.name} · {q.duration}</span></span>
                  <span className="tabular text-base font-bold text-ink-900">{money(quoteTotal(q.breakdown))}</span>
                  <StatusBadge size="sm" status={q.status} />
                  <ChevronDown size={17} className={cn('text-ink-400 transition-transform', isOpen && 'rotate-180')} />
                </button>
                {isOpen && (
                  <div className="border-t border-line px-4 py-4 sm:px-5">
                    <table className="w-full max-w-md text-[13px]"><tbody>
                      {QUOTE_LINES.filter(([k]) => q.breakdown[k]).map(([k, label]) => <tr key={k} className="border-b border-line/70"><td className="py-2 text-ink-700">{label}</td><td className="tabular py-2 text-end text-ink-900">{money(q.breakdown[k])}</td></tr>)}
                    </tbody></table>
                    {q.validUntil && <p className="mt-3 text-xs text-ink-500">Valid until {formatDate(q.validUntil)}</p>}
                    {q.status === 'Sent to Patient' && <Button className="mt-3" size="sm" variant="soft" icon={BellRing} onClick={() => remind(p, `Quotation ${q.id} is waiting for a decision`, s.agent.name)}>Remind patient to decide</Button>}
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

/* ============================== Admission & treatment ============================== */
export function AgentTreatment() {
  const s = useAgentScope()
  const inCare = s.patients.filter((p) => ['Approval', 'Travel', 'Arrival', 'Admission', 'Treatment', 'Discharge', 'Return'].includes(p.stage))
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Admission & treatment" description="Where your patients are in hospital, and the latest updates from the treating team." />
      {inCare.length === 0 ? <Card><EmptyState icon={BedDouble} title="No patients in treatment" description="Patients appear here once their treatment is approved." /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {inCare.map((p) => {
            const adm = s.admissions.find((a) => a.patientId === p.id && a.status !== 'Cancelled')
            const last = s.updates.filter((u) => u.patientId === p.id).sort((a, b) => new Date(b.date) - new Date(a.date))[0]
            return (
              <Link key={p.id} to={`/agent/patients/${p.id}`} className="rounded-2xl border border-line/80 bg-white p-4 shadow-card transition hover:border-brand-300">
                <div className="flex items-center gap-3"><Avatar name={p.name} /><div className="min-w-0 flex-1"><p className="truncate font-semibold text-ink-900">{p.name}</p><p className="truncate text-xs text-ink-500">{p.treatment}</p></div><StatusBadge size="sm" status={p.status} /></div>
                <div className="mt-3 grid grid-cols-2 gap-2 text-[13px]">
                  <div className="rounded-xl bg-canvas/70 px-3 py-2"><p className="text-2xs text-ink-500">Hospital</p><p className="truncate font-semibold text-ink-900">{s.H(p.hospitalId)?.name ?? '—'}</p></div>
                  <div className="rounded-xl bg-canvas/70 px-3 py-2"><p className="text-2xs text-ink-500">Admission</p><p className="font-semibold text-ink-900">{adm ? `${adm.status} · ${formatDate(adm.admitDate, 'en-GB', { year: undefined })}` : 'Not yet'}</p></div>
                </div>
                {last && <p className="mt-3 flex items-start gap-2 text-xs text-ink-700"><Activity size={13} className="mt-0.5 shrink-0 text-brand-600" /><span><b className="font-semibold">{last.title}</b> · {timeAgo(last.date)}</span></p>}
              </Link>
            )
          })}
        </div>
      )}
    </div>
  )
}
