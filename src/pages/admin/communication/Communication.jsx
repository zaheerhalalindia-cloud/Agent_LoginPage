import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  MessageCircle, Mail, MonitorSmartphone, Users, Plus, Pin, PinOff, Phone, Paperclip, Send, FileText, ArrowLeft, PanelRightOpen, Zap,
  StickyNote, MailOpen, MoreHorizontal, FolderOpen, CreditCard, CalendarClock, Building2, UserRound, Inbox, X, Check, CheckCheck,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState, nextId } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { STAFF, JOURNEY_STAGES, countryName } from '@/data/reference'
import { formatDate, formatTime, formatDateTime, diffDays, timeAgo } from '@/lib/dates'
import { Avatar, Badge, Button, Drawer, Dropdown, EmptyState, JourneyMini, Modal, SearchInput, Select, StatusBadge, Textarea, useToast, formatBytes } from '@/components/ui'
import { invoiceTotals } from '@/components/finance/InvoicePreview'
import { useData } from '../clinical/shared'

export const CHANNELS = {
  WhatsApp: { icon: MessageCircle, tone: 'text-emerald-600' },
  Email: { icon: Mail, tone: 'text-sky-600' },
  Platform: { icon: MonitorSmartphone, tone: 'text-brand-700' },
  Internal: { icon: Users, tone: 'text-violet-600' },
}
const KINDS = [['all', 'All'], ['patient', 'Patients'], ['agent', 'Agents'], ['hospital', 'Hospitals'], ['coordinator', 'Team']]
const KIND_LABEL = { patient: 'Patient', agent: 'Agent', hospital: 'Hospital', coordinator: 'Team' }
const me = () => getState().session?.name ?? 'Super Admin'
const first = (n = '') => n.split(' ')[0]

/** Ready-made replies. {name} is the contact's first name, {me} the signed-in user. */
const TEMPLATES = [
  { kinds: ['patient', 'agent', 'hospital', 'coordinator'], label: 'Greeting', text: 'Assalamu alaikum {name}, this is {me} from Halal Medical Tourism. How can I help you today?' },
  { kinds: ['patient'], label: 'Request documents', text: 'Dear {name}, to share your case with the hospital we need your latest reports, scans and a passport copy. You can upload them in your patient portal under Documents.' },
  { kinds: ['patient'], label: 'Appointment details', text: 'Dear {name}, your appointment details are in your portal under Appointments. Your coordinator will be with you, and an interpreter is arranged if needed.' },
  { kinds: ['patient'], label: 'Payment reminder', text: 'Dear {name}, a gentle reminder that your invoice balance is due soon. Bank details are on the invoice in your portal. Please reply here if you need any help.' },
  { kinds: ['patient'], label: 'Pickup confirmed', text: 'Dear {name}, your airport pickup is confirmed. Our driver will wait at the arrival gate with a name board. Safe travels, inshaAllah.' },
  { kinds: ['agent'], label: 'Case update', text: 'Dear {name}, here is an update on your referred patient: ' },
  { kinds: ['agent'], label: 'Commission approved', text: 'Dear {name}, your commission has been approved and will be paid in the next payout cycle. You can see it in your agent portal.' },
  { kinds: ['hospital'], label: 'Quotation request', text: 'Dear team, please review the attached reports and share a treatment plan and itemised quotation within 48 hours. JazakAllah khair.' },
  { kinds: ['hospital'], label: 'Admission request', text: 'Dear team, please confirm the admission date and room type for our patient. Halal meals and a prayer-friendly room are requested.' },
  { kinds: ['coordinator'], label: 'Handover', text: '{name}, please take over this case today. Notes and documents are on the case page.' },
]

