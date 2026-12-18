import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Building2, Hotel, Car, Stamp, UtensilsCrossed, Users, Megaphone, Briefcase, CircleDot, Plus, Paperclip, Check, FolderOpen, Trash2, Receipt,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState, nextId } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { convert, formatMoney } from '@/lib/currency'
import { formatDate, dayOffset } from '@/lib/dates'
import { downloadCSV } from '@/lib/export'
import { Button, Card, CardHeader, DataTable, FileUpload, Input, Modal, PageHeader, PillTabs, SearchInput, Select, StatusBadge, Textarea, useConfirm, useToast } from '@/components/ui'
import { AttachReceiptModal, MoneyInput } from '@/components/finance/FinanceModals'
import { RowMenu } from '../case/kit'
import { StatStrip, useData } from '../clinical/shared'

export const EXPENSE_CATEGORIES = [
  { value: 'Hospital payment', icon: Building2 },
  { value: 'Accommodation', icon: Hotel },
  { value: 'Transportation', icon: Car },
  { value: 'Visa', icon: Stamp },
  { value: 'Food & hospitality', icon: UtensilsCrossed },
  { value: 'Staff', icon: Users },
  { value: 'Marketing', icon: Megaphone },
  { value: 'Office & admin', icon: Briefcase },
  { value: 'Other', icon: CircleDot },
]
const catIcon = (c) => EXPENSE_CATEGORIES.find((x) => x.value === c)?.icon ?? CircleDot
const sum = (rows, f = (x) => x.amount) => rows.reduce((s, x) => s + f(x), 0)
const match = (q, ...vals) => !q || vals.some((v) => String(v ?? '').toLowerCase().includes(q.toLowerCase()))
const by = () => getState().session?.name ?? 'Super Admin'

