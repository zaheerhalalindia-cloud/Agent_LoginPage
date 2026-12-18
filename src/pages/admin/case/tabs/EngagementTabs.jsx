import { invoiceTotals } from '@/components/finance/InvoicePreview'
import { syncInvoice } from '@/components/finance/FinanceModals'
import { useMemo, useRef, useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  MessagesSquare, Send, Paperclip, CalendarPlus, Check, CreditCard, Plus, Receipt, Star, MessageSquareWarning, Activity, StickyNote, FileText,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState, nextId } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useMoney } from '@/i18n'
import { FOLLOWUP_STAGES } from '@/data'
import { formatDate, formatDateTime, timeAgo, relativeDay, diffDays, dayOffset } from '@/lib/dates'
import { Avatar, Badge, Button, Card, PriorityBadge, StatusBadge, Textarea, Timeline, useToast } from '@/components/ui'
import { ScheduleFollowUpModal } from '@/components/patients/PatientModals'
import { TabSection, EmptyTab, KV, StatusMenu, FormModal } from '../kit'

const log = (p, a, d) => actions.logActivity(p.id, a, d)

/* ============================== Communication ============================== */
export function CommunicationTab({ c }) {
  const p = c.patient
  const toast = useToast()
  const [text, setText] = useState('')
  const endRef = useRef(null)
  const conv = c.conversation
  const messages = useMemo(() => (conv ? c.data.messages.filter((m) => m.conversationId === conv.id).sort((a, b) => new Date(a.time) - new Date(b.time)) : []), [c.data.messages, conv])
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }) }, [messages.length])

  const send = () => {
    if (!text.trim()) return
    let id = conv?.id
    if (!id) {
      id = nextId('conversations', 'CV-')
      actions.add('conversations', { id, kind: 'patient', refId: p.id, title: p.name, unread: 0, channel: 'WhatsApp' })
    }
    actions.add('messages', { id: `M-${Date.now()}`, conversationId: id, from: 'me', author: getState().session?.name, text: text.trim(), time: new Date().toISOString() }, { prepend: false })
    log(p, 'Message sent', text.trim().slice(0, 80))
    setText('')
    toast('Message sent on WhatsApp', { description: 'Demo — no real message was sent' })
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
      <Card padded={false} className="flex h-[520px] flex-col overflow-hidden">
        <div className="flex items-center gap-3 border-b border-line px-5 py-3">
          <Avatar name={p.name} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-900">{p.name}</p>
            <p className="text-xs text-ink-500">{conv?.channel ?? 'WhatsApp'} · {p.whatsapp ?? p.phone}</p>
          </div>
          <Link to={conv ? `/admin/communication?c=${conv.id}` : "/admin/communication"} className="text-[13px] font-semibold text-brand-700 hover:underline">Open inbox</Link>
        </div>
        <div className="scroll-thin flex-1 space-y-3 overflow-y-auto bg-canvas/60 px-5 py-4">
          {messages.length === 0 && <p className="py-10 text-center text-[13px] text-ink-500">No messages yet. Say hello to start the conversation.</p>}
          {messages.map((m) => (
            <div key={m.id} className={cn('flex', m.from === 'me' ? 'justify-end' : 'justify-start')}>
              <div className={cn('max-w-[78%] rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-card', m.from === 'me' ? 'rounded-ee-md bg-brand-600 text-white' : 'rounded-es-md bg-white text-ink-900')}>
                {m.from === 'me' && m.author && <p className="mb-0.5 text-2xs font-semibold text-white/70">{m.author}</p>}
                <p>{m.text}</p>
                {m.attachment && (
                  <p className={cn('mt-2 flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs', m.from === 'me' ? 'bg-white/15' : 'bg-canvas')}><FileText size={13} />{m.attachment.name} · {m.attachment.size}</p>
                )}
                <p className={cn('mt-1 text-end text-2xs', m.from === 'me' ? 'text-white/60' : 'text-ink-400')}>{timeAgo(m.time)}</p>
              </div>
            </div>
          ))}
          <div ref={endRef} />
        </div>
        <div className="flex items-end gap-2 border-t border-line p-3">
          <button type="button" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink-400 hover:bg-canvas hover:text-ink-700" aria-label="Attach file" onClick={() => toast('Attachments are added from the Documents tab', { type: 'info' })}><Paperclip size={18} /></button>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
            rows={1}
            placeholder="Write a message — Enter to send"
            className="input-base max-h-28 min-h-[40px] flex-1 resize-none py-2"
          />
          <Button icon={Send} onClick={send} disabled={!text.trim()} aria-label="Send message" />
        </div>
      </Card>
      <TabSection title="Communication log" subtitle="Calls and messages from follow-ups">
        {c.followUps.length === 0 ? <p className="text-[13px] text-ink-500">No calls logged yet.</p> : (
          <Timeline items={[...c.followUps].sort((a, b) => new Date(b.date) - new Date(a.date)).map((f) => ({ id: f.id, title: `${f.method} — ${f.purpose}`, description: f.outcome ? `Outcome: ${f.outcome}${f.notes ? ` · ${f.notes}` : ''}` : f.notes, time: f.date, icon: MessagesSquare, tone: f.stage === 'Completed' ? 'brand' : 'gold' }))} />
        )}
      </TabSection>
    </div>
  )
}

