import { useEffect, useMemo, useRef, useState } from 'react'
import { CalendarClock, Plus, Check, Lock, Wallet, Clock, CheckCircle2, Send, Copy, Share2, ShieldCheck, Pencil, FileText, Building, BadgePercent, Paperclip } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useMoney } from '@/i18n'
import { CONTACT_METHODS } from '@/data'
import { STAFF, countryName } from '@/data/reference'
import { formatDate, relativeDay, diffDays, timeAgo, dayOffset } from '@/lib/dates'
import { commissionLabel } from '@/lib/agents'
import { Avatar, Badge, Button, Card, CountryChip, EmptyState, PillTabs, PriorityBadge, StatusBadge, useToast } from '@/components/ui'
import { FormModal } from '../admin/case/kit'
import { AgentHeader } from './AgentJourney'
import { useAgentScope } from './scope'

/* ============================== Follow-ups ============================== */
export function AgentFollowUps() {
  const s = useAgentScope()
  const toast = useToast()
  const [tab, setTab] = useState('open')
  const [open, setOpen] = useState(false)
  const list = s.followUps.filter((f) => (tab === 'open' ? f.stage !== 'Completed' : f.stage === 'Completed')).sort((a, b) => new Date(a.nextDate ?? a.date) - new Date(b.nextDate ?? b.date))
  const add = (v) => {
    const p = s.P(v.patientId)
    actions.add('followUps', { id: nextId('followUps', 'FU-'), patientId: v.patientId, agentId: s.agent.id, coordinatorId: p.coordinatorId, date: `${v.date}T${v.time}:00`, method: v.method, purpose: v.purpose, notes: v.notes, outcome: '', nextDate: v.date, priority: v.priority, stage: 'Follow-up Scheduled' })
    toast('Reminder set', { description: `${p.name} · ${formatDate(v.date)} ${v.time}` })
    return undefined
  }
  const done = (f) => { actions.update('followUps', f.id, { stage: 'Completed', outcome: f.outcome || 'Contacted by agent' }); actions.logActivity(f.patientId, 'Agent follow-up done', f.purpose, s.agent.name); toast('Marked as done') }
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Follow-ups" description="Your reminders to call or message patients." action={<Button icon={Plus} onClick={() => setOpen(true)} disabled={!s.patients.length}>Set reminder</Button>} />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'To do', count: s.followUps.filter((f) => f.stage !== 'Completed').length }, { value: 'done', label: 'Done', count: s.followUps.filter((f) => f.stage === 'Completed').length }]} />
      {list.length === 0 ? <Card><EmptyState icon={CalendarClock} title={tab === 'open' ? 'All caught up' : 'Nothing completed yet'} description="Set reminders so no patient waits for an answer." /></Card> : (
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-line">
            {list.map((f) => {
              const overdue = f.stage !== 'Completed' && f.nextDate && diffDays(f.nextDate) < 0
              return (
                <li key={f.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                  <div className="w-20 shrink-0"><p className={cn('text-xs font-semibold', overdue ? 'text-rose-700' : 'text-brand-700')}>{overdue ? 'Overdue' : relativeDay(f.nextDate ?? f.date)}</p><p className="text-2xs text-ink-500">{f.method}</p></div>
                  <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-ink-900">{f.purpose}</p><p className="truncate text-xs text-ink-500">{s.P(f.patientId)?.name}{f.notes ? ` · ${f.notes}` : ''}</p></div>
                  <PriorityBadge priority={f.priority} />
                  {f.stage !== 'Completed' ? <Button size="xs" variant="secondary" icon={Check} onClick={() => done(f)}>Done</Button> : <StatusBadge size="sm" status="Completed" />}
                </li>
              )
            })}
          </ul>
        </Card>
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title="Set a follow-up reminder" icon={CalendarClock} submitLabel="Set reminder"
        initial={{ date: dayOffset(1), time: '11:00', method: 'WhatsApp', priority: 'Medium' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: s.patients.map((p) => ({ value: p.id, label: p.name })) },
          { name: 'purpose', label: 'What to follow up on', required: true, span: 2 },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'method', label: 'Channel', type: 'select', options: CONTACT_METHODS }, { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        onSubmit={add} />
    </div>
  )
}

/* ============================== Commissions ============================== */
export function AgentCommissions() {
  const s = useAgentScope()
  const money = useMoney()
  const m = s.metrics
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Commissions" description={`Your agreement: ${commissionLabel(s.agent.commission)}.`} />
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[[Wallet, 'Earned', m.earned, 'all records'], [Clock, 'Pending', m.pending, 'awaiting approval or payment'], [CheckCircle2, 'Paid', m.paid, 'transferred to you']].map(([Icon, label, v, hint]) => (
          <Card key={label} className="!p-4"><p className="flex items-center gap-1.5 text-xs font-medium text-ink-500"><Icon size={14} className="text-brand-600" />{label}</p><p className="tabular mt-1.5 text-2xl font-bold text-ink-900">{money(v)}</p><p className="text-2xs text-ink-400">{hint}</p></Card>
        ))}
      </div>
      {s.commissions.length === 0 ? <Card><EmptyState icon={Wallet} title="No commissions yet" description="A commission is created when your patient's treatment is confirmed." /></Card> : (
        <Card padded={false} className="overflow-hidden">
          <ul className="divide-y divide-line">
            {s.commissions.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:px-5">
                <div className="min-w-0 flex-1"><p className="text-[13.5px] font-semibold text-ink-900">{s.P(c.patientId)?.name}</p><p className="text-xs text-ink-500">{c.id} · {c.basis} · {formatDate(c.date)}{c.paidOn ? ` · paid ${formatDate(c.paidOn)}` : ''}</p></div>
                <span className="tabular font-bold text-ink-900">{money(c.amount)}</span>
                <StatusBadge size="sm" status={c.status} />
                {['Approved', 'Paid'].includes(c.status) && <Lock size={13} className="text-ink-400" aria-label="Locked" />}
              </li>
            ))}
          </ul>
        </Card>
      )}
      <p className="mt-4 flex items-start gap-2 text-xs text-ink-500"><Lock size={13} className="mt-0.5 shrink-0" />Commissions are approved by Halal Medical Tourism after the patient pays. Approved records are final — contact your coordinator if something looks wrong.</p>
    </div>
  )
}

