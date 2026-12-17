import { useState } from 'react'
import { Link } from 'react-router-dom'
import { UserPlus, Copy, Share2, Users, Activity, CheckCircle2, TrendingUp, Wallet, Clock, ArrowRight, Video, PlaneLanding, FileText, CalendarClock, Sparkles } from 'lucide-react'
import { useMoney, useT } from '@/i18n'
import { JOURNEY_STAGES } from '@/data/reference'
import { quoteTotal } from '@/data'
import { STAFF } from '@/data/reference'
import { diffDays, relativeDay, formatTime, timeAgo } from '@/lib/dates'
import { Avatar, Button, Card, JourneyMini, StatusBadge, EmptyState, useToast } from '@/components/ui'
import { useAgentScope } from './scope'

export default function AgentDashboard() {
  const t = useT()
  const money = useMoney()
  const toast = useToast()
  const s = useAgentScope()
  const [tourOpen, setTourOpen] = useState(() => {
    try { return window.sessionStorage.getItem('showAgentWelcome') === 'true' } catch { return false }
  })
  const [tourStarted, setTourStarted] = useState(false)
  const [tourStep, setTourStep] = useState(0)
  const [tourClosing, setTourClosing] = useState(false)
  const [tourDirection, setTourDirection] = useState('right')
  const closeTour = () => {
    try { window.sessionStorage.removeItem('showAgentWelcome') } catch {}
    setTourClosing(true)
    window.setTimeout(() => { setTourOpen(false); setTourClosing(false) }, 200)
  }
  const openTour = () => { setTourClosing(false); setTourStarted(true); setTourStep(0); setTourDirection('right'); setTourOpen(true) }
  if (!s.agent) return <Card><EmptyState title="Agent account not found" description="Sign in again from the login screen." /></Card>
  const { agent, metrics: m, patients } = s
  const link = `https://halalmedtour.demo/r/${agent.referralCode}`
  const copy = (text, label) => { navigator.clipboard?.writeText(text).catch(() => {}); toast(`${label} copied`, { description: text }) }

  // Things that need the agent's help with their patients
  const attention = [
    ...s.quotations.filter((q) => q.status === 'Sent to Patient').map((q) => ({ id: q.id, icon: FileText, title: `${s.P(q.patientId)?.name} has a quotation to review`, meta: `${s.H(q.hospitalId)?.name} · ${money(quoteTotal(q.breakdown))}`, to: `/agent/patients/${q.patientId}` })),
    ...s.recommendations.filter((r) => r.status === 'Sent').map((r) => ({ id: r.id, icon: Sparkles, title: `Hospital recommended to ${s.P(r.patientId)?.name}`, meta: `${s.H(r.hospitalId)?.name} — help them decide`, to: `/agent/patients/${r.patientId}` })),
    ...s.followUps.filter((f) => f.stage !== 'Completed' && f.nextDate && diffDays(f.nextDate) <= 0).map((f) => ({ id: f.id, icon: CalendarClock, title: `Follow up with ${s.P(f.patientId)?.name}`, meta: f.purpose, to: '/agent/follow-ups' })),
  ]
  const upcoming = [
    ...s.appointments.filter((a) => diffDays(a.date) >= 0 && a.status !== 'Cancelled').map((a) => ({ id: a.id, icon: Video, date: a.date, title: `${a.kind} — ${s.P(a.patientId)?.name}`, sub: `${s.D(a.doctorId)?.name} · ${a.mode}` })),
    ...s.mine(s.d.travel).filter((x) => x.inbound && diffDays(x.inbound.arrive) >= 0).map((x) => ({ id: x.id, icon: PlaneLanding, date: x.inbound.arrive, title: `${s.P(x.patientId)?.name} arrives`, sub: `${x.inbound.airline} ${x.inbound.flightNo}` })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date)).slice(0, 4)

  const stats = [
    [Users, 'Referred', m.referred12, 'last 12 months'], [Activity, 'Active patients', m.active + m.newEnquiries, 'in progress now'],
    [CheckCircle2, 'Treatment completed', m.completed, 'currently in after-care'], [TrendingUp, 'Conversion', `${m.conversion}%`, 'enquiry to treatment'],
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <style>{`
        @keyframes agent-tour-backdrop-in { from { opacity: 0 } to { opacity: 1 } }
        @keyframes agent-tour-backdrop-out { from { opacity: 1 } to { opacity: 0 } }
        @keyframes agent-tour-panel-in { from { opacity: 0; transform: translateY(8px) scale(.95) } to { opacity: 1; transform: translateY(0) scale(1) } }
        @keyframes agent-tour-panel-out { from { opacity: 1; transform: translateY(0) scale(1) } to { opacity: 0; transform: translateY(8px) scale(.95) } }
        @keyframes agent-tour-step-right { from { opacity: 0; transform: translateX(18px) } to { opacity: 1; transform: translateX(0) } }
        @keyframes agent-tour-step-left { from { opacity: 0; transform: translateX(-18px) } to { opacity: 1; transform: translateX(0) } }
        @keyframes agent-tour-icon-bounce { 0%, 100% { transform: translateY(0) } 35% { transform: translateY(-7px) } 65% { transform: translateY(2px) } }
        .agent-tour-backdrop { animation: agent-tour-backdrop-in 200ms ease-out both }
        .agent-tour-backdrop.is-closing { animation: agent-tour-backdrop-out 200ms ease-in both }
        .agent-tour-panel { animation: agent-tour-panel-in 300ms ease-out both }
        .agent-tour-panel.is-closing { animation: agent-tour-panel-out 200ms ease-in both }
        .agent-tour-step-right { animation: agent-tour-step-right 250ms ease-out both }
        .agent-tour-step-left { animation: agent-tour-step-left 250ms ease-out both }
        .agent-tour-icon-bounce { animation: agent-tour-icon-bounce 650ms ease-out both }
        .agent-tour button { transition: transform 120ms ease-out }
        .agent-tour button:active { transform: scale(.97) }
        @media (prefers-reduced-motion: reduce) {
          .agent-tour-backdrop, .agent-tour-backdrop.is-closing, .agent-tour-panel, .agent-tour-panel.is-closing,
          .agent-tour-step-right, .agent-tour-step-left, .agent-tour-icon-bounce { animation: none !important }
          .agent-tour button, .agent-tour .transition-all { transition: none !important }
        }
      `}</style>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[22px] font-bold text-ink-900 sm:text-2xl">{t('portal.welcome', { name: agent.name.split(' ')[0] })}</h1>
          <p className="mt-1 text-sm text-ink-500">{agent.company} · {patients.length} patients with us right now</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="soft" onClick={openTour}>Take tour</Button>
          <Link to="/agent/new-enquiry"><Button icon={UserPlus}>Add patient enquiry</Button></Link>
        </div>
      </div>

      {/* Referral code */}
      <Card padded={false} className="overflow-hidden">
        <div className="girih relative bg-forest-900 px-5 py-5 text-white sm:px-6">
          <div className="absolute inset-0 bg-gradient-to-r from-forest-900 via-forest-900/90 to-forest-900/60" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-white/60">Your referral code</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wider text-gold-300">{agent.referralCode}</p>
              <p className="mt-1 text-xs text-white/60">Patients who register with this code are linked to you automatically.</p>
            </div>
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" icon={Copy} className="text-white hover:bg-white/10" onClick={() => copy(agent.referralCode, 'Referral code')}>Copy code</Button>
              <Button variant="gold" size="sm" icon={Share2} onClick={() => copy(link, 'Referral link')}>Share link</Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([Icon, label, value, hint]) => (
          <Card key={label} className="!p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-ink-500"><Icon size={14} className="text-brand-600" />{label}</p>
            <p className="tabular mt-1.5 text-2xl font-bold text-ink-900">{value}</p>
            <p className="text-2xs text-ink-400">{hint}</p>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card padded={false}>
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h2 className="text-[15px] font-semibold text-ink-900">My patients</h2>
            <Link to="/agent/patients" className="text-[13px] font-semibold text-brand-700 hover:underline">View all</Link>
          </div>
          {patients.length === 0 ? <EmptyState icon={Users} title="No patients yet" description="Add your first patient enquiry — our team replies within a few hours." /> : (
            <ul className="divide-y divide-line">
              {patients.slice(0, 6).map((p) => (
                <li key={p.id}>
                  <Link to={`/agent/patients/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-mint-soft">
                    <Avatar name={p.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2"><p className="truncate text-sm font-semibold text-ink-900">{p.name}</p><StatusBadge size="sm" status={p.status} /></div>
                      <p className="truncate text-xs text-ink-500">{p.treatment}</p>
                      <JourneyMini className="mt-2" stageIndex={JOURNEY_STAGES.indexOf(p.stage)} label={`${t(`journey.${p.stage}`)} · updated ${timeAgo(p.lastActivity)}`} />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Needs your help</h2>
            {attention.length === 0 ? <p className="text-[13px] text-ink-500">Nothing right now — your patients are on track.</p> : (
              <ul className="space-y-2">
                {attention.slice(0, 4).map((x) => (
                  <li key={x.id}>
                    <Link to={x.to} className="flex items-start gap-3 rounded-xl bg-gold-50/70 px-3 py-2.5 ring-1 ring-gold-300/40 hover:bg-gold-50">
                      <x.icon size={16} className="mt-0.5 shrink-0 text-gold-700" />
                      <span className="min-w-0"><span className="block text-[13px] font-semibold text-ink-900">{x.title}</span><span className="block truncate text-xs text-ink-500">{x.meta}</span></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Coming up</h2>
            {upcoming.length === 0 ? <p className="text-[13px] text-ink-500">No consultations or arrivals scheduled.</p> : (
              <ul className="space-y-3">
                {upcoming.map((u) => (
                  <li key={u.id} className="flex items-center gap-3">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-brand-700"><u.icon size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{u.title}</span><span className="block truncate text-xs text-ink-500">{u.sub}</span></span>
                    <span className="shrink-0 text-end text-xs"><span className="block font-semibold text-brand-700">{relativeDay(u.date)}</span><span className="tabular text-ink-500">{formatTime(u.date)}</span></span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <div className="mb-3 flex items-center justify-between"><h2 className="text-[15px] font-semibold text-ink-900">Commission</h2><Link to="/agent/commissions" className="text-[13px] font-semibold text-brand-700 hover:underline">Details</Link></div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[[Wallet, 'Earned', m.earned], [Clock, 'Pending', m.pending], [CheckCircle2, 'Paid', m.paid]].map(([Icon, label, v]) => (
                <div key={label} className="rounded-xl bg-canvas/70 px-2 py-3"><Icon size={14} className="mx-auto text-brand-600" /><p className="tabular mt-1 text-[15px] font-bold text-ink-900">{money(v)}</p><p className="text-2xs text-ink-500">{label}</p></div>
              ))}
            </div>
          </Card>
          <Card className="!p-4">
            <p className="text-xs text-ink-500">Your coordinator</p>
            {(() => { const c = STAFF.find((x) => x.id === 'ST-02'); return (
              <div className="mt-2 flex items-center gap-3"><Avatar name={c.name} /><div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink-900">{c.name}</p><p className="text-xs text-ink-500">{c.languages.join(', ')}</p></div><Link to="/agent/messages"><Button size="sm" variant="soft" iconRight={ArrowRight}>Message</Button></Link></div>
            ) })()}
          </Card>
        </div>
      </div>
      {tourOpen && (
        <div className={`agent-tour agent-tour-backdrop fixed inset-0 z-50 flex items-center justify-center bg-[#0a3326]/65 p-4 ${tourClosing ? 'is-closing' : ''}`} onKeyDown={(event) => { if (event.key === 'Escape') closeTour() }} onClick={(event) => { if (event.target === event.currentTarget) closeTour() }}>
          <section role="dialog" aria-modal="true" aria-labelledby="agent-tour-title" tabIndex={-1} autoFocus className={`agent-tour-panel relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl sm:p-8 ${tourClosing ? 'is-closing' : ''}`}>
            <button type="button" aria-label="Close tour" onClick={closeTour} className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-mint-soft hover:text-ink-900">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5" aria-hidden="true"><path d="m18 6-12 12M6 6l12 12" strokeLinecap="round" /></svg>
            </button>
            {!tourStarted ? (
              <div className="pt-4 text-center">
                <div className="agent-tour-icon-bounce mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-[#0a3326]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-7 w-7" aria-hidden="true"><path d="M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z" strokeLinejoin="round" /></svg></div>
                <h2 id="agent-tour-title" className="text-xl font-bold text-[#0a3326]">Welcome to Halal Medical Tourism</h2>
                <p className="mt-2 text-sm text-ink-500">Let's show you around. It takes less than a minute.</p>
                <div className="mt-7 flex justify-center gap-3"><Button variant="soft" onClick={closeTour}>Skip</Button><Button onClick={() => { setTourStarted(true); setTourStep(0) }}>Start tour</Button></div>
              </div>
            ) : (() => {
              const steps = [
                { title: 'Add your patients', text: 'Register a patient and their treatment needs', icon: <><circle cx="9" cy="8" r="3" /><path d="M3.5 19a5.5 5.5 0 0 1 11 0M19 8v6m-3-3h6" strokeLinecap="round" /></> },
                { title: 'Send an enquiry', text: 'Share reports and request hospital quotes', icon: <><path d="M4 5.5h16v13H4z" strokeLinejoin="round" /><path d="m4.5 7 7.5 6 7.5-6M8 3v5m8-5v5" strokeLinecap="round" strokeLinejoin="round" /></> },
                { title: 'Track the journey', text: 'Follow each patient from enquiry to return home', icon: <><circle cx="12" cy="12" r="9" /><path d="M7 12h10m-4-4 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" /></> },
              ]
              const step = steps[tourStep]
              return <div key={tourStep} className={`agent-tour-step-${tourDirection} pt-4 text-center`}>
                <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-[#0a3326]"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-7 w-7" aria-hidden="true">{step.icon}</svg></div>
                <h2 id="agent-tour-title" className="text-xl font-bold text-[#0a3326]">{step.title}</h2>
                <p className="mt-2 text-sm text-ink-500">{step.text}</p>
                <div className="mt-6 flex justify-center gap-2" aria-label={`Step ${tourStep + 1} of ${steps.length}`}>{steps.map((_, index) => <span key={index} className={`h-2 rounded-full transition-all duration-300 ease-out ${index === tourStep ? 'w-6 bg-[#bfa66a]' : 'w-2 bg-emerald-100'}`} />)}</div>
                <div className="mt-7 flex items-center justify-between gap-3"><Button variant="soft" disabled={tourStep === 0} onClick={() => { setTourDirection('left'); setTourStep((current) => Math.max(0, current - 1)) }}>Back</Button><Button onClick={() => { if (tourStep === steps.length - 1) closeTour(); else { setTourDirection('right'); setTourStep((current) => current + 1) } }}>{tourStep === steps.length - 1 ? 'Done' : 'Next'}</Button></div>
              </div>
            })()}
          </section>
        </div>
      )}
    </div>
  )
}