/* ============================== Follow-ups ============================== */
export function FollowUpsTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = [...c.followUps].sort((a, b) => new Date(b.date) - new Date(a.date))
  const complete = (f) => { actions.update('followUps', f.id, { stage: 'Completed', outcome: f.outcome || 'Contacted' }); log(p, 'Follow-up completed', f.purpose); toast('Follow-up completed') }
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={CalendarPlus} onClick={() => setOpen(true)}>Schedule follow-up</Button></div>
      {list.length === 0 ? <EmptyTab icon={CalendarPlus} title="No follow-ups yet" description="Plan calls and messages so the patient always knows what happens next." /> : (
        <TabSection padded={false}>
          <ul className="divide-y divide-line">
            {list.map((f) => {
              const overdue = f.stage !== 'Completed' && f.nextDate && diffDays(f.nextDate) < 0
              return (
                <li key={f.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="w-24 shrink-0">
                    <p className={cn('text-xs font-semibold', overdue ? 'text-rose-700' : 'text-brand-700')}>{overdue ? 'Overdue' : relativeDay(f.date)}</p>
                    <p className="text-xs text-ink-500">{formatDateTime(f.date)}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink-900">{f.purpose}</p>
                    <p className="text-xs text-ink-500">{f.method} · {L.staff(f.coordinatorId)?.name}{f.agentId ? ` · agent ${L.agent(f.agentId)?.name}` : ''}</p>
                    {(f.notes || f.outcome) && <p className="mt-0.5 text-xs text-ink-700">{f.outcome && <b className="font-semibold">{f.outcome}. </b>}{f.notes}</p>}
                  </div>
                  <PriorityBadge priority={f.priority} />
                  <StatusMenu size="sm" status={f.stage} options={FOLLOWUP_STAGES} onChange={(s) => { actions.update('followUps', f.id, { stage: s }); toast(`Follow-up — ${s}`) }} />
                  {f.stage !== 'Completed' && <Button size="xs" variant="secondary" icon={Check} onClick={() => complete(f)}>Done</Button>}
                </li>
              )
            })}
          </ul>
        </TabSection>
      )}
      <ScheduleFollowUpModal patient={open ? p : null} onClose={() => setOpen(false)} />
    </div>
  )
}

