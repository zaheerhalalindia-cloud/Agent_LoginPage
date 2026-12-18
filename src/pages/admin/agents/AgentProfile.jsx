import { useMemo, useRef, useState, useEffect } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Phone, Mail, Copy, Pencil, BadgePercent, ShieldCheck, Ban, RotateCcw, Users, UserPlus, Activity, CheckCircle2, TrendingUp,
  Wallet, Clock, BadgeCheck, FileText, Upload, Send, CalendarClock, Languages,
} from 'lucide-react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { cn } from '@/lib/cn'
import { useStore, actions, getState, nextId } from '@/store/store'
import { useMoney } from '@/i18n'
import { JOURNEY_STAGES, countryName, categoryName } from '@/data/reference'
import { formatDate, timeAgo, relativeDay, diffDays } from '@/lib/dates'
import { agentMetrics, agentMonthly, commissionLabel } from '@/lib/agents'
import { AXIS, GRID, SERIES, ChartTooltip, ChartLegend } from '@/components/charts/ChartKit'
import { Avatar, Badge, Button, Card, CountryChip, PriorityBadge, Select, StatusBadge, Tabs, Timeline, useConfirm, useToast } from '@/components/ui'
import { AgentFormModal, CommissionRuleModal } from '@/components/agents/AgentForm'
import { approveCommission, rejectCommission, PayCommissionModal } from '@/components/agents/CommissionActions'
import { ScheduleFollowUpModal } from '@/components/patients/PatientModals'
import { TabSection, EmptyTab, KV } from '../case/kit'

const TABS = [['overview', 'Overview'], ['patients', 'Patients'], ['follow-ups', 'Follow-ups'], ['performance', 'Performance'], ['commissions', 'Commissions'], ['documents', 'Documents'], ['communication', 'Communication'], ['activity', 'Activity']]
const selectData = (s) => s.data

