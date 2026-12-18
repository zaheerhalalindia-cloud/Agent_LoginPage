import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, CreditCard, Send, FolderOpen, Printer, FilePlus2, ShieldCheck, Paperclip, Check, X, Wallet, Undo2, Plus, ArrowRight } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useMoney } from '@/i18n'
import { formatDate, diffDays, relativeDay, dayOffset } from '@/lib/dates'
import { formatMoney } from '@/lib/currency'
import { downloadCSV } from '@/lib/export'
import { Button, Card, DataTable, EmptyState, PillTabs, SearchInput, Select, StatusBadge, useConfirm, useToast } from '@/components/ui'
import { invoiceableQuotes, notifyFinance, PAYMENT_METHODS, ProcessRefundModal, VerifyPaymentModal } from '@/components/finance/FinanceModals'
import { RowMenu } from '../case/kit'
import { StatStrip, PatientCell } from '../clinical/shared'

const sum = (rows, f = (x) => x.amount) => rows.reduce((s, x) => s + f(x), 0)
const match = (q, ...vals) => !q || vals.some((v) => String(v ?? '').toLowerCase().includes(q.toLowerCase()))
const isFile = (s) => /\.(pdf|jpe?g|png)$/i.test(s ?? '')

/* ============================== Invoices ============================== */
export function InvoicesTab({ f, openPreview, openRecord, openCreate }) {
  const money = useMoney()
  const toast = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const P = (id) => f.d.patients.find((p) => p.id === id)
  const ready = invoiceableQuotes(f.d)
  const rows = useMemo(() => f.invoices
    .filter((i) => (tab === 'all' || (tab === 'open' ? i.balance > 0 : i.status === tab)) && match(q, i.id, P(i.patientId)?.name, i.quotationId))
    .sort((a, b) => new Date(b.issued) - new Date(a.issued)), [f, tab, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const count = (s) => f.invoices.filter((i) => (s === 'all' ? true : s === 'open' ? i.balance > 0 : i.status === s)).length

  const remind = (i) => {
    const p = P(i.patientId)
    actions.update('invoices', i.id, { remindedOn: dayOffset(0) })
    actions.logActivity(i.patientId, 'Payment reminder sent', `${i.id} · balance ${money(i.balance)}`)
    notifyFinance(p, `Payment reminder — ${i.id}`, `Balance ${money(i.balance)} is due ${relativeDay(i.due).toLowerCase()}. Bank details are on the invoice.`, { agentToo: true })
    toast('Reminder sent', { description: `${p?.name} · email + WhatsApp (demo)` })
  }

  const columns = [
    { key: 'id', header: 'Invoice', sortable: true, render: (i) => <div><p className="tabular font-semibold text-ink-900">{i.id}</p><p className="text-2xs text-ink-500">Issued {formatDate(i.issued)}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (i) => P(i.patientId)?.name, render: (i) => <PatientCell patient={P(i.patientId)} tab="payments" /> },
    { key: 'due', header: 'Due', sortable: true, sortValue: (i) => new Date(i.due).getTime(), render: (i) => <div><p className={cn('text-[13px]', i.status === 'Overdue' ? 'font-semibold text-rose-700' : 'text-ink-700')}>{formatDate(i.due)}</p><p className="text-2xs text-ink-500">{i.balance > 0 ? relativeDay(i.due) : 'Settled'}</p></div> },
    { key: 'total', header: 'Total', sortable: true, align: 'end', render: (i) => <span className="tabular text-ink-900">{money(i.total)}</span> },
    { key: 'paid', header: 'Paid', sortable: true, align: 'end', render: (i) => <span className="tabular text-ink-700">{money(i.paid)}</span> },
    { key: 'balance', header: 'Balance', sortable: true, align: 'end', render: (i) => <span className={cn('tabular font-bold', i.balance > 0 ? 'text-ink-900' : 'text-ink-400')}>{money(i.balance)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (i) => <StatusBadge size="sm" status={i.status} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (i) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Button size="xs" variant="secondary" icon={Eye} onClick={() => openPreview(i)}>View</Button>
          {i.balance > 0 && <Button size="xs" icon={CreditCard} onClick={() => openRecord({ invoiceId: i.id })}>Pay</Button>}
          <RowMenu items={[
            { label: 'Preview & print', icon: Printer, onClick: () => openPreview(i) },
            ...(i.balance > 0 ? [{ label: 'Send payment reminder', icon: Send, onClick: () => remind(i) }] : []),
            { label: 'Open patient case', icon: FolderOpen, onClick: () => navigate(`/admin/cases/${i.patientId}?tab=payments`) },
          ]} />
        </div>
      ),
    },
  ]

  return (
    <div>
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'open', label: 'Outstanding', value: money(f.outstanding, { compact: true }), dot: 'bg-sky-500', hint: `${count('open')} open invoices` },
        { key: 'Overdue', label: 'Overdue', value: money(sum(f.overdue, (i) => i.balance), { compact: true }), dot: 'bg-rose-500', tone: f.overdue.length ? 'rose' : undefined, hint: `${f.overdue.length} invoices` },
        { key: 'Paid', label: 'Paid in full', value: count('Paid'), dot: 'bg-brand-500', hint: money(sum(f.invoices.filter((i) => i.status === 'Paid'), (i) => i.total), { compact: true }) },
        { label: 'Invoiced to date', value: money(f.billed, { compact: true }), dot: 'bg-gold-500', hint: `${f.invoices.length} invoices` },
      ]} />
      {ready.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-gold-200 bg-gold-50/60 px-4 py-3">
          <FilePlus2 size={18} className="text-gold-700" />
          <p className="min-w-0 flex-1 text-[13px] text-ink-700"><span className="font-semibold text-ink-900">{ready.length} approved {ready.length === 1 ? 'quotation is' : 'quotations are'} ready to invoice</span> · {money(sum(ready, (x) => x.remaining))} not yet billed</p>
          <Button size="sm" variant="gold" icon={FilePlus2} onClick={openCreate}>Create invoice</Button>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={tab} onChange={setTab} tabs={[['all', 'All'], ['open', 'Open'], ['Unpaid', 'Unpaid'], ['Partially Paid', 'Partially paid'], ['Overdue', 'Overdue'], ['Paid', 'Paid']].map(([value, label]) => ({ value, label, count: count(value) }))} />
        <SearchInput value={q} onChange={setQ} placeholder="Invoice, patient, quotation…" className="w-full sm:ms-auto sm:w-64" />
        <Button size="sm" variant="secondary" onClick={() => { downloadCSV('invoices.csv', rows, [{ key: 'id', header: 'Invoice' }, { header: 'Patient', value: (i) => P(i.patientId)?.name }, { key: 'issued', header: 'Issued' }, { key: 'due', header: 'Due' }, { key: 'total', header: 'Total (USD)' }, { key: 'paid', header: 'Paid (USD)' }, { key: 'balance', header: 'Balance (USD)' }, { key: 'status', header: 'Status' }]); toast(`Exported ${rows.length} invoices`) }}>Export</Button>
      </div>
      <DataTable rows={rows} columns={columns} dense pageSize={10} onRowClick={openPreview} initialSort={{ key: 'id', dir: 'desc' }} />
    </div>
  )
}