/* ============================== Payments ============================== */
export function PaymentsTab({ c }) {
  const p = c.patient
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const invoices = c.invoices.map((inv) => {
    const { paid, balance, status } = invoiceTotals(inv, c.payments)
    return { ...inv, paid, balance, status }
  })
  const totals = invoices.reduce((s, i) => ({ total: s.total + i.total, paid: s.paid + i.paid, balance: s.balance + i.balance }), { total: 0, paid: 0, balance: 0 })
  const record = (v) => {
    const amount = Number(v.amount)
    if (!(amount > 0)) return 'Enter an amount'
    actions.add('payments', { id: nextId('payments', 'TXN-'), patientId: p.id, category: v.category, amount: v.category === 'Refund' ? -amount : amount, currency: 'USD', method: v.method, date: v.date, reference: v.reference || '—', status: v.category === 'Refund' ? 'Refunded' : 'Received', invoiceId: v.invoiceId || null })
    syncInvoice(v.invoiceId)
    log(p, 'Payment recorded', `${v.category} · ${money(amount)} · ${v.method}`)
    toast('Payment recorded', { description: money(amount) })
    return undefined
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[['Invoiced', totals.total], ['Received', totals.paid], ['Outstanding', totals.balance]].map(([k, v]) => (
          <Card key={k} className="!p-4"><p className="text-xs text-ink-500">{k}</p><p className={cn('tabular mt-1 text-xl font-bold', k === 'Outstanding' && v > 0 ? 'text-amber-700' : 'text-ink-900')}>{money(v)}</p></Card>
        ))}
      </div>
      <TabSection title="Invoices" action={<Button size="sm" icon={CreditCard} onClick={() => setOpen(true)}>Record payment</Button>} padded={false}>
        {invoices.length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No invoices yet — they are raised after the patient approves a quotation.</p> : (
          <div className="scroll-thin overflow-x-auto border-t border-line">
            <table className="w-full min-w-[640px] text-[13px]">
              <thead><tr className="bg-canvas/70 text-xs text-ink-500">{['Invoice', 'Issued', 'Due', 'Total', 'Paid', 'Balance', 'Status'].map((h) => <th key={h} className="px-4 py-2.5 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody>{invoices.map((i) => (
                <tr key={i.id} className="border-t border-line/70">
                  <td className="px-4 py-3 font-semibold text-ink-900">{i.id}</td>
                  <td className="px-4 py-3 text-ink-700">{formatDate(i.issued)}</td>
                  <td className={cn('px-4 py-3', i.balance > 0 && diffDays(i.due) < 0 ? 'font-semibold text-rose-700' : 'text-ink-700')}>{formatDate(i.due)}</td>
                  <td className="tabular px-4 py-3 text-ink-900">{money(i.total)}</td>
                  <td className="tabular px-4 py-3 text-ink-900">{money(i.paid)}</td>
                  <td className="tabular px-4 py-3 font-semibold text-ink-900">{money(i.balance)}</td>
                  <td className="px-4 py-3"><StatusBadge size="sm" status={i.status} /></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </TabSection>
      <TabSection title="Payment history" padded={false}>
        {c.payments.length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No payments yet.</p> : (
          <ul className="divide-y divide-line border-t border-line">
            {[...c.payments].sort((a, b) => new Date(b.date) - new Date(a.date)).map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className={cn('grid h-9 w-9 place-items-center rounded-xl', x.amount < 0 ? 'bg-rose-50 text-rose-700' : 'bg-mint text-brand-700')}><CreditCard size={16} /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-ink-900">{x.category} payment · {x.method}</p>
                  <p className="text-xs text-ink-500">{x.id} · ref {x.reference} · {formatDate(x.date)}{x.invoiceId ? ` · ${x.invoiceId}` : ''}</p>
                </div>
                <span className={cn('tabular text-sm font-bold', x.amount < 0 ? 'text-rose-700' : 'text-ink-900')}>{money(x.amount)}</span>
                <StatusBadge size="sm" status={x.status} />
              </li>
            ))}
          </ul>
        )}
      </TabSection>
      <FormModal open={open} onClose={() => setOpen(false)} title="Record payment" subtitle={`${p.name} · amount in USD`} icon={CreditCard} submitLabel="Record payment"
        initial={{ category: 'Partial', method: 'Bank transfer', date: dayOffset(0), invoiceId: invoices.find((i) => i.balance > 0)?.id ?? '' }}
        fields={[
          { name: 'invoiceId', label: 'Invoice', type: 'select', placeholder: 'Not linked to an invoice', options: invoices.map((i) => ({ value: i.id, label: `${i.id} — balance ${money(i.balance)}` })), span: 2 },
          { name: 'category', label: 'Type', type: 'select', options: ['Advance', 'Partial', 'Balance', 'Refund'] },
          { name: 'amount', label: 'Amount (USD)', type: 'number', min: 0, required: true },
          { name: 'method', label: 'Method', type: 'select', options: ['Bank transfer', 'Card', 'Cash (INR)', 'Cash (USD)', 'Mobile wallet'] },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'reference', label: 'Reference number', span: 2 },
        ]}
        onSubmit={record}
      />
    </div>
  )
}