export default function AgentProfile() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const d = useStore(selectData)
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const a = d.agents.find((x) => x.id === id)
  const m = useMemo(() => (a ? agentMetrics(a, d) : null), [a, d])
  const monthly = useMemo(() => (a ? agentMonthly(a, d.monthlyTrend) : []), [a, d.monthlyTrend])
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview'
  const [editOpen, setEditOpen] = useState(false)
  const [ruleOpen, setRuleOpen] = useState(false)
  const [payFor, setPayFor] = useState(null)
  const [followFor, setFollowFor] = useState(null)
  const [msg, setMsg] = useState('')
  const endRef = useRef(null)

  const conv = d.conversations.find((c) => c.kind === 'agent' && c.refId === id)
  const messages = useMemo(() => (conv ? d.messages.filter((x) => x.conversationId === conv.id).sort((x, y) => new Date(x.time) - new Date(y.time)) : []), [d.messages, conv])
  useEffect(() => { if (tab === 'communication') endRef.current?.scrollIntoView({ block: 'nearest' }) }, [messages.length, tab])

  if (!a) return <Navigate to="/admin/agents" replace />
  const goTab = (v) => { const n = new URLSearchParams(params); if (v === 'overview') n.delete('tab'); else n.set('tab', v); setParams(n, { replace: true }) }
  const P = (pid) => d.patients.find((p) => p.id === pid)
  const followUps = d.followUps.filter((f) => f.agentId === id || m.patients.some((p) => p.id === f.patientId)).sort((x, y) => new Date(y.date) - new Date(x.date))
  const activity = d.activities.filter((x) => m.patients.some((p) => p.id === x.patientId)).sort((x, y) => new Date(y.time) - new Date(x.time))

  const setStatus = async (status) => {
    if (status === 'Suspended' && !(await confirm({ title: `Suspend ${a.name}?`, message: 'The agent can no longer refer patients or see case updates.', confirmLabel: 'Suspend agent', tone: 'danger' }))) return
    actions.update('agents', a.id, { status, ...(status === 'Active' ? { verification: 'Verified', agreement: 'Signed' } : {}) })
    toast(status === 'Active' ? `${a.name} verified and activated` : `${a.name} suspended`, { type: status === 'Active' ? 'success' : 'warning' })
  }
  const send = () => {
    if (!msg.trim()) return
    let cid = conv?.id
    if (!cid) { cid = nextId('conversations', 'CV-'); actions.add('conversations', { id: cid, kind: 'agent', refId: a.id, title: a.name, unread: 0, channel: 'WhatsApp' }) }
    actions.add('messages', { id: `M-${Date.now()}`, conversationId: cid, from: 'me', author: getState().session?.name, text: msg.trim(), time: new Date().toISOString() }, { prepend: false })
    setMsg('')
    toast('Message sent', { description: 'Demo — no real WhatsApp message' })
  }

  const docs = [
    ['Trade licence / company registration', a.verification === 'Verified' ? 'Verified' : 'Pending'],
    ['Passport / national ID', a.verification === 'Verified' ? 'Verified' : 'Pending'],
    ['Agency agreement', a.agreement === 'Signed' ? 'Signed' : a.agreement === 'Expired' ? 'Expired' : 'Sent'],
    ['Bank account details', a.verification === 'Verified' ? 'Verified' : 'Pending'],
    ['Data protection & patient consent undertaking', a.agreement === 'Signed' ? 'Signed' : 'Pending'],
  ]

  const kpis = [
    [Users, 'Referred (12 mo)', m.referred12], [UserPlus, 'New enquiries', m.newEnquiries], [Activity, 'Active', m.active], [CheckCircle2, 'Completed', m.completed],
    [TrendingUp, 'Conversion', `${m.conversion}%`], [Wallet, 'Earned', money(m.earned)], [Clock, 'Pending', money(m.pending)], [BadgeCheck, 'Paid', money(m.paid)],
  ]

  return (
    <div className="animate-fade-in space-y-6">
      <Link to="/admin/agents" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500 hover:text-ink-900"><ArrowLeft size={15} className="rtl:rotate-180" /> Agents</Link>

      <Card padded={false}>
        <div className="flex flex-wrap items-start gap-5 p-5 sm:p-6">
          <Avatar name={a.name} size="xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-ink-900">{a.name}</h1>
              <StatusBadge status={a.status} />
              {a.verification === 'Verified' ? <Badge tone="success"><ShieldCheck size={11} className="me-0.5 inline" />Verified</Badge> : <Badge tone="warning">{a.verification}</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-500">{a.company} · agent since {formatDate(a.joined)}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-700">
              <CountryChip code={a.country} name={`${a.city}, ${countryName(a.country)}`} />
              <a href={`tel:${a.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand-700"><Phone size={14} className="text-ink-400" />{a.phone}</a>
              <a href={`mailto:${a.email}`} className="inline-flex items-center gap-1.5 hover:text-brand-700"><Mail size={14} className="text-ink-400" />{a.email}</a>
              <span className="inline-flex items-center gap-1.5 text-ink-500"><Languages size={14} />{a.languages.join(', ')}</span>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => { navigator.clipboard?.writeText(a.referralCode).catch(() => {}); toast('Referral code copied', { description: a.referralCode }) }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-forest-900 px-2.5 py-1 text-xs font-semibold tracking-wide text-gold-300 hover:bg-forest-800">
                {a.referralCode} <Copy size={12} />
              </button>
              <button type="button" onClick={() => setRuleOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg bg-gold-50 px-2.5 py-1 text-xs font-medium text-gold-700 ring-1 ring-gold-300/60 hover:bg-gold-100">
                <BadgePercent size={12} />{commissionLabel(a.commission)}
              </button>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
            {a.status === 'Active' ? <Button variant="danger-soft" icon={Ban} onClick={() => setStatus('Suspended')}>Suspend</Button>
              : <Button icon={a.status === 'Suspended' ? RotateCcw : ShieldCheck} onClick={() => setStatus('Active')}>{a.status === 'Suspended' ? 'Reactivate' : 'Verify & activate'}</Button>}
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-line sm:grid-cols-4 xl:grid-cols-8">
          {kpis.map(([Icon, label, value], i) => (
            <div key={label} className={cn('px-4 py-3.5', i % 2 && 'border-s border-line', i >= 2 && 'border-t border-line sm:border-t-0', i % 4 && 'sm:border-s', i >= 4 && 'sm:border-t xl:border-t-0', i === 4 && 'xl:border-s')}>
              <p className="flex items-center gap-1.5 text-2xs text-ink-500"><Icon size={12} />{label}</p>
              <p className="tabular mt-1 text-lg font-bold text-ink-900">{value}</p>
            </div>
          ))}
        </div>
      </Card>

      <div>
        <div className="sticky top-16 z-20 -mx-4 bg-canvas/95 px-4 pt-1 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="hidden md:block"><Tabs value={tab} onChange={goTab} tabs={TABS.map(([value, label]) => ({ value, label, count: { patients: m.patients.length, 'follow-ups': followUps.filter((f) => f.stage !== 'Completed').length || undefined, commissions: m.commissions.length }[value] }))} /></div>
          <div className="pb-3 md:hidden"><Select value={tab} onChange={(e) => goTab(e.target.value)} options={TABS.map(([value, label]) => ({ value, label }))} /></div>
        </div>
        <div className="pt-5" key={tab}>
          {tab === 'overview' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
              <TabSection title="Current patients" action={<Button size="sm" variant="ghost" onClick={() => goTab('patients')}>View all</Button>}>
                {m.patients.length === 0 ? <p className="text-[13px] text-ink-500">No patients referred yet.</p> : (
                  <ul className="divide-y divide-line">{m.patients.slice(0, 5).map((p) => (
                    <li key={p.id}><Link to={`/admin/cases/${p.id}`} className="flex items-center gap-3 py-2.5 hover:bg-mint-soft"><Avatar name={p.name} size="sm" /><span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{p.name}</span><span className="block truncate text-xs text-ink-500">{p.treatment}</span></span><StatusBadge size="sm" status={p.status} /></Link></li>
                  ))}</ul>
                )}
              </TabSection>
              <TabSection title="Agreement">
                <KV cols={2} rows={[['Commission', commissionLabel(a.commission)], ['Agreement', a.agreement], ['Verification', a.verification], ['Joined', formatDate(a.joined)], ['Revenue (12 mo)', money(m.revenue12)], ['Converted (12 mo)', m.converted12]]} />
                {a.commission.note && <p className="mt-4 rounded-lg bg-canvas p-3 text-xs text-ink-700">{a.commission.note}</p>}
              </TabSection>
            </div>
          )}

          {tab === 'patients' && (m.patients.length === 0 ? <EmptyTab icon={Users} title="No patients yet" description="Patients this agent refers appear here." /> : (
            <TabSection padded={false}>
              <ul className="divide-y divide-line">{m.patients.map((p) => (
                <li key={p.id}>
                  <Link to={`/admin/cases/${p.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-mint-soft">
                    <Avatar name={p.name} size="sm" />
                    <div className="w-52 min-w-0"><p className="truncate text-sm font-semibold text-ink-900">{p.name}</p><p className="text-xs text-ink-500">{p.id} · {countryName(p.country)}</p></div>
                    <p className="min-w-0 flex-1 truncate text-[13px] text-ink-700">{categoryName(p.category)} — {p.treatment}</p>
                    <span className="text-xs text-ink-500">Stage {JOURNEY_STAGES.indexOf(p.stage) + 1}/14</span>
                    <StatusBadge size="sm" status={p.status} /><PriorityBadge priority={p.priority} />
                  </Link>
                </li>
              ))}</ul>
            </TabSection>
          ))}

          {tab === 'follow-ups' && (
            <div className="space-y-4">
              {m.patients.length > 0 && (
                <div className="flex justify-end"><Select size="sm" wrapperClassName="w-64" value="" placeholder="Schedule follow-up for…" options={m.patients.map((p) => ({ value: p.id, label: p.name }))} onChange={(e) => setFollowFor(P(e.target.value))} /></div>
              )}
              {followUps.length === 0 ? <EmptyTab icon={CalendarClock} title="No follow-ups" description="Calls and messages about this agent's patients appear here." /> : (
                <TabSection padded={false}>
                  <ul className="divide-y divide-line">{followUps.map((f) => {
                    const overdue = f.stage !== 'Completed' && f.nextDate && diffDays(f.nextDate) < 0
                    return (
                      <li key={f.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                        <div className="w-24 shrink-0"><p className={cn('text-xs font-semibold', overdue ? 'text-rose-700' : 'text-brand-700')}>{overdue ? 'Overdue' : relativeDay(f.date)}</p><p className="text-2xs text-ink-500">{f.method}</p></div>
                        <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-ink-900">{f.purpose}</p><p className="text-xs text-ink-500">{P(f.patientId)?.name}{f.outcome ? ` · ${f.outcome}` : ''}</p></div>
                        <PriorityBadge priority={f.priority} /><StatusBadge size="sm" status={f.stage} />
                      </li>
                    )
                  })}</ul>
                </TabSection>
              )}
            </div>
          )}

          {tab === 'performance' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
              <TabSection title="Referrals by month" subtitle="Last 6 months">
                <ChartLegend className="mb-3" items={[{ label: 'Referred', color: SERIES[1] }, { label: 'Converted', color: SERIES[0] }]} />
                <div className="h-64">
                  <ResponsiveContainer>
                    <BarChart data={monthly} margin={{ top: 8, right: 8, left: -22, bottom: 0 }} barGap={2}>
                      <CartesianGrid {...GRID} /><XAxis dataKey="month" {...AXIS} /><YAxis {...AXIS} allowDecimals={false} />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(15,117,86,0.06)' }} />
                      <Bar isAnimationActive={false} dataKey="referred" name="Referred" fill={SERIES[1]} radius={[4, 4, 0, 0]} maxBarSize={20} />
                      <Bar isAnimationActive={false} dataKey="converted" name="Converted" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={20} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </TabSection>
              <TabSection title="How this agent compares">
                {(() => {
                  const ranked = d.agents.map((x) => ({ x, mm: agentMetrics(x, d) })).sort((p, q) => q.mm.referred12 - p.mm.referred12)
                  const rank = ranked.findIndex((r) => r.x.id === a.id) + 1
                  const avgConv = Math.round(ranked.reduce((s, r) => s + r.mm.conversion, 0) / ranked.length)
                  return <KV cols={2} rows={[['Rank by referrals', `${rank} of ${ranked.length}`], ['Conversion', `${m.conversion}% (avg ${avgConv}%)`], ['Revenue (12 mo)', money(m.revenue12)], ['Avg. case value', money(m.converted12 ? Math.round(m.revenue12 / m.converted12) : 0)]]} />
                })()}
              </TabSection>
            </div>
          )}

          {tab === 'commissions' && (m.commissions.length === 0 ? <EmptyTab icon={Wallet} title="No commission records" description="Commissions are created when a referred patient's treatment is confirmed." /> : (
            <TabSection padded={false} title="Commission records" subtitle="Approved and paid records are locked and cannot be edited by the agent." action={<Link to="/admin/commissions" className="text-[13px] font-semibold text-brand-700 hover:underline">All commissions</Link>}>
              <ul className="divide-y divide-line border-t border-line">{m.commissions.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                  <div className="w-24"><p className="tabular text-[13px] font-semibold text-ink-900">{c.id}</p><p className="text-2xs text-ink-500">{formatDate(c.date)}</p></div>
                  <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold text-ink-900">{P(c.patientId)?.name}</p><p className="text-xs text-ink-500">{c.basis}{c.paidOn ? ` · paid ${formatDate(c.paidOn)}` : ''}</p></div>
                  <span className="tabular font-bold text-ink-900">{money(c.amount)}</span>
                  <StatusBadge size="sm" status={c.status} />
                  {c.status === 'Pending' && <Button size="xs" onClick={() => approveCommission(c, toast, money)}>Approve</Button>}
                  {c.status === 'Pending' && <Button size="xs" variant="ghost" onClick={() => rejectCommission(c, toast)}>Reject</Button>}
                  {c.status === 'Approved' && <Button size="xs" variant="gold" onClick={() => setPayFor(c)}>Mark paid</Button>}
                </li>
              ))}</ul>
            </TabSection>
          ))}

          {tab === 'documents' && (
            <TabSection title="Verification documents" action={<Button size="sm" variant="secondary" icon={Upload} onClick={() => toast('Document uploaded', { description: 'Demo — no real file stored' })}>Upload</Button>} padded={false}>
              <ul className="divide-y divide-line border-t border-line">{docs.map(([name, st]) => (
                <li key={name} className="flex items-center gap-3 px-5 py-3">
                  <span className="grid h-9 w-9 place-items-center rounded-lg bg-mint text-brand-700"><FileText size={16} /></span>
                  <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink-900">{name}</span>
                  <StatusBadge size="sm" status={st} />
                </li>
              ))}</ul>
              {a.verification !== 'Verified' && <div className="border-t border-line p-4"><Button icon={ShieldCheck} onClick={() => setStatus('Active')}>Mark documents verified</Button></div>}
            </TabSection>
          )}

          {tab === 'communication' && (
            <Card padded={false} className="flex h-[480px] flex-col overflow-hidden">
              <div className="scroll-thin flex-1 space-y-3 overflow-y-auto bg-canvas/60 px-5 py-4">
                {messages.length === 0 && <p className="py-10 text-center text-[13px] text-ink-500">No messages with {a.name} yet.</p>}
                {messages.map((x) => (
                  <div key={x.id} className={cn('flex', x.from === 'me' ? 'justify-end' : 'justify-start')}>
                    <div className={cn('max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13.5px] shadow-card', x.from === 'me' ? 'rounded-ee-md bg-brand-600 text-white' : 'rounded-es-md bg-white text-ink-900')}>
                      <p>{x.text}</p><p className={cn('mt-1 text-end text-2xs', x.from === 'me' ? 'text-white/60' : 'text-ink-400')}>{timeAgo(x.time)}</p>
                    </div>
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              <div className="flex gap-2 border-t border-line p-3">
                <input value={msg} onChange={(e) => setMsg(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder={`Message ${a.name.split(' ')[0]} on WhatsApp`} className="input-base flex-1" />
                <Button icon={Send} onClick={send} disabled={!msg.trim()} aria-label="Send" />
              </div>
            </Card>
          )}

          {tab === 'activity' && (activity.length === 0 ? <EmptyTab icon={Activity} title="No activity yet" description="Updates on this agent's patients appear here." /> : (
            <TabSection title="Activity on referred patients">
              <Timeline items={activity.slice(0, 20).map((x) => ({ id: x.id, title: x.action, description: `${P(x.patientId)?.name} — ${x.detail}`, time: x.time, by: x.by, icon: Activity }))} />
            </TabSection>
          ))}
        </div>
      </div>

      <AgentFormModal open={editOpen} agent={a} onClose={() => setEditOpen(false)} />
      <CommissionRuleModal open={ruleOpen} agent={a} onClose={() => setRuleOpen(false)} />
      <PayCommissionModal commission={payFor} onClose={() => setPayFor(null)} />
      <ScheduleFollowUpModal patient={followFor} onClose={() => setFollowFor(null)} />
    </div>
  )
}