/* ============================== Messages ============================== */
export function AgentMessages() {
  const s = useAgentScope()
  const toast = useToast()
  const [text, setText] = useState('')
  const endRef = useRef(null)
  const conv = s.conversation
  const coordinator = STAFF.find((x) => x.id === 'ST-02')
  const messages = useMemo(() => (conv ? s.d.messages.filter((m) => m.conversationId === conv.id).sort((a, b) => new Date(a.time) - new Date(b.time)) : []), [s.d.messages, conv])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [messages.length])

  const send = () => {
    if (!text.trim()) return
    let id = conv?.id
    if (!id) { id = nextId('conversations', 'CV-'); actions.add('conversations', { id, kind: 'agent', refId: s.agent.id, title: s.agent.name, unread: 0, channel: 'WhatsApp' }) }
    // Stored from the operations team's point of view: the agent is "them".
    actions.add('messages', { id: `M-${Date.now()}`, conversationId: id, from: 'them', text: text.trim(), time: new Date().toISOString() }, { prepend: false })
    actions.update('conversations', id, (c) => ({ unread: (c.unread ?? 0) + 1 }))
    setText('')
    toast('Message sent to your coordinator')
  }
  return (
    <div className="animate-fade-in">
      <AgentHeader title="Messages" description="Chat with your patient coordinator." />
      <Card padded={false} className="flex h-[calc(100vh-15rem)] min-h-[420px] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-4 py-3">
          <Avatar name={coordinator.name} size="sm" />
          <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink-900">{coordinator.name}</p><p className="text-xs text-ink-500">Patient coordinator · replies within working hours</p></div>
          <a href={`tel:${coordinator.phone}`} className="text-[13px] font-semibold text-brand-700">Call</a>
        </div>
        <div className="scroll-thin flex-1 space-y-3 overflow-y-auto bg-canvas/60 px-4 py-4">
          {messages.length === 0 && <p className="py-10 text-center text-[13px] text-ink-500">Say salaam to start the conversation.</p>}
          {messages.map((m) => {
            const mine = m.from === 'them'
            return (
              <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-card', mine ? 'rounded-ee-md bg-brand-600 text-white' : 'rounded-es-md bg-white text-ink-900')}>
                  {!mine && <p className="mb-0.5 text-2xs font-semibold text-brand-700">{m.author ?? coordinator.name}</p>}
                  <p>{m.text}</p>
                  {m.attachment && <p className={cn('mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs', mine ? 'bg-white/15' : 'bg-canvas')}><Paperclip size={12} />{m.attachment.name}</p>}
                  <p className={cn('mt-1 text-end text-2xs', mine ? 'text-white/60' : 'text-ink-400')}>{timeAgo(m.time)}</p>
                </div>
              </div>
            )
          })}
          <div ref={endRef} />
        </div>
        <div className="flex gap-2 border-t border-line p-3">
          <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && send()} placeholder="Write a message" className="input-base flex-1" />
          <Button icon={Send} onClick={send} disabled={!text.trim()} aria-label="Send" />
        </div>
      </Card>
    </div>
  )
}