/* ============================== Expenses ============================== */
export function ExpensesTab({ c }) {
  const p = c.patient
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const total = c.expenses.reduce((s, e) => s + e.amount, 0)
  const add = (v) => {
    actions.add('expenses', { id: nextId('expenses', 'EXP-'), category: v.category, patientId: p.id, vendor: v.vendor, amount: Number(v.amount), date: v.date, status: v.status, method: v.method })
    log(p, 'Expense added', `${v.category} · ${v.vendor} · ${money(Number(v.amount))}`)
    toast('Expense added')
  }
  return (
    <div className="space-y-5">
      <TabSection title="Case expenses" subtitle={`${money(total)} spent on this patient`} action={<Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Add expense</Button>} padded={false}>
        {c.expenses.length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No expenses recorded for this case.</p> : (
          <ul className="divide-y divide-line border-t border-line">
            {c.expenses.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-gold-50 text-gold-700"><Receipt size={16} /></span>
                <div className="min-w-0 flex-1"><p className="text-[13px] font-semibold text-ink-900">{e.vendor}</p><p className="text-xs text-ink-500">{e.category} · {e.method} · {formatDate(e.date)}</p></div>
                <span className="tabular text-sm font-bold text-ink-900">{money(e.amount)}</span>
                <StatusMenu size="sm" status={e.status} options={['Pending', 'Paid', 'Cancelled']} onChange={(s) => { actions.update('expenses', e.id, { status: s }); toast(`Expense ${s.toLowerCase()}`) }} />
              </li>
            ))}
          </ul>
        )}
      </TabSection>
      <FormModal open={open} onClose={() => setOpen(false)} title="Add expense" subtitle={`${p.name} · amount in USD`} icon={Receipt} submitLabel="Add expense"
        initial={{ category: 'Hospital payment', date: dayOffset(0), status: 'Pending', method: 'Bank transfer' }}
        fields={[
          { name: 'category', label: 'Category', type: 'select', options: ['Hospital payment', 'Accommodation', 'Transportation', 'Food & hospitality', 'Visa', 'Staff', 'Other'] },
          { name: 'vendor', label: 'Paid to', required: true },
          { name: 'amount', label: 'Amount (USD)', type: 'number', min: 0, required: true },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'method', label: 'Method', type: 'select', options: ['Bank transfer', 'Card', 'Cash'] },
          { name: 'status', label: 'Status', type: 'select', options: ['Pending', 'Paid'] },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Feedback & complaints ============================== */
const Stars = ({ value }) => (
  <span className="inline-flex gap-0.5" aria-label={`${value} out of 5`}>
    {[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} className={i <= value ? 'fill-gold-500 text-gold-500' : 'text-ink-200'} />)}
  </span>
)