export default function Expenses() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const category = params.get('category') ?? ''
  const status = params.get('status') ?? 'all'
  const setParam = (k, v) => { const n = new URLSearchParams(params); if (!v || v === 'all') n.delete(k); else n.set(k, v); setParams(n, { replace: true }) }
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [attachFor, setAttachFor] = useState(null)

  const P = (id) => d.patients.find((p) => p.id === id)
  const rows = useMemo(() => d.expenses
    .filter((e) => (!category || e.category === category) && (status === 'all' || e.status === status) && match(q, e.id, e.vendor, e.category, P(e.patientId)?.name))
    .sort((a, b) => new Date(b.date) - new Date(a.date)), [d.expenses, category, status, q]) // eslint-disable-line react-hooks/exhaustive-deps
  const byCat = (c) => sum(d.expenses.filter((e) => e.category === c))
  const pending = d.expenses.filter((e) => e.status === 'Pending')

  const markPaid = async (e) => {
    if (!(await confirm({ title: `Mark ${e.id} as paid?`, message: `${money(e.amount)} to ${e.vendor} by ${e.method.toLowerCase()}.`, confirmLabel: 'Mark paid' }))) return
    actions.update('expenses', e.id, { status: 'Paid', paidOn: dayOffset(0), paidBy: by() })
    if (e.patientId) actions.logActivity(e.patientId, 'Expense paid', `${e.id} · ${e.category} · ${money(e.amount)}`)
    toast('Expense marked paid', { description: `${e.vendor} · ${money(e.amount)}` })
  }
  const remove = async (e) => {
    if (!(await confirm({ title: `Delete ${e.id}?`, message: 'Use this only for entries made by mistake. Paid expenses should stay for the audit trail.', confirmLabel: 'Delete', tone: 'danger' }))) return
    actions.remove('expenses', e.id)
    toast('Expense deleted', { type: 'info' })
  }
  const attach = (file) => {
    actions.update('expenses', attachFor.id, { receipt: { name: file.name, size: file.size, uploadedAt: file.uploadedAt } })
    toast('Receipt attached', { description: file.name })
  }

  const columns = [
    { key: 'id', header: 'Expense', sortable: true, render: (e) => <div><p className="tabular font-semibold text-ink-900">{e.id}</p><p className="text-2xs text-ink-500">{formatDate(e.date)}</p></div> },
    {
      key: 'category', header: 'Category', sortable: true, render: (e) => {
        const Icon = catIcon(e.category)
        return <span className="inline-flex items-center gap-2 text-[13px] text-ink-900"><span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-mint text-brand-700"><Icon size={14} /></span>{e.category}</span>
      },
    },
    {
      key: 'vendor', header: 'Vendor · patient', sortable: true, render: (e) => (
        <div className="min-w-0 max-w-[260px]">
          <p className="truncate text-[13px] font-semibold text-ink-900" title={e.vendor}>{e.vendor}</p>
          {e.patientId ? <Link to={`/admin/cases/${e.patientId}?tab=payments`} onClick={(x) => x.stopPropagation()} className="block truncate text-2xs text-brand-700 hover:underline">{P(e.patientId)?.name} · {e.patientId}</Link> : <p className="text-2xs text-ink-400">General overhead</p>}
        </div>
      ),
    },
    {
      key: 'amount', header: 'Amount', sortable: true, align: 'end', render: (e) => (
        <div className="text-end">
          <p className="tabular font-bold text-ink-900">{money(e.amount)}</p>
          {e.currency && e.currency !== 'USD' && e.originalAmount != null && <p className="tabular text-2xs text-ink-500">billed {formatMoney(e.originalAmount, e.currency, { from: e.currency })}</p>}
        </div>
      ),
    },
    { key: 'method', header: 'Method', sortable: true, render: (e) => <span className="text-[13px] text-ink-700">{e.method}</span> },
    {
      key: 'receipt', header: 'Receipt', render: (e) => e.receipt
        ? <span className="inline-flex max-w-[150px] items-center gap-1 truncate text-2xs font-medium text-brand-700" title={e.receipt.name}><Paperclip size={12} className="shrink-0" />{e.receipt.name}</span>
        : <button type="button" onClick={(x) => { x.stopPropagation(); setAttachFor(e) }} className="inline-flex items-center gap-1 text-2xs font-medium text-ink-400 hover:text-brand-700"><Plus size={12} />Attach</button>,
    },
    { key: 'status', header: 'Status', sortable: true, render: (e) => <div><StatusBadge size="sm" status={e.status} />{e.paidOn && <p className="mt-0.5 text-2xs text-ink-400">{formatDate(e.paidOn)}</p>}</div> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (e) => (
        <div className="flex justify-end gap-1" onClick={(x) => x.stopPropagation()}>
          {e.status === 'Pending' && <Button size="xs" icon={Check} onClick={() => markPaid(e)}>Mark paid</Button>}
          <RowMenu items={[
            { label: e.receipt ? 'Replace receipt' : 'Attach receipt', icon: Paperclip, onClick: () => setAttachFor(e) },
            ...(e.patientId ? [{ label: 'Open patient case', icon: FolderOpen, onClick: () => navigate(`/admin/cases/${e.patientId}?tab=payments`) }] : []),
            { label: 'Delete entry', icon: Trash2, tone: 'danger', onClick: () => remove(e) },
          ]} />
        </div>
      ),
    },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.expenses')} description="Money paid out to hospitals, hotels, drivers, staff and vendors — linked to a patient where it belongs to a case."
        actions={<>
          <Button variant="secondary" onClick={() => { downloadCSV('expenses.csv', rows, [{ key: 'id', header: 'Expense' }, { key: 'date', header: 'Date' }, { key: 'category', header: 'Category' }, { key: 'vendor', header: 'Vendor' }, { header: 'Patient', value: (e) => P(e.patientId)?.name ?? '' }, { key: 'amount', header: 'Amount (USD)' }, { key: 'method', header: 'Method' }, { key: 'status', header: 'Status' }, { header: 'Receipt', value: (e) => e.receipt?.name ?? '' }]); toast(`Exported ${rows.length} expenses`) }}>Export</Button>
          <Button icon={Plus} onClick={() => setAdding(true)}>Add expense</Button>
        </>} />
      <StatStrip active={category || null} onPick={(k) => setParam('category', k)} items={[
        { key: 'Hospital payment', label: 'Hospital payments', value: money(byCat('Hospital payment'), { compact: true }), dot: 'bg-brand-500', hint: `${d.expenses.filter((e) => e.category === 'Hospital payment').length} transfers` },
        { key: 'Accommodation', label: 'Accommodation', value: money(byCat('Accommodation'), { compact: true }), dot: 'bg-sky-500', hint: 'Hotels and apartments' },
        { key: 'Transportation', label: 'Transportation', value: money(byCat('Transportation'), { compact: true }), dot: 'bg-gold-500', hint: 'Fleet, vans, fuel' },
        { key: 'Staff', label: 'Staff & interpreters', value: money(byCat('Staff'), { compact: true }), dot: 'bg-violet-500', hint: 'Payroll extras' },
        { label: 'Total expenses', value: money(sum(d.expenses), { compact: true }), dot: 'bg-ink-400', hint: `${pending.length} unpaid · ${money(sum(pending), { compact: true })}` },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={status} onChange={(v) => setParam('status', v)} tabs={[['all', 'All'], ['Pending', 'Unpaid'], ['Paid', 'Paid']].map(([value, label]) => ({ value, label, count: value === 'all' ? d.expenses.length : d.expenses.filter((e) => e.status === value).length }))} />
        <div className="flex w-full flex-wrap gap-2 sm:ms-auto sm:w-auto">
          <Select size="sm" wrapperClassName="w-full sm:w-52" value={category} onChange={(e) => setParam('category', e.target.value)} placeholder="All categories" options={EXPENSE_CATEGORIES.map((c) => c.value)} />
          <SearchInput value={q} onChange={setQ} placeholder="Vendor, patient, ID…" className="w-full sm:w-56" />
        </div>
      </div>
      <DataTable rows={rows} columns={columns} dense pageSize={10} />
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CategoryCard d={d} active={category} onPick={(c) => setParam('category', c === category ? '' : c)} />
        <PatientMarginCard d={d} />
      </div>
      <AddExpenseModal open={adding} onClose={() => setAdding(false)} />
      <AttachReceiptModal open={!!attachFor} title={`Receipt for ${attachFor?.id ?? ''}`} onClose={() => setAttachFor(null)} onAttach={attach} />
    </div>
  )
}

function CategoryCard({ d, active, onPick }) {
  const money = useMoney()
  const rows = EXPENSE_CATEGORIES.map((c) => ({ ...c, total: sum(d.expenses.filter((e) => e.category === c.value)) })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total)
  const max = Math.max(...rows.map((r) => r.total), 1)
  const total = sum(rows, (r) => r.total)
  return (
    <Card className="min-w-0">
      <CardHeader title="By category" subtitle={`${money(total)} recorded · click to filter`} />
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.value}>
            <button type="button" onClick={() => onPick(r.value)} className="group w-full text-start">
              <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
                <span className={cn('flex min-w-0 items-center gap-2 truncate', active === r.value ? 'font-semibold text-brand-700' : 'text-ink-700 group-hover:text-brand-700')}><r.icon size={14} className="shrink-0 text-ink-400" />{r.value}</span>
                <span className="tabular shrink-0 font-semibold text-ink-900">{money(r.total)} <span className="font-normal text-ink-400">· {Math.round((r.total / total) * 100)}%</span></span>
              </div>
              <div className="h-2 rounded-full bg-ink-900/[0.05]"><div className={cn('h-full rounded-full', active === r.value ? 'bg-brand-700' : 'bg-brand-500 group-hover:bg-brand-600')} style={{ width: `${(r.total / max) * 100}%` }} /></div>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

/** Received from the patient vs. spent on their case — a quick gross margin view. */
function PatientMarginCard({ d }) {
  const money = useMoney()
  const rows = [...new Set(d.expenses.filter((e) => e.patientId).map((e) => e.patientId))].map((id) => {
    const p = d.patients.find((x) => x.id === id)
    const received = sum(d.payments.filter((x) => x.patientId === id && x.status === 'Received' && x.amount > 0))
    const spent = sum(d.expenses.filter((e) => e.patientId === id))
    return { id, name: p?.name, received, spent, margin: received - spent }
  }).sort((a, b) => b.spent - a.spent).slice(0, 6)
  return (
    <Card className="min-w-0 !p-0">
      <div className="px-5 pt-5"><CardHeader title="Cost per patient case" subtitle="Received from the patient vs. paid out on their case" /></div>
      <div className="scroll-thin overflow-x-auto border-t border-line">
        <table className="w-full min-w-[420px] text-[13px]">
          <thead><tr className="bg-canvas/70 text-xs text-ink-500"><th className="px-5 py-2 text-start font-semibold">Patient</th><th className="px-3 py-2 text-end font-semibold">Received</th><th className="px-3 py-2 text-end font-semibold">Paid out</th><th className="px-5 py-2 text-end font-semibold">Margin</th></tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.id} className="border-t border-line/70">
              <td className="px-5 py-2.5"><Link to={`/admin/cases/${r.id}?tab=payments`} className="font-semibold text-ink-900 hover:text-brand-700">{r.name}</Link></td>
              <td className="tabular px-3 py-2.5 text-end text-ink-700">{money(r.received)}</td>
              <td className="tabular px-3 py-2.5 text-end text-ink-700">{money(r.spent)}</td>
              <td className={cn('tabular px-5 py-2.5 text-end font-bold', r.margin < 0 ? 'text-rose-700' : 'text-brand-700')}>{money(r.margin)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="px-5 py-3 text-2xs text-ink-400">A negative margin usually means the hospital was paid before the patient's balance arrived.</p>
    </Card>
  )
}

/* ============================== Add expense ============================== */
function AddExpenseModal({ open, onClose }) {
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const [v, setV] = useState({})
  const [err, setErr] = useState({})
  const [receipt, setReceipt] = useState(null)
  const set = (k, val) => { setV((x) => ({ ...x, [k]: val })); setErr((x) => ({ ...x, [k]: undefined })) }
  useEffect(() => {
    if (!open) return
    setV({ category: 'Hospital payment', vendor: '', patientId: '', amount: '', currency: 'USD', date: dayOffset(0), method: 'Bank transfer', status: 'Paid', note: '' })
    setErr({}); setReceipt(null)
  }, [open])
  if (!open || v.category == null) return null
  const hospitalsFor = v.category === 'Hospital payment' ? d.hospitals.map((h) => h.name) : []

  const submit = () => {
    const e = {}
    if (!v.vendor.trim()) e.vendor = 'Vendor is required'
    if (!(Number(v.amount) > 0)) e.amount = 'Enter an amount'
    setErr(e)
    if (Object.keys(e).length) return
    const usd = Math.round(convert(Number(v.amount), v.currency, 'USD') * 100) / 100
    const id = nextId('expenses', 'EXP-')
    actions.add('expenses', { id, category: v.category, patientId: v.patientId || null, vendor: v.vendor.trim(), amount: usd, currency: v.currency, originalAmount: Number(v.amount), date: v.date, status: v.status, method: v.method, note: v.note, receipt: receipt ? { name: receipt.name, size: receipt.size, uploadedAt: receipt.uploadedAt } : null, recordedBy: by(), ...(v.status === 'Paid' ? { paidOn: v.date } : {}) }, { prepend: true })
    if (v.patientId) actions.logActivity(v.patientId, 'Expense recorded', `${id} · ${v.category} · ${money(usd)}`)
    toast('Expense added', { description: `${id} · ${money(usd)}${receipt ? ' · receipt attached' : ''}` })
    onClose()
  }

  return (
    <Modal open onClose={onClose} title="Add expense" subtitle="Any currency — stored in USD at the indicative rate" icon={Receipt}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Save expense</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select label="Category" required value={v.category} onChange={(e) => set('category', e.target.value)} options={EXPENSE_CATEGORIES.map((c) => c.value)} />
        <Select label="Patient case" value={v.patientId} placeholder="General overhead (no patient)" onChange={(e) => set('patientId', e.target.value)} options={d.patients.map((p) => ({ value: p.id, label: `${p.name} — ${p.id}` }))} />
        <div className="sm:col-span-2">
          <Input label="Vendor / paid to" required value={v.vendor} error={err.vendor} list="expense-vendors" placeholder={v.category === 'Hospital payment' ? 'Hospital name' : 'e.g. Harbour View Residences'} onChange={(e) => set('vendor', e.target.value)} />
          <datalist id="expense-vendors">{[...new Set([...hospitalsFor, ...d.expenses.filter((x) => x.category === v.category).map((x) => x.vendor)])].map((n) => <option key={n} value={n} />)}</datalist>
        </div>
        <MoneyInput amount={v.amount} currency={v.currency} onAmount={(x) => set('amount', x)} onCurrency={(x) => set('currency', x)} error={err.amount} />
        <Input label="Date" type="date" value={v.date} onChange={(e) => set('date', e.target.value)} />
        <Select label="Method" value={v.method} onChange={(e) => set('method', e.target.value)} options={['Bank transfer', 'Card', 'Cash', 'Cash (INR)', 'UPI']} />
        <Select label="Status" wrapperClassName="sm:col-span-2" value={v.status} onChange={(e) => set('status', e.target.value)} options={[{ value: 'Paid', label: 'Paid — money has gone out' }, { value: 'Pending', label: 'Unpaid — bill received, pay later' }]} />
        <Textarea label="Note" wrapperClassName="sm:col-span-2" rows={2} value={v.note} onChange={(e) => set('note', e.target.value)} placeholder="Optional — invoice number, nights, route…" />
        <div className="sm:col-span-2">
          <p className="label-base mb-1.5">Receipt</p>
          {receipt
            ? <div className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-[13px]"><Paperclip size={14} className="text-brand-700" /><span className="min-w-0 flex-1 truncate font-medium text-ink-900">{receipt.name}</span><Button size="xs" variant="ghost" onClick={() => setReceipt(null)}>Remove</Button></div>
            : <FileUpload multiple={false} compact accept=".pdf,.jpg,.jpeg,.png" hint="PDF, JPG or PNG up to 10 MB" onUploaded={setReceipt} />}
        </div>
      </div>
    </Modal>
  )
}