/* ============================== Payments (transactions) ============================== */
export function TransactionsTab({ f, openRecord }) {
  const money = useMoney()
  const toast = useToast()
  const [tab, setTab] = useState(f.pendingVerification.length ? 'Pending' : 'all')
  const [method, setMethod] = useState('')
  const [q, setQ] = useState('')
  const [verify, setVerify] = useState(null)
  const P = (id) => f.d.patients.find((p) => p.id === id)
  const all = f.d.payments
  const rows = useMemo(() => all
    .filter((x) => (tab === 'all' || x.status === tab) && (!method || x.method === method) && match(q, x.id, x.reference, x.invoiceId, P(x.patientId)?.name))
    .sort((a, b) => new Date(b.date) - new Date(a.date)), [all, tab, method, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const count = (s) => (s === 'all' ? all.length : all.filter((x) => x.status === s).length)
  const thisMonth = all.filter((x) => x.status === 'Received' && x.amount > 0 && diffDays(x.date) > -30 && diffDays(x.date) <= 0)
  const foreign = all.filter((x) => x.currency && x.currency !== 'USD')
  const methods = [...new Set([...PAYMENT_METHODS, ...all.map((x) => x.method)])]

  const columns = [
    { key: 'id', header: 'Transaction', sortable: true, render: (x) => <div><p className="tabular font-semibold text-ink-900">{x.id}</p><p className="text-2xs text-ink-500">{formatDate(x.date)}{diffDays(x.date) > 0 ? ' · expected' : ''}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (x) => P(x.patientId)?.name, render: (x) => <PatientCell patient={P(x.patientId)} tab="payments" sub={`${x.category}${x.invoiceId ? ` · ${x.invoiceId}` : ''}`} /> },
    {
      key: 'amount', header: 'Amount', sortable: true, align: 'end', render: (x) => (
        <div className="text-end">
          <p className={cn('tabular font-bold', x.amount < 0 ? 'text-rose-700' : 'text-ink-900')}>{money(x.amount)}</p>
          {x.currency && x.currency !== 'USD' && x.originalAmount != null && <p className="tabular text-2xs text-ink-500">paid {formatMoney(x.originalAmount, x.currency, { from: x.currency })}</p>}
        </div>
      ),
    },
    {
      key: 'method', header: 'Method · reference', sortable: true, render: (x) => (
        <div className="min-w-0">
          <p className="text-[13px] text-ink-900">{x.method}</p>
          <p className="flex max-w-[180px] items-center gap-1 truncate text-2xs text-ink-500">{isFile(x.reference) && <Paperclip size={11} className="shrink-0" />}{x.reference}</p>
        </div>
      ),
    },
    { key: 'status', header: 'Status', sortable: true, render: (x) => <div><StatusBadge size="sm" status={x.status} />{x.verifiedBy && <p className="mt-0.5 text-2xs text-ink-400">by {x.verifiedBy}</p>}</div> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (x) => (
        <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
          {x.status === 'Pending' && <Button size="xs" icon={ShieldCheck} onClick={() => setVerify(x)}>Verify</Button>}
        </div>
      ),
    },
  ]

  return (
    <div>
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'Pending', label: 'To verify', value: f.pendingVerification.length, dot: 'bg-amber-500', tone: f.pendingVerification.length ? 'gold' : undefined, hint: money(sum(f.pendingVerification), { compact: true }) },
        { key: 'Received', label: 'Received · last 30 days', value: money(sum(thisMonth), { compact: true }), dot: 'bg-brand-500', hint: `${thisMonth.length} payments` },
        { label: 'Paid in other currencies', value: foreign.length, dot: 'bg-sky-500', hint: [...new Set(foreign.map((x) => x.currency))].join(', ') || 'All in USD so far' },
        { key: 'Refunded', label: 'Refunded', value: money(-sum(all.filter((x) => x.status === 'Refunded')), { compact: true }), dot: 'bg-rose-500', hint: `${count('Refunded')} payouts` },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={tab} onChange={setTab} tabs={[['all', 'All'], ['Pending', 'To verify'], ['Received', 'Received'], ['Refunded', 'Refunded'], ['Rejected', 'Not received']].map(([value, label]) => ({ value, label, count: count(value) }))} />
        <div className="flex w-full flex-wrap gap-2 sm:ms-auto sm:w-auto">
          <Select size="sm" wrapperClassName="w-full sm:w-44" value={method} onChange={(e) => setMethod(e.target.value)} placeholder="All methods" options={methods} />
          <SearchInput value={q} onChange={setQ} placeholder="Txn, reference, patient…" className="w-full sm:w-56" />
          <Button size="sm" variant="secondary" onClick={() => { downloadCSV('payments.csv', rows, [{ key: 'id', header: 'Transaction' }, { header: 'Patient', value: (x) => P(x.patientId)?.name }, { key: 'invoiceId', header: 'Invoice' }, { key: 'category', header: 'Type' }, { key: 'amount', header: 'Amount (USD)' }, { key: 'currency', header: 'Paid currency' }, { key: 'originalAmount', header: 'Paid amount' }, { key: 'method', header: 'Method' }, { key: 'reference', header: 'Reference' }, { key: 'date', header: 'Date' }, { key: 'status', header: 'Status' }]); toast(`Exported ${rows.length} payments`) }}>Export</Button>
          <Button size="sm" icon={Plus} onClick={() => openRecord({})}>Record</Button>
        </div>
      </div>
      <DataTable rows={rows} columns={columns} dense pageSize={10} onRowClick={(x) => x.status === 'Pending' && setVerify(x)} />
      <VerifyPaymentModal payment={verify} onClose={() => setVerify(null)} />
    </div>
  )
}

/* ============================== Refunds ============================== */
const REFUND_FLOW = [['Requested', 'Coordinator raises the request'], ['Approved', 'Super Admin approves'], ['Completed', 'Finance pays it out']]

export function RefundsTab({ f, openRefund }) {
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const [tab, setTab] = useState('all')
  const [processing, setProcessing] = useState(null)
  const P = (id) => f.d.patients.find((p) => p.id === id)
  const all = f.d.refunds
  const rows = all.filter((r) => tab === 'all' || r.status === tab).sort((a, b) => new Date(b.date) - new Date(a.date))
  const count = (s) => (s === 'all' ? all.length : all.filter((r) => r.status === s).length)

  const approve = async (r) => {
    if (!(await confirm({ title: `Approve refund ${r.id}?`, message: `${money(r.amount)} to ${P(r.patientId)?.name}. Finance can then pay it out.`, confirmLabel: 'Approve refund' }))) return
    actions.update('refunds', r.id, { status: 'Approved', approvedOn: dayOffset(0) })
    actions.logActivity(r.patientId, 'Refund approved', `${r.id} · ${money(r.amount)}`)
    notifyFinance(P(r.patientId), 'Refund approved', `Your refund of ${money(r.amount)} is approved and will be paid out shortly.`)
    toast('Refund approved', { description: 'Ready to pay out' })
  }
  const reject = async (r) => {
    if (!(await confirm({ title: `Reject refund ${r.id}?`, message: 'The coordinator will be told to explain the decision to the patient.', confirmLabel: 'Reject', tone: 'danger' }))) return
    actions.update('refunds', r.id, { status: 'Rejected', rejectedOn: dayOffset(0) })
    actions.logActivity(r.patientId, 'Refund rejected', r.id)
    toast('Refund rejected', { type: 'info' })
  }

  const columns = [
    { key: 'id', header: 'Refund', sortable: true, render: (r) => <div><p className="tabular font-semibold text-ink-900">{r.id}</p><p className="text-2xs text-ink-500">{formatDate(r.date)}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (r) => P(r.patientId)?.name, render: (r) => <PatientCell patient={P(r.patientId)} tab="payments" /> },
    { key: 'reason', header: 'Reason', render: (r) => <p className="max-w-[260px] truncate text-[13px] text-ink-700" title={r.reason}>{r.reason}</p> },
    { key: 'amount', header: 'Amount', sortable: true, align: 'end', render: (r) => <span className="tabular font-bold text-ink-900">{money(r.amount)}</span> },
    { key: 'method', header: 'Method', render: (r) => <div><p className="text-[13px] text-ink-900">{r.method}</p>{r.reference && <p className="text-2xs text-ink-500">ref {r.reference}</p>}</div> },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge size="sm" status={r.status} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (r) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {r.status === 'Requested' && <><Button size="xs" icon={Check} onClick={() => approve(r)}>Approve</Button><Button size="xs" variant="ghost" icon={X} aria-label="Reject" onClick={() => reject(r)} /></>}
          {r.status === 'Approved' && <Button size="xs" variant="gold" icon={Wallet} onClick={() => setProcessing(r)}>Pay out</Button>}
          {r.status === 'Completed' && <span className="text-2xs text-ink-500">Paid {formatDate(r.processedOn ?? r.date)}</span>}
        </div>
      ),
    },
  ]

  return (
    <div>
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'Requested', label: 'Awaiting approval', value: count('Requested'), dot: 'bg-amber-500', tone: count('Requested') ? 'gold' : undefined, hint: money(sum(all.filter((r) => r.status === 'Requested')), { compact: true }) },
        { key: 'Approved', label: 'Approved, to pay out', value: count('Approved'), dot: 'bg-sky-500', hint: money(sum(all.filter((r) => r.status === 'Approved')), { compact: true }) },
        { key: 'Completed', label: 'Refunded', value: money(f.refunds, { compact: true }), dot: 'bg-brand-500', hint: `${count('Completed')} completed` },
        { key: 'Rejected', label: 'Rejected', value: count('Rejected'), dot: 'bg-rose-500', hint: 'Explained to the patient' },
      ]} />
      <Card className="mb-4 !p-4">
        <div className="flex flex-wrap items-center gap-3">
          <ol className="flex min-w-0 flex-1 flex-wrap items-center gap-2 text-[13px]">
            {REFUND_FLOW.map(([s, sub], i) => (
              <li key={s} className="flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-mint text-2xs font-bold text-brand-700">{i + 1}</span>
                <span><span className="font-semibold text-ink-900">{s}</span> <span className="text-ink-500">· {sub}</span></span>
                {i < REFUND_FLOW.length - 1 && <ArrowRight size={14} className="text-ink-300 rtl:rotate-180" />}
              </li>
            ))}
          </ol>
          <Button size="sm" icon={Undo2} onClick={openRefund}>Request refund</Button>
        </div>
      </Card>
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={[['all', 'All'], ['Requested', 'Requested'], ['Approved', 'Approved'], ['Completed', 'Completed'], ['Rejected', 'Rejected']].map(([value, label]) => ({ value, label, count: count(value) }))} />
      <DataTable rows={rows} columns={columns} dense pageSize={10} empty={<EmptyState icon={Undo2} title="No refunds here" description="Refund requests appear here once a coordinator raises one." />} />
      <ProcessRefundModal refund={processing} onClose={() => setProcessing(null)} />
    </div>
  )
}