export function FeedbackTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [fbOpen, setFbOpen] = useState(false)
  const [cmpOpen, setCmpOpen] = useState(false)
  const addFeedback = (v) => {
    actions.add('feedback', { id: nextId('feedback', 'FB-'), patientId: p.id, rating: Number(v.rating), hospitalRating: Number(v.hospitalRating), coordinatorRating: Number(v.coordinatorRating), hospitalityRating: Number(v.hospitalityRating), comment: v.comment, date: dayOffset(0), wouldRecommend: v.recommend === 'Yes' })
    log(p, 'Feedback recorded', `${v.rating}/5`)
    toast('Feedback recorded')
  }
  const addComplaint = (v) => {
    actions.add('complaints', { id: nextId('complaints', 'CMP-'), patientId: p.id, category: v.category, subject: v.subject, description: v.description, status: 'Open', priority: v.priority, assignedTo: p.coordinatorId, createdAt: dayOffset(0), resolution: '' })
    log(p, 'Complaint logged', v.subject)
    toast('Complaint logged', { type: 'warning', description: 'Assigned to the patient coordinator' })
  }
  const rateOpts = ['5', '4', '3', '2', '1'].map((n) => ({ value: n, label: `${n} star${n === '1' ? '' : 's'}` }))
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      <TabSection title="Feedback" action={<Button size="sm" variant="secondary" icon={Star} onClick={() => setFbOpen(true)}>Record feedback</Button>}>
        {c.feedback.length === 0 ? <p className="text-[13px] text-ink-500">No feedback yet. Collect it after discharge.</p> : c.feedback.map((f) => (
          <div key={f.id} className="space-y-3">
            <div className="flex items-center gap-3"><span className="tabular text-3xl font-bold text-ink-900">{f.rating}.0</span><Stars value={f.rating} />{f.wouldRecommend && <Badge tone="success">Would recommend</Badge>}</div>
            <p className="text-[13.5px] leading-relaxed text-ink-700">“{f.comment}”</p>
            <KV cols={3} rows={[['Hospital', <Stars key="h" value={f.hospitalRating} />], ['Coordinator', <Stars key="c" value={f.coordinatorRating} />], ['Hospitality', <Stars key="s" value={f.hospitalityRating} />]]} />
            <p className="text-xs text-ink-400">{formatDate(f.date)}</p>
          </div>
        ))}
      </TabSection>
      <TabSection title="Complaints" action={<Button size="sm" variant="secondary" icon={MessageSquareWarning} onClick={() => setCmpOpen(true)}>Log complaint</Button>} padded={false}>
        {c.complaints.length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No complaints raised.</p> : (
          <ul className="divide-y divide-line border-t border-line">
            {c.complaints.map((x) => (
              <li key={x.id} className="space-y-1.5 px-5 py-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-semibold text-ink-900">{x.subject}</p>
                  <StatusMenu size="sm" status={x.status} options={['Open', 'In Progress', 'Resolved']} onChange={(s) => { actions.update('complaints', x.id, { status: s, ...(s === 'Resolved' ? { resolution: 'Resolved by coordinator' } : {}) }); log(p, `Complaint ${s.toLowerCase()}`, x.subject); toast(`Complaint ${s.toLowerCase()}`) }} />
                </div>
                <p className="text-[13px] text-ink-700">{x.description}</p>
                <p className="text-xs text-ink-500">{x.category} · {x.priority} priority · {L.staff(x.assignedTo)?.name} · {formatDate(x.createdAt)}</p>
                {x.resolution && <p className="text-xs text-brand-700">Resolution: {x.resolution}</p>}
              </li>
            ))}
          </ul>
        )}
      </TabSection>
      <FormModal open={fbOpen} onClose={() => setFbOpen(false)} title="Record feedback" subtitle={p.name} icon={Star} submitLabel="Save feedback"
        initial={{ rating: '5', hospitalRating: '5', coordinatorRating: '5', hospitalityRating: '5', recommend: 'Yes' }}
        fields={[
          { name: 'rating', label: 'Overall', type: 'select', options: rateOpts }, { name: 'hospitalRating', label: 'Hospital', type: 'select', options: rateOpts },
          { name: 'coordinatorRating', label: 'Coordinator', type: 'select', options: rateOpts }, { name: 'hospitalityRating', label: 'Hospitality', type: 'select', options: rateOpts },
          { name: 'recommend', label: 'Would recommend us', type: 'select', options: ['Yes', 'No'] },
          { name: 'comment', label: 'Comment', type: 'textarea', required: true },
        ]}
        onSubmit={addFeedback}
      />
      <FormModal open={cmpOpen} onClose={() => setCmpOpen(false)} title="Log complaint" subtitle={p.name} icon={MessageSquareWarning} submitLabel="Log complaint"
        initial={{ category: 'Hospitality', priority: 'Medium' }}
        fields={[
          { name: 'subject', label: 'Subject', required: true, span: 2 },
          { name: 'category', label: 'Category', type: 'select', options: ['Hospitality', 'Accommodation', 'Transport', 'Hospital care', 'Billing', 'Coordinator', 'Other'] },
          { name: 'priority', label: 'Priority', type: 'select', options: ['Low', 'Medium', 'High'] },
          { name: 'description', label: 'What happened', type: 'textarea', required: true },
        ]}
        onSubmit={addComplaint}
      />
    </div>
  )
}

/* ============================== Activity timeline ============================== */
export function ActivityTab({ c }) {
  const p = c.patient
  const toast = useToast()
  const [note, setNote] = useState('')
  const items = useMemo(() => [...c.activities].sort((a, b) => new Date(b.time) - new Date(a.time)), [c.activities])
  const add = () => {
    if (!note.trim()) return
    log(p, 'Internal note', note.trim())
    setNote('')
    toast('Note added to the timeline')
  }
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.6fr_1fr]">
      <TabSection title="Activity timeline" subtitle={`${items.length} entries · every change to this case is recorded`}>
        {items.length === 0 ? <p className="text-[13px] text-ink-500">No activity yet.</p> : (
          <Timeline items={items.map((a) => ({ id: a.id, title: a.action, description: a.detail, time: a.time, by: a.by, icon: a.action === 'Internal note' ? StickyNote : Activity, tone: a.action === 'Internal note' ? 'gold' : 'brand' }))} />
        )}
      </TabSection>
      <TabSection title="Internal note" subtitle="Visible to staff only — never shown to the patient or hospital">
        <Textarea rows={5} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Family prefers calls after Asr prayer" />
        <div className="mt-3 flex justify-end"><Button size="sm" icon={Plus} onClick={add} disabled={!note.trim()}>Add note</Button></div>
        <KV className="mt-5 border-t border-line pt-4" cols={2} rows={[['Case opened', formatDate(p.createdAt)], ['Last activity', timeAgo(p.lastActivity)]]} />
      </TabSection>
    </div>
  )
}