/* ============================== Profile ============================== */
export function AgentProfilePage() {
  const s = useAgentScope()
  const toast = useToast()
  const [edit, setEdit] = useState(false)
  const a = s.agent
  const link = `https://halalmedtour.demo/r/${a.referralCode}`
  const copy = (v, label) => { navigator.clipboard?.writeText(v).catch(() => {}); toast(`${label} copied`, { description: v }) }
  const docs = [['Trade licence', a.verification], ['Passport / ID', a.verification], ['Agency agreement', a.agreement], ['Bank details', a.verification]]
  return (
    <div className="mx-auto max-w-3xl animate-fade-in space-y-5">
      <AgentHeader title="My profile" action={<Button variant="secondary" icon={Pencil} onClick={() => setEdit(true)}>Edit contact</Button>} />
      <Card>
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={a.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2"><p className="text-lg font-bold text-ink-900">{a.name}</p><StatusBadge size="sm" status={a.status} />{a.verification === 'Verified' && <Badge tone="success" size="sm"><ShieldCheck size={10} className="me-0.5 inline" />Verified</Badge>}</div>
            <p className="text-[13px] text-ink-500">{a.company} · agent since {formatDate(a.joined)}</p>
            <CountryChip className="mt-2" code={a.country} name={`${a.city}, ${countryName(a.country)}`} />
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-1 gap-4 border-t border-line pt-4 sm:grid-cols-2">
          <div><dt className="text-xs text-ink-500">Phone</dt><dd className="text-sm font-medium text-ink-900">{a.phone}</dd></div>
          <div><dt className="text-xs text-ink-500">Email</dt><dd className="text-sm font-medium text-ink-900">{a.email}</dd></div>
          <div><dt className="text-xs text-ink-500">Languages</dt><dd className="text-sm font-medium text-ink-900">{a.languages.join(', ')}</dd></div>
          <div><dt className="text-xs text-ink-500">Payout account</dt><dd className="flex items-center gap-1.5 text-sm font-medium text-ink-900"><Building size={14} className="text-ink-400" />•••• {a.id.slice(-2)}71</dd></div>
        </dl>
      </Card>
      <Card>
        <h2 className="text-[15px] font-semibold text-ink-900">Referral code</h2>
        <p className="mt-1 text-xs text-ink-500">Share this link — patients who sign up with it are linked to you.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="rounded-lg bg-forest-900 px-3 py-1.5 font-mono text-sm font-bold tracking-wider text-gold-300">{a.referralCode}</span>
          <Button size="sm" variant="secondary" icon={Copy} onClick={() => copy(a.referralCode, 'Code')}>Copy code</Button>
          <Button size="sm" variant="gold" icon={Share2} onClick={() => copy(link, 'Link')}>Copy link</Button>
        </div>
        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-ink-700"><BadgePercent size={14} className="text-gold-600" />{commissionLabel(a.commission)}</p>
      </Card>
      <Card>
        <h2 className="mb-3 text-[15px] font-semibold text-ink-900">Documents</h2>
        <ul className="divide-y divide-line">{docs.map(([n, st]) => <li key={n} className="flex items-center gap-3 py-2.5"><FileText size={16} className="text-brand-600" /><span className="flex-1 text-[13px] font-medium text-ink-900">{n}</span><StatusBadge size="sm" status={st === 'Documents Under Review' ? 'Pending' : st} /></li>)}</ul>
      </Card>
      <FormModal open={edit} onClose={() => setEdit(false)} title="Edit contact details" icon={Pencil} submitLabel="Save"
        initial={{ phone: a.phone, email: a.email, languages: a.languages.join(', ') }}
        fields={[{ name: 'phone', label: 'Phone / WhatsApp', required: true }, { name: 'email', label: 'Email', type: 'email', required: true }, { name: 'languages', label: 'Languages', span: 2, hint: 'Separate with commas' }]}
        onSubmit={(v) => {
          if (!/^\S+@\S+\.\S+$/.test(v.email)) return 'Enter a valid email address'
          actions.update('agents', a.id, { phone: v.phone.trim(), email: v.email.trim(), languages: v.languages.split(',').map((x) => x.trim()).filter(Boolean) })
          toast('Profile updated')
          return undefined
        }} />
    </div>
  )
}