/** Resolve the person or organisation behind a conversation. */
function useContact(d, conv) {
  return useMemo(() => {
    if (!conv) return null
    if (conv.kind === 'patient') { const p = d.patients.find((x) => x.id === conv.refId); return { ...p, kindLabel: 'Patient', sub: p ? `${p.id} · ${countryName(p.country)}` : '', phone: p?.whatsapp ?? p?.phone } }
    if (conv.kind === 'agent') { const a = d.agents.find((x) => x.id === conv.refId); return { ...a, kindLabel: 'Agent', sub: a ? `${a.company} · ${countryName(a.country)}` : '', phone: a?.whatsapp ?? a?.phone } }
    if (conv.kind === 'hospital') { const h = d.hospitals.find((x) => x.id === conv.refId); return { ...h, kindLabel: 'Hospital', sub: h ? `${h.city} · ${h.id}` : '', phone: h?.contact?.phone } }
    const s = STAFF.find((x) => x.id === conv.refId)
    return { ...s, kindLabel: 'Team', sub: s?.role ?? '', phone: s?.phone }
  }, [d, conv])
}

export default function Communication() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const [kind, setKind] = useState('all')
  const [q, setQ] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [creating, setCreating] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const activeId = params.get('c')

  const lastOf = useMemo(() => {
    const m = {}
    d.messages.forEach((x) => { if (!m[x.conversationId] || new Date(x.time) > new Date(m[x.conversationId].time)) m[x.conversationId] = x })
    return m
  }, [d.messages])

  const list = useMemo(() => d.conversations
    .filter((c) => (kind === 'all' || c.kind === kind) && (!unreadOnly || c.unread > 0) && (!q || `${c.title} ${c.refId} ${lastOf[c.id]?.text ?? ''}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || new Date(lastOf[b.id]?.time ?? 0) - new Date(lastOf[a.id]?.time ?? 0)), [d.conversations, kind, unreadOnly, q, lastOf])

  const active = d.conversations.find((c) => c.id === activeId)
  // Default to the first conversation on wide screens; phones start on the list.
  useEffect(() => {
    if (!activeId && list[0] && window.matchMedia('(min-width: 1024px)').matches) setParams({ c: list[0].id }, { replace: true })
  }, [activeId, list]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (active?.unread) actions.update('conversations', active.id, { unread: 0 }) }, [active?.id, active?.unread])

  const open = (id) => setParams({ c: id }, { replace: false })
  const totalUnread = d.conversations.reduce((s, c) => s + (c.unread || 0), 0)

  return (
    <div className="animate-fade-in">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink-900">{t('nav.communication')}</h1>
          <p className="mt-1 text-sm text-ink-500">One inbox for patients, agents, hospitals and the team. {totalUnread ? `${totalUnread} unread.` : 'All caught up.'} WhatsApp and email are simulated in this demo.</p>
        </div>
        <Button icon={Plus} onClick={() => setCreating(true)}>New conversation</Button>
      </div>

      <div className="flex h-[calc(100vh-210px)] min-h-[560px] overflow-hidden rounded-2xl border border-line/80 bg-white shadow-card">
        {/* ------------ Left: conversation list ------------ */}
        <aside className={cn('flex w-full shrink-0 flex-col border-line lg:w-[300px] lg:border-e', active && 'hidden lg:flex')}>
          <div className="space-y-2.5 border-b border-line p-3">
            <SearchInput value={q} onChange={setQ} placeholder="Search name or message…" />
            <div className="flex flex-wrap gap-1">
              {KINDS.map(([v, l]) => {
                const n = d.conversations.filter((c) => (v === 'all' || c.kind === v) && c.unread > 0).length
                return (
                  <button key={v} type="button" onClick={() => setKind(v)} className={cn('shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition', kind === v ? 'bg-forest-900 text-white' : 'text-ink-600 hover:bg-ink-900/5')}>
                    {l}{n > 0 && <span className={cn('ms-1 tabular', kind === v ? 'text-gold-300' : 'text-brand-700')}>{n}</span>}
                  </button>
                )
              })}
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-500">
              <input type="checkbox" className="accent-brand-600" checked={unreadOnly} onChange={(e) => setUnreadOnly(e.target.checked)} /> Unread only
            </label>
          </div>
          <ul className="scroll-thin flex-1 overflow-y-auto">
            {list.length === 0 && <li><EmptyState icon={Inbox} title="No conversations" description="Try another filter or start a new conversation." /></li>}
            {list.map((c) => {
              const last = lastOf[c.id]
              const Ch = CHANNELS[c.channel] ?? CHANNELS.Platform
              return (
                <li key={c.id}>
                  <button type="button" onClick={() => open(c.id)} className={cn('flex w-full items-start gap-3 border-b border-line/60 px-3 py-3 text-start transition', c.id === activeId ? 'bg-mint-soft' : 'hover:bg-canvas/70')}>
                    <span className="relative shrink-0">
                      <Avatar name={c.title} size="md" />
                      <span className="absolute -bottom-0.5 -end-0.5 grid h-[18px] w-[18px] place-items-center rounded-full bg-white shadow-card"><Ch.icon size={11} className={Ch.tone} /></span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={cn('flex min-w-0 items-center gap-1 truncate text-[13.5px]', c.unread ? 'font-bold text-ink-900' : 'font-semibold text-ink-800')}>
                          {c.pinned && <Pin size={11} className="shrink-0 text-gold-600" />}<span className="truncate">{c.title}</span>
                        </span>
                        <span className="shrink-0 text-2xs text-ink-400">{last ? timeAgo(last.time) : ''}</span>
                      </span>
                      <span className="mt-0.5 flex items-center gap-2">
                        <span className={cn('min-w-0 flex-1 truncate text-xs', c.unread ? 'text-ink-700' : 'text-ink-500')}>
                          {last ? `${last.from === 'me' ? 'You: ' : ''}${last.internal ? '(note) ' : ''}${last.text || last.attachment?.name || ''}` : 'No messages yet'}
                        </span>
                        {c.unread > 0 && <span className="tabular grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white">{c.unread}</span>}
                      </span>
                      <span className="mt-1 block text-2xs font-medium uppercase tracking-wide text-ink-400">{KIND_LABEL[c.kind]} · {c.channel}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </aside>

        {/* ------------ Middle: thread ------------ */}
        {active ? (
          <Thread key={active.id} d={d} conv={active} onBack={() => setParams({}, { replace: false })} onContext={() => setContextOpen(true)} />
        ) : (
          <div className="hidden flex-1 place-items-center lg:grid"><EmptyState icon={MessageCircle} title="Select a conversation" description="Pick a chat on the left, or start a new one." /></div>
        )}

        {/* ------------ Right: context ------------ */}
        {active && <aside className="scroll-thin hidden w-[280px] shrink-0 overflow-y-auto border-s border-line bg-canvas/40 xl:block 2xl:w-[320px]"><ContextPanel d={d} conv={active} /></aside>}
      </div>

      <Drawer open={contextOpen && !!active} onClose={() => setContextOpen(false)} title="Details" width="sm">
        {active && <ContextPanel d={d} conv={active} />}
      </Drawer>
      <NewConversationModal open={creating} onClose={() => setCreating(false)} onCreated={(id) => { open(id); toast('Conversation started') }} />
    </div>
  )
}

/* ============================== Thread ============================== */
function Thread({ d, conv, onBack, onContext }) {
  const toast = useToast()
  const contact = useContact(d, conv)
  const [text, setText] = useState('')
  const [note, setNote] = useState(false)
  const [file, setFile] = useState(null)
  const fileRef = useRef(null)
  const endRef = useRef(null)
  const taRef = useRef(null)
  const messages = useMemo(() => d.messages.filter((m) => m.conversationId === conv.id).sort((a, b) => new Date(a.time) - new Date(b.time)), [d.messages, conv.id])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [messages.length])
  const Ch = CHANNELS[conv.channel] ?? CHANNELS.Platform
  const internalOnly = conv.kind === 'coordinator'
  const templates = TEMPLATES.filter((x) => x.kinds.includes(conv.kind))

  const send = () => {
    if (!text.trim() && !file) return
    const isNote = note && !internalOnly
    actions.add('messages', {
      id: `M-${Date.now()}`, conversationId: conv.id, from: 'me', author: me(), text: text.trim(), time: new Date().toISOString(),
      ...(file ? { attachment: { name: file.name, size: formatBytes(file.size) } } : {}), ...(isNote ? { internal: true } : {}),
    }, { prepend: false })
    if (conv.kind === 'patient') actions.logActivity(conv.refId, isNote ? 'Internal note added' : `Message sent (${conv.channel})`, (text.trim() || file?.name || '').slice(0, 90))
    setText(''); setFile(null)
    if (!isNote && conv.channel !== 'Internal') toast(`Sent via ${conv.channel}`, { description: 'Demo — no real message was sent' })
    taRef.current?.focus()
  }
  const applyTemplate = (tpl) => {
    setNote(false)
    setText(tpl.text.replace('{name}', first(contact?.name ?? conv.title)).replace('{me}', me()))
    setTimeout(() => taRef.current?.focus(), 0)
  }
  const switchChannel = (c) => { actions.update('conversations', conv.id, { channel: c }); toast(`Replies now go via ${c}`) }

  // Group by day for date separators.
  const groups = []
  messages.forEach((m) => {
    const day = formatDate(m.time)
    if (!groups.length || groups[groups.length - 1].day !== day) groups.push({ day, diff: diffDays(m.time), items: [] })
    groups[groups.length - 1].items.push(m)
  })

  return (
    <section className="flex min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-4">
        <Button variant="ghost" size="icon-sm" icon={ArrowLeft} iconClassName="rtl:rotate-180" className="lg:hidden" onClick={onBack} aria-label="Back to conversations" />
        <Avatar name={conv.title} size="md" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink-900">{conv.title}</p>
          <p className="flex items-center gap-1.5 truncate text-xs text-ink-500"><Ch.icon size={12} className={Ch.tone} />{conv.channel}{contact?.phone ? ` · ${contact.phone}` : ''}{contact?.sub ? ` · ${contact.sub}` : ''}</p>
        </div>
        <div className="flex items-center gap-1">
          {contact?.phone && <Button variant="ghost" size="icon-sm" icon={Phone} aria-label="Call" onClick={() => toast(`Calling ${contact.phone}`, { type: 'info', description: 'Calls open in the phone app in the live system' })} />}
          <Button variant="ghost" size="icon-sm" icon={conv.pinned ? PinOff : Pin} aria-label={conv.pinned ? 'Unpin' : 'Pin'} onClick={() => { actions.update('conversations', conv.id, { pinned: !conv.pinned }); toast(conv.pinned ? 'Unpinned' : 'Pinned to the top') }} />
          <Dropdown width={220} trigger={<Button variant="ghost" size="icon-sm" icon={MoreHorizontal} aria-label="More" />} items={[
            { label: 'Mark as unread', icon: MailOpen, onClick: () => { actions.update('conversations', conv.id, { unread: 1 }); onBack(); } },
            { heading: 'Reply channel' },
            ...Object.keys(CHANNELS).filter((c) => (internalOnly ? c === 'Internal' : c !== 'Internal')).map((c) => ({ label: c, icon: c === conv.channel ? Check : CHANNELS[c].icon, active: c === conv.channel, onClick: () => c !== conv.channel && switchChannel(c) })),
          ]} />
          <Button variant="ghost" size="icon-sm" icon={PanelRightOpen} className="xl:hidden" aria-label="Details" onClick={onContext} />
        </div>
      </header>

      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto bg-canvas/60 px-3 py-4 sm:px-5">
        {messages.length === 0 && <p className="py-16 text-center text-[13px] text-ink-500">No messages yet. Use a quick reply below to start.</p>}
        {groups.map((g) => (
          <div key={g.day} className="space-y-2.5">
            <p className="text-center"><span className="rounded-full bg-white px-2.5 py-0.5 text-2xs font-semibold text-ink-500 shadow-card">{g.diff === 0 ? 'Today' : g.diff === -1 ? 'Yesterday' : g.day}</span></p>
            {g.items.map((m) => m.internal ? (
              <div key={m.id} className="mx-auto max-w-[85%] rounded-xl border border-dashed border-gold-300 bg-gold-50/70 px-3.5 py-2 text-[13px] text-ink-800">
                <p className="mb-0.5 flex items-center gap-1 text-2xs font-semibold text-gold-700"><StickyNote size={11} />Internal note · {m.author} · {formatTime(m.time)}</p>
                <p className="whitespace-pre-wrap">{m.text}</p>
              </div>
            ) : (
              <div key={m.id} className={cn('flex', m.from === 'me' ? 'justify-end' : 'justify-start')}>
                <div className={cn('max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-card sm:max-w-[70%]', m.from === 'me' ? 'rounded-ee-md bg-brand-600 text-white' : 'rounded-es-md bg-white text-ink-900')}>
                  {m.from === 'me' && m.author && <p className="mb-0.5 text-2xs font-semibold text-white/70">{m.author}</p>}
                  {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                  {m.attachment && (
                    <button type="button" onClick={() => toast(`${m.attachment.name}`, { type: 'info', description: 'Files open from document storage in the live system' })}
                      className={cn('mt-2 flex w-full items-center gap-1.5 rounded-lg px-2 py-1.5 text-start text-xs', m.from === 'me' ? 'bg-white/15 hover:bg-white/25' : 'bg-canvas hover:bg-mint-soft')}>
                      <FileText size={13} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{m.attachment.name}</span><span className="shrink-0 opacity-70">{m.attachment.size}</span>
                    </button>
                  )}
                  <p className={cn('mt-1 flex items-center justify-end gap-1 text-2xs', m.from === 'me' ? 'text-white/60' : 'text-ink-400')}>{formatTime(m.time)}{m.from === 'me' && <CheckCheck size={12} />}</p>
                </div>
              </div>
            ))}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <footer className={cn('border-t border-line p-3', note && !internalOnly && 'bg-gold-50/50')}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <Dropdown width={260} trigger={<Button size="xs" variant="secondary" icon={Zap}>Quick replies</Button>}
            items={[{ heading: `Templates for ${KIND_LABEL[conv.kind].toLowerCase()}s` }, ...templates.map((tpl) => ({ label: tpl.label, onClick: () => applyTemplate(tpl) }))]} />
          {!internalOnly && (
            <div className="inline-flex rounded-lg bg-ink-900/5 p-0.5 text-xs font-semibold">
              <button type="button" onClick={() => setNote(false)} className={cn('rounded-md px-2.5 py-1', !note ? 'bg-white text-ink-900 shadow-card' : 'text-ink-500')}>Reply</button>
              <button type="button" onClick={() => setNote(true)} className={cn('flex items-center gap-1 rounded-md px-2.5 py-1', note ? 'bg-white text-gold-700 shadow-card' : 'text-ink-500')}><StickyNote size={12} />Internal note</button>
            </div>
          )}
          <span className="ms-auto text-2xs text-ink-400">{note && !internalOnly ? 'Only your team sees notes' : `Sends via ${conv.channel} · Enter to send`}</span>
        </div>
        {file && (
          <div className="mb-2 flex items-center gap-2 rounded-lg bg-canvas px-2.5 py-1.5 text-xs">
            <Paperclip size={13} className="text-brand-700" /><span className="min-w-0 flex-1 truncate font-medium text-ink-900">{file.name}</span><span className="text-ink-400">{formatBytes(file.size)}</span>
            <button type="button" onClick={() => setFile(null)} aria-label="Remove attachment" className="text-ink-400 hover:text-rose-600"><X size={14} /></button>
          </div>
        )}
        <div className="flex items-end gap-2">
          <input ref={fileRef} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png,.doc,.docx" onChange={(e) => { if (e.target.files[0]) setFile(e.target.files[0]); e.target.value = '' }} />
          <Button variant="ghost" size="icon" icon={Paperclip} aria-label="Attach file" onClick={() => fileRef.current?.click()} />
          <Textarea ref={taRef} rows={2} value={text} onChange={(e) => setText(e.target.value)} wrapperClassName="flex-1" className="!min-h-[44px] resize-none"
            placeholder={note && !internalOnly ? 'Write a note for the team…' : `Message ${first(conv.title)}…`}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }} />
          <Button icon={note && !internalOnly ? StickyNote : Send} variant={note && !internalOnly ? 'gold' : 'primary'} onClick={send} disabled={!text.trim() && !file} aria-label={note ? 'Add note' : 'Send'} />
        </div>
      </footer>
    </section>
  )
}

/* ============================== Context panel ============================== */
function ContextPanel({ d, conv }) {
  const money = useMoney()
  const contact = useContact(d, conv)
  const files = d.messages.filter((m) => m.conversationId === conv.id && m.attachment)
  const Row = ({ icon: Icon, label, children }) => (
    <div className="flex gap-2.5 text-[13px]"><Icon size={15} className="mt-0.5 shrink-0 text-ink-400" /><div className="min-w-0"><p className="text-2xs text-ink-500">{label}</p><div className="text-ink-900">{children}</div></div></div>
  )
  if (!contact) return <p className="p-5 text-[13px] text-ink-500">Contact not found.</p>

  let body = null
  if (conv.kind === 'patient') {
    const p = contact
    const hospital = d.hospitals.find((h) => h.id === p.hospitalId)
    const coord = STAFF.find((s) => s.id === p.coordinatorId)
    const next = d.appointments.filter((a) => a.patientId === p.id && diffDays(a.date) >= 0 && a.status !== 'Cancelled').sort((a, b) => new Date(a.date) - new Date(b.date))[0]
    const balance = d.invoices.filter((i) => i.patientId === p.id).reduce((s, i) => s + invoiceTotals(i, d.payments).balance, 0)
    body = (
      <>
        <div><p className="mb-1.5 text-2xs text-ink-500">Journey · {p.stage}</p><JourneyMini stageIndex={JOURNEY_STAGES.indexOf(p.stage)} total={JOURNEY_STAGES.length} /></div>
        <Row icon={FolderOpen} label="Treatment">{p.treatment ?? '—'}</Row>
        <Row icon={Building2} label="Hospital">{hospital?.name ?? 'Not matched yet'}</Row>
        <Row icon={UserRound} label="Coordinator">{coord?.name ?? 'Unassigned'}</Row>
        <Row icon={CalendarClock} label="Next appointment">{next ? `${next.kind} · ${formatDateTime(next.date)}` : 'None scheduled'}</Row>
        <Row icon={CreditCard} label="Balance due"><span className={cn('tabular font-semibold', balance > 0 && 'text-amber-700')}>{money(balance)}</span></Row>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link to={`/admin/cases/${p.id}`} className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-700">Open case</Link>
          <Link to={`/admin/cases/${p.id}?tab=documents`} className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-700">Documents</Link>
          <Link to={`/admin/cases/${p.id}?tab=payments`} className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-700">Payments</Link>
        </div>
      </>
    )
  } else if (conv.kind === 'agent') {
    const a = contact
    const pts = d.patients.filter((p) => p.agentId === a.id)
    const pending = d.commissions.filter((c) => c.agentId === a.id && ['Pending', 'Approved'].includes(c.status)).reduce((s, c) => s + c.amount, 0)
    body = (
      <>
        <Row icon={Building2} label="Company">{a.company}</Row>
        <Row icon={UserRound} label="Referred patients">{pts.length} · {pts.filter((p) => !['Case Closed', 'Follow-up'].includes(p.stage)).length} active</Row>
        <Row icon={CreditCard} label="Commission not yet paid"><span className="tabular font-semibold">{money(pending)}</span></Row>
        {pts.length > 0 && <ul className="space-y-1">{pts.slice(0, 5).map((p) => <li key={p.id}><Link to={`/admin/cases/${p.id}`} className="flex justify-between gap-2 text-xs hover:text-brand-700"><span className="truncate font-medium">{p.name}</span><span className="shrink-0 text-ink-500">{p.stage}</span></Link></li>)}</ul>}
        <Link to={`/admin/agents/${a.id}`} className="inline-block rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-700">Open agent profile</Link>
      </>
    )
  } else if (conv.kind === 'hospital') {
    const h = contact
    const cases = d.patients.filter((p) => p.hospitalId === h.id)
    body = (
      <>
        <Row icon={Building2} label="Location">{h.city}{h.accreditation ? ` · ${[].concat(h.accreditation).join(', ')}` : ''}</Row>
        <Row icon={UserRound} label="International desk">{h.contactPerson ?? h.contact?.name ?? '—'}</Row>
        <Row icon={FolderOpen} label="Active cases">{cases.length}</Row>
        {cases.length > 0 && <ul className="space-y-1">{cases.slice(0, 5).map((p) => <li key={p.id}><Link to={`/admin/cases/${p.id}`} className="flex justify-between gap-2 text-xs hover:text-brand-700"><span className="truncate font-medium">{p.name}</span><span className="shrink-0 text-ink-500">{p.stage}</span></Link></li>)}</ul>}
        <Link to={`/admin/hospitals/${h.id}`} className="inline-block rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink-700 hover:border-brand-300 hover:text-brand-700">Open hospital profile</Link>
      </>
    )
  } else {
    const s = contact
    body = (
      <>
        <Row icon={UserRound} label="Role">{s.role}</Row>
        <Row icon={Phone} label="Phone">{s.phone}</Row>
        <Row icon={Mail} label="Email">{s.email}</Row>
        {s.languages && <Row icon={MessageCircle} label="Languages">{s.languages.join(', ')}</Row>}
      </>
    )
  }

  return (
    <div className="space-y-4 p-5">
      <div className="text-center">
        <Avatar name={conv.title} size="lg" className="mx-auto" />
        <p className="mt-2 font-semibold text-ink-900">{conv.title}</p>
        <p className="text-xs text-ink-500">{contact.sub}</p>
        <div className="mt-2 flex justify-center gap-1.5"><Badge tone="neutral" size="sm">{contact.kindLabel}</Badge>{contact.status && <StatusBadge size="sm" status={contact.status} />}</div>
      </div>
      <div className="space-y-3 border-t border-line pt-4">{body}</div>
      <div className="border-t border-line pt-4">
        <p className="mb-2 text-xs font-semibold text-ink-700">Shared files · {files.length}</p>
        {files.length === 0 ? <p className="text-xs text-ink-400">No files shared yet.</p> : (
          <ul className="space-y-1.5">{files.map((m) => <li key={m.id} className="flex items-center gap-2 text-xs"><FileText size={13} className="shrink-0 text-ink-400" /><span className="min-w-0 flex-1 truncate text-ink-800">{m.attachment.name}</span><span className="shrink-0 text-ink-400">{formatDate(m.time)}</span></li>)}</ul>
        )}
      </div>
    </div>
  )
}

/* ============================== New conversation ============================== */
function NewConversationModal({ open, onClose, onCreated }) {
  const d = useData()
  const [kind, setKind] = useState('patient')
  const [refId, setRefId] = useState('')
  const [channel, setChannel] = useState('WhatsApp')
  useEffect(() => { if (open) { setKind('patient'); setRefId(''); setChannel('WhatsApp') } }, [open])
  if (!open) return null
  const options = kind === 'patient' ? d.patients.map((p) => ({ value: p.id, label: `${p.name} — ${p.id}` }))
    : kind === 'agent' ? d.agents.map((a) => ({ value: a.id, label: `${a.name} — ${a.company}` }))
      : kind === 'hospital' ? d.hospitals.map((h) => ({ value: h.id, label: h.name }))
        : STAFF.map((s) => ({ value: s.id, label: `${s.name} — ${s.role}` }))
  const existing = d.conversations.find((c) => c.kind === kind && c.refId === refId)
  const create = () => {
    if (!refId) return
    if (existing) { onClose(); onCreated(existing.id); return }
    const id = nextId('conversations', 'CV-')
    const title = options.find((o) => o.value === refId)?.label.split(' — ')[0]
    actions.add('conversations', { id, kind, refId, title, unread: 0, channel: kind === 'coordinator' ? 'Internal' : channel })
    onClose(); onCreated(id)
  }
  return (
    <Modal open onClose={onClose} title="New conversation" icon={MessageCircle} size="sm"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={create} disabled={!refId}>{existing ? 'Open existing chat' : 'Start conversation'}</Button></>}>
      <div className="space-y-4">
        <Select label="With" value={kind} onChange={(e) => { setKind(e.target.value); setRefId('') }} options={KINDS.slice(1).map(([value, label]) => ({ value, label }))} />
        <Select label="Contact" required value={refId} placeholder="Choose…" onChange={(e) => setRefId(e.target.value)} options={options} />
        {kind !== 'coordinator' && <Select label="Channel" value={channel} onChange={(e) => setChannel(e.target.value)} options={['WhatsApp', 'Email', 'Platform']} />}
        {existing && <p className="rounded-lg bg-mint-soft px-3 py-2 text-xs text-brand-800">A conversation already exists — it will open instead of creating a duplicate.</p>}
      </div>
    </Modal>
  )
}
