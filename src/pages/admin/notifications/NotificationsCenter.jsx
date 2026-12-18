import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { CheckCheck, Send, Inbox, Settings2, Megaphone, Mail, MailOpen, X, BellOff, Trash2, MessageCircle, Smartphone, MonitorSmartphone, Moon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState, nextId, useStore } from '@/store/store'
import { useT } from '@/i18n'
import { DEMO_USERS } from '@/config/navigation'
import { diffDays, formatTime, formatDateTime, timeAgo } from '@/lib/dates'
import { Badge, Button, Card, CardHeader, Checkbox, EmptyState, Input, Modal, PageHeader, PillTabs, SearchInput, Select, Switch, Tabs, Textarea, useConfirm, useToast } from '@/components/ui'
import { NOTIFICATION_ICON, markAllRead, useRoleNotifications } from '@/components/layout/NotificationsMenu'
import { StatStrip, useData } from '../clinical/shared'

export const NOTIFICATION_GROUPS = [
  { key: 'patients', label: 'Patients & documents', types: ['enquiry', 'documents'] },
  { key: 'clinical', label: 'Clinical', types: ['consultation', 'quotation', 'admission', 'discharge'] },
  { key: 'travel', label: 'Travel & transport', types: ['arrival', 'pickup'] },
  { key: 'finance', label: 'Payments', types: ['payment'] },
  { key: 'care', label: 'Follow-ups & complaints', types: ['followup', 'complaint'] },
  { key: 'system', label: 'System', types: ['info'] },
]
const groupOf = (type) => NOTIFICATION_GROUPS.find((g) => g.types.includes(type)) ?? NOTIFICATION_GROUPS[NOTIFICATION_GROUPS.length - 1]
const ACTION_TYPES = ['enquiry', 'followup', 'payment', 'pickup', 'complaint']
const CHANNELS = [['inApp', 'In-app', MonitorSmartphone], ['email', 'Email', Mail], ['whatsapp', 'WhatsApp', MessageCircle], ['sms', 'SMS', Smartphone]]
export const DEFAULT_PREFS = {
  patients: { inApp: true, email: true, whatsapp: true, sms: false },
  clinical: { inApp: true, email: true, whatsapp: false, sms: false },
  travel: { inApp: true, email: false, whatsapp: true, sms: true },
  finance: { inApp: true, email: true, whatsapp: false, sms: false },
  care: { inApp: true, email: false, whatsapp: true, sms: false },
  system: { inApp: true, email: false, whatsapp: false, sms: false },
  quietHours: true,
  rules: { followupReminder: true, followupOverdue: true, paymentOverdue: true, arrivalDay: true, documentsUploaded: true, quotationReceived: true },
}
const RULES = [
  ['followupReminder', 'Follow-up reminder', '30 minutes before a scheduled follow-up (coordinator)'],
  ['followupOverdue', 'Follow-up overdue', 'Coordinator and Super Admin, the day after it was due'],
  ['paymentOverdue', 'Payment overdue', 'Finance team and patient, the day after the due date'],
  ['arrivalDay', 'Arrival day', 'Driver, coordinator and hospital desk, on the morning of arrival'],
  ['documentsUploaded', 'Documents uploaded', 'Coordinator, when a patient or agent uploads a file'],
  ['quotationReceived', 'Quotation received', 'Coordinator, when a hospital sends a quotation'],
]
const TABS = [{ value: 'inbox', label: 'Inbox', icon: Inbox }, { value: 'sent', label: 'Sent', icon: Megaphone }, { value: 'settings', label: 'Delivery settings', icon: Settings2 }]
const selectPrefs = (s) => s.settings.notificationPrefs

export default function NotificationsCenter() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((x) => x.value === params.get('tab')) ? params.get('tab') : 'inbox'
  const goTab = (v) => setParams(v === 'inbox' ? {} : { tab: v }, { replace: true })
  const toast = useToast()
  const list = useRoleNotifications('admin')
  const unread = list.filter((n) => !n.read).length
  const [sending, setSending] = useState(false)

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.notifications')} description="Every alert across patients, hospitals, travel and payments — and the messages your team sends out."
        actions={<>
          <Button variant="secondary" icon={CheckCheck} disabled={!unread} onClick={() => { markAllRead('admin'); toast('All notifications marked as read') }}>Mark all read</Button>
          <Button icon={Send} onClick={() => setSending(true)}>Send notification</Button>
        </>} />
      <div className="mb-5 hidden md:block"><Tabs value={tab} onChange={goTab} tabs={TABS.map((x) => ({ ...x, count: x.value === 'inbox' ? unread || undefined : undefined }))} /></div>
      <PillTabs className="mb-4 md:hidden" value={tab} onChange={goTab} tabs={TABS.map((x) => ({ value: x.value, label: x.label, count: x.value === 'inbox' ? unread || undefined : undefined }))} />
      {tab === 'inbox' && <InboxTab list={list} />}
      {tab === 'sent' && <SentTab onSend={() => setSending(true)} />}
      {tab === 'settings' && <SettingsTab />}
      <SendModal open={sending} onClose={() => setSending(false)} onSent={() => goTab('sent')} />
    </div>
  )
}

/* ============================== Inbox ============================== */
function InboxTab({ list }) {
  const navigate = useNavigate()
  const toast = useToast()
  const confirm = useConfirm()
  const [group, setGroup] = useState('all')
  const [stat, setStat] = useState('all')
  const [q, setQ] = useState('')

  const rows = useMemo(() => list
    .filter((n) => (group === 'all' || groupOf(n.type).key === group)
      && (stat === 'all' || (stat === 'unread' && !n.read) || (stat === 'today' && diffDays(n.time) === 0) || (stat === 'action' && !n.read && ACTION_TYPES.includes(n.type)) || (stat === 'week' && diffDays(n.time) > -7))
      && (!q || `${n.title} ${n.body}`.toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => new Date(b.time) - new Date(a.time)), [list, group, stat, q])

  const buckets = []
  rows.forEach((n) => {
    const dd = diffDays(n.time)
    const label = dd === 0 ? 'Today' : dd === -1 ? 'Yesterday' : dd > -7 ? 'Earlier this week' : 'Older'
    if (!buckets.length || buckets[buckets.length - 1].label !== label) buckets.push({ label, items: [] })
    buckets[buckets.length - 1].items.push(n)
  })

  const open = (n) => { actions.update('notifications', n.id, { read: true }); if (n.link) navigate(n.link) }
  const toggleRead = (n) => actions.update('notifications', n.id, { read: !n.read })
  const dismiss = (n) => { actions.remove('notifications', n.id); toast('Notification dismissed', { type: 'info' }) }
  const clearRead = async () => {
    const read = list.filter((n) => n.read)
    if (!read.length) { toast('Nothing to clear — no read notifications', { type: 'info' }); return }
    if (!(await confirm({ title: `Clear ${read.length} read notifications?`, message: 'Unread ones stay. This only affects your inbox.', confirmLabel: 'Clear', tone: 'danger' }))) return
    const ids = new Set(read.map((n) => n.id))
    actions.replace('notifications', getState().data.notifications.filter((n) => !ids.has(n.id)))
    toast(`${read.length} notifications cleared`)
  }
  const unreadIn = (key) => list.filter((n) => !n.read && (key === 'all' || groupOf(n.type).key === key)).length

  return (
    <div>
      <StatStrip active={stat} onPick={setStat} items={[
        { key: 'unread', label: 'Unread', value: list.filter((n) => !n.read).length, dot: 'bg-gold-500', tone: 'gold', hint: `of ${list.length} in the inbox` },
        { key: 'action', label: 'Needs action', value: list.filter((n) => !n.read && ACTION_TYPES.includes(n.type)).length, dot: 'bg-rose-500', tone: 'rose', hint: 'Enquiries, overdue, payments, pickups' },
        { key: 'today', label: 'Today', value: list.filter((n) => diffDays(n.time) === 0).length, dot: 'bg-brand-500', hint: 'Received since midnight' },
        { key: 'week', label: 'Last 7 days', value: list.filter((n) => diffDays(n.time) > -7).length, dot: 'bg-sky-500', hint: 'All categories' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={group} onChange={setGroup} tabs={[{ value: 'all', label: 'All', count: unreadIn('all') || undefined }, ...NOTIFICATION_GROUPS.filter((g) => g.key !== 'system').map((g) => ({ value: g.key, label: g.label, count: unreadIn(g.key) || undefined }))]} />
        <div className="flex w-full gap-2 sm:ms-auto sm:w-auto">
          <SearchInput value={q} onChange={setQ} placeholder="Search notifications…" className="w-full sm:w-60" />
          <Button size="sm" variant="secondary" icon={Trash2} onClick={clearRead}>Clear read</Button>
        </div>
      </div>
      <Card padded={false} className="overflow-hidden">
        {rows.length === 0 && <EmptyState icon={BellOff} title="Nothing here" description="No notifications match these filters." />}
        {buckets.map((b) => (
          <div key={b.label}>
            <p className="border-b border-line bg-canvas/70 px-5 py-2 text-2xs font-semibold uppercase tracking-wide text-ink-500">{b.label}</p>
            <ul className="divide-y divide-line/70">
              {b.items.map((n) => {
                const [Icon, tone] = NOTIFICATION_ICON[n.type] ?? NOTIFICATION_ICON.info
                return (
                  <li key={n.id} className={cn('group flex items-start gap-3 px-4 py-3.5 transition hover:bg-canvas/60 sm:px-5', !n.read && 'bg-mint-soft/60')}>
                    <button type="button" onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-3 text-start">
                      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', tone)}><Icon size={17} /></span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2">
                          <span className={cn('text-[13.5px]', n.read ? 'font-medium text-ink-700' : 'font-semibold text-ink-900')}>{n.title}</span>
                          <span className="text-2xs text-ink-400">{groupOf(n.type).label}</span>
                        </span>
                        <span className="mt-0.5 block text-[13px] leading-relaxed text-ink-500">{n.body}</span>
                        <span className="mt-1 block text-2xs text-ink-400">{timeAgo(n.time)} · {formatTime(n.time)}</span>
                      </span>
                    </button>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {!n.read && <span className="me-1 h-2 w-2 rounded-full bg-brand-500" aria-label="Unread" />}
                      <Button variant="ghost" size="icon-sm" icon={n.read ? Mail : MailOpen} aria-label={n.read ? 'Mark as unread' : 'Mark as read'} onClick={() => toggleRead(n)} />
                      <Button variant="ghost" size="icon-sm" icon={X} aria-label="Dismiss" onClick={() => dismiss(n)} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </Card>
    </div>
  )
}

/* ============================== Sent ============================== */
function SentTab({ onSend }) {
  const d = useData()
  const list = [...(d.broadcasts ?? [])].sort((a, b) => new Date(b.time) - new Date(a.time))
  const AUD = { patient: 'Patients', agent: 'Agents', hospital: 'Hospitals' }
  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
        <div><p className="text-sm font-semibold text-ink-900">Sent by the team</p><p className="text-xs text-ink-500">Announcements and manual reminders · {list.length}</p></div>
        <Button size="sm" icon={Send} onClick={onSend}>Send notification</Button>
      </div>
      {list.length === 0 ? <EmptyState icon={Megaphone} title="Nothing sent yet" description="Announcements you send appear here." /> : (
        <ul className="divide-y divide-line/70">
          {list.map((b) => (
            <li key={b.id} className="flex flex-wrap items-start gap-3 px-5 py-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-700"><Megaphone size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-semibold text-ink-900">{b.title}</p>
                <p className="mt-0.5 text-[13px] text-ink-500">{b.body}</p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <Badge size="sm" tone="info">{AUD[b.audience] ?? b.audience}: {b.recipients}</Badge>
                  {b.channels.map((c) => <Badge key={c} size="sm" tone="neutral">{c}</Badge>)}
                </div>
              </div>
              <p className="shrink-0 text-end text-2xs text-ink-400">{formatDateTime(b.time)}<br />by {b.sentBy}</p>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/* ============================== Delivery settings ============================== */
function SettingsTab() {
  const toast = useToast()
  const saved = useStore(selectPrefs)
  const prefs = { ...DEFAULT_PREFS, ...saved, rules: { ...DEFAULT_PREFS.rules, ...saved?.rules } }
  const save = (patch, msg) => { actions.setSettings({ notificationPrefs: { ...prefs, ...patch } }); if (msg) toast(msg) }
  const setCell = (g, ch, v) => save({ [g]: { ...prefs[g], [ch]: v } })
  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.4fr_1fr]">
      <Card padded={false} className="min-w-0 overflow-hidden">
        <div className="px-5 pt-5"><CardHeader title="Where each alert reaches you" subtitle="Saved automatically. Email, WhatsApp and SMS are simulated in this demo." /></div>
        <div className="scroll-thin overflow-x-auto border-t border-line">
          <table className="w-full min-w-[520px] text-[13px]">
            <thead><tr className="bg-canvas/70 text-xs text-ink-500"><th className="px-5 py-2.5 text-start font-semibold">Category</th>{CHANNELS.map(([k, l, Icon]) => <th key={k} className="px-3 py-2.5 font-semibold"><span className="inline-flex items-center gap-1"><Icon size={13} />{l}</span></th>)}</tr></thead>
            <tbody>
              {NOTIFICATION_GROUPS.map((g) => (
                <tr key={g.key} className="border-t border-line/70">
                  <td className="px-5 py-3"><p className="font-semibold text-ink-900">{g.label}</p><p className="text-2xs text-ink-500">{g.types.join(', ')}</p></td>
                  {CHANNELS.map(([k, l]) => (
                    <td key={k} className="px-3 py-3 text-center">
                      <span className="inline-flex"><Checkbox checked={prefs[g.key]?.[k]} disabled={k === 'inApp' && g.key === 'system'} onChange={(v) => setCell(g.key, k, v)} /></span>
                      <span className="sr-only">{l} for {g.label}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="border-t border-line p-5">
          <Switch checked={prefs.quietHours} onChange={(v) => save({ quietHours: v }, v ? 'Quiet hours on' : 'Quiet hours off')} label={<span className="inline-flex items-center gap-1.5"><Moon size={14} />Quiet hours, 22:00–07:00 IST</span>}
            description="Non-urgent WhatsApp and SMS wait until morning. Urgent enquiries and arrival alerts still go through." />
        </div>
      </Card>
      <Card className="min-w-0">
        <CardHeader title="Automatic alerts" subtitle="What the system sends without anyone pressing a button" />
        <ul className="space-y-4">
          {RULES.map(([k, l, sub]) => (
            <li key={k}><Switch checked={prefs.rules[k]} onChange={(v) => save({ rules: { ...prefs.rules, [k]: v } }, `${l} ${v ? 'on' : 'off'}`)} label={l} description={sub} /></li>
          ))}
        </ul>
        <Button className="mt-5" size="sm" variant="ghost" onClick={() => { actions.setSettings({ notificationPrefs: DEFAULT_PREFS }); toast('Delivery settings reset to defaults') }}>Reset to defaults</Button>
      </Card>
    </div>
  )
}

/* ============================== Send notification ============================== */
function SendModal({ open, onClose, onSent }) {
  const d = useData()
  const toast = useToast()
  const [v, setV] = useState({})
  const set = (k, val) => setV((x) => ({ ...x, [k]: val }))
  useEffect(() => { if (open) setV({ audience: 'patient', to: '', title: '', body: '', channels: { 'In-app': true, WhatsApp: true, Email: false, SMS: false } }) }, [open])
  if (!open || !v.channels) return null
  const recipients = v.audience === 'patient' ? d.patients.map((p) => ({ value: p.id, label: p.name }))
    : v.audience === 'agent' ? d.agents.map((a) => ({ value: a.id, label: `${a.name} — ${a.company}` }))
      : d.hospitals.map((h) => ({ value: h.id, label: h.name }))
  const allLabel = { patient: 'All active patients', agent: 'All agents', hospital: 'All partner hospitals' }[v.audience]
  const send = () => {
    if (!v.title.trim() || !v.body.trim()) { toast('Add a title and a message', { type: 'error' }); return }
    const channels = Object.keys(v.channels).filter((c) => v.channels[c])
    if (!channels.length) { toast('Pick at least one channel', { type: 'error' }); return }
    const toAll = !v.to
    const name = toAll ? allLabel : recipients.find((r) => r.value === v.to)?.label.split(' — ')[0]
    const demoRef = DEMO_USERS[v.audience]?.refId
    // Only the demo account of that role has a portal to receive it in this prototype.
    if (channels.includes('In-app') && (toAll || v.to === demoRef)) actions.notify({ type: 'info', audience: v.audience, title: v.title.trim(), body: v.body.trim(), link: v.audience === 'patient' ? '/patient' : v.audience === 'agent' ? '/agent' : '/hospital' })
    actions.add('broadcasts', { id: nextId('broadcasts', 'BC-'), audience: v.audience, recipients: name, title: v.title.trim(), body: v.body.trim(), channels, sentBy: getState().session?.name ?? 'Super Admin', time: new Date().toISOString() }, { prepend: true })
    if (v.audience === 'patient' && v.to) actions.logActivity(v.to, 'Notification sent', `${v.title.trim()} · ${channels.join(', ')}`)
    toast('Notification sent', { description: `${name} · ${channels.join(', ')} (demo)` })
    onClose(); onSent?.()
  }
  return (
    <Modal open onClose={onClose} title="Send notification" subtitle="Announcement or reminder to patients, agents or hospitals" icon={Send}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button icon={Send} onClick={send}>Send</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Audience" value={v.audience} onChange={(e) => { set('audience', e.target.value); set('to', '') }} options={[{ value: 'patient', label: 'Patients' }, { value: 'agent', label: 'Agents' }, { value: 'hospital', label: 'Hospitals' }]} />
        <Select label="Recipient" value={v.to} placeholder={allLabel} onChange={(e) => set('to', e.target.value)} options={recipients} />
        <Input label="Title" required wrapperClassName="sm:col-span-2" value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Clinic closed on Friday for Jumu'ah until 14:00" data-autofocus />
        <Textarea label="Message" required wrapperClassName="sm:col-span-2" rows={3} value={v.body} onChange={(e) => set('body', e.target.value)} />
        <div className="sm:col-span-2">
          <p className="label-base mb-2">Channels</p>
          <div className="flex flex-wrap gap-4">{Object.keys(v.channels).map((c) => <Checkbox key={c} checked={v.channels[c]} label={c} onChange={(x) => set('channels', { ...v.channels, [c]: x })} />)}</div>
        </div>
        <p className="rounded-lg bg-canvas px-3 py-2 text-2xs text-ink-500 sm:col-span-2">Do not include diagnoses or test results in broadcast messages — share medical details only inside the patient's case.</p>
      </div>
    </Modal>
  )
}
