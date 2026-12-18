import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import {
  TrendingUp, Wallet, Hourglass, Undo2, Receipt, Building2, Hotel, Car, BadgePercent, Scale, CreditCard, FilePlus2,
  ShieldCheck, AlertTriangle, ChevronRight, LayoutDashboard, FileText, ArrowLeftRight,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useT, useMoney } from '@/i18n'
import { formatDate, diffDays, relativeDay } from '@/lib/dates'
import { Button, Card, CardHeader, KpiCard, PageHeader, PillTabs, Tabs, StatusBadge } from '@/components/ui'
import { AXIS, GRID, SERIES, ChartTooltip, ChartLegend } from '@/components/charts/ChartKit'
import { invoiceTotals } from '@/components/finance/InvoicePreview'
import { CreateInvoiceModal, InvoiceModal, RecordPaymentModal, RequestRefundModal } from '@/components/finance/FinanceModals'
import { useData } from '../clinical/shared'
import { InvoicesTab, TransactionsTab, RefundsTab } from './FinanceTabs'

const TABS = [
  { value: 'overview', label: 'Finance overview', icon: LayoutDashboard },
  { value: 'invoices', label: 'Invoices', icon: FileText },
  { value: 'payments', label: 'Payments', icon: ArrowLeftRight },
  { value: 'refunds', label: 'Refunds', icon: Undo2 },
]
const sum = (rows, f = (x) => x.amount) => rows.reduce((s, x) => s + f(x), 0)

/** Every finance figure, derived from the live store (all USD). */
export function useFinance() {
  const d = useData()
  return useMemo(() => {
    const invoices = d.invoices.map((i) => ({ ...i, ...invoiceTotals(i, d.payments) }))
    const received = sum(d.payments.filter((p) => p.status === 'Received' && p.amount > 0))
    const pendingVerification = d.payments.filter((p) => p.status === 'Pending')
    const refunds = sum(d.refunds.filter((r) => r.status === 'Completed'))
    const exp = (cat) => sum(d.expenses.filter((e) => e.category === cat))
    const expenses = sum(d.expenses)
    const commissions = sum(d.commissions.filter((c) => ['Approved', 'Paid'].includes(c.status)))
    return {
      d, invoices,
      billed: sum(invoices, (i) => i.total),
      received,
      outstanding: sum(invoices, (i) => i.balance),
      overdue: invoices.filter((i) => i.status === 'Overdue'),
      pendingVerification,
      refunds,
      refundRequests: d.refunds.filter((r) => ['Requested', 'Approved'].includes(r.status)),
      expenses,
      hospital: exp('Hospital payment'),
      accommodation: exp('Accommodation'),
      transport: exp('Transportation'),
      commissions,
      commissionsPending: d.commissions.filter((c) => c.status === 'Pending'),
      unpaidExpenses: d.expenses.filter((e) => e.status === 'Pending'),
      net: received - refunds - expenses - commissions,
    }
  }, [d])
}

export default function Payments() {
  const t = useT()
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((x) => x.value === params.get('tab')) ? params.get('tab') : 'overview'
  const goTab = (v) => setParams(v === 'overview' ? {} : { tab: v }, { replace: true })
  const f = useFinance()
  const [recordFor, setRecordFor] = useState(null) // { patientId?, invoiceId? }
  const [creating, setCreating] = useState(false)
  const [preview, setPreview] = useState(null)
  const [refunding, setRefunding] = useState(false)

  const counts = { invoices: f.overdue.length || undefined, payments: f.pendingVerification.length || undefined, refunds: f.refundRequests.length || undefined }
  const ctx = { f, goTab, openRecord: (o = {}) => setRecordFor(o), openPreview: setPreview, openCreate: () => setCreating(true), openRefund: () => setRefunding(true) }

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.payments')} description="Invoices, money received, refunds and the overall financial position. All amounts are stored in USD and shown in your display currency."
        actions={<>
          <Button variant="secondary" icon={FilePlus2} onClick={() => setCreating(true)}>New invoice</Button>
          <Button icon={CreditCard} onClick={() => setRecordFor({})}>Record payment</Button>
        </>} />
      <div className="mb-5 hidden md:block"><Tabs value={tab} onChange={goTab} tabs={TABS.map((x) => ({ ...x, count: counts[x.value] }))} /></div>
      <PillTabs className="mb-4 md:hidden" value={tab} onChange={goTab} tabs={TABS.map((x) => ({ value: x.value, label: x.label, count: counts[x.value] }))} />

      {tab === 'overview' && <FinanceOverview {...ctx} />}
      {tab === 'invoices' && <InvoicesTab {...ctx} />}
      {tab === 'payments' && <TransactionsTab {...ctx} />}
      {tab === 'refunds' && <RefundsTab {...ctx} />}

      <RecordPaymentModal open={!!recordFor} onClose={() => setRecordFor(null)} patientId={recordFor?.patientId} invoiceId={recordFor?.invoiceId} />
      <CreateInvoiceModal open={creating} onClose={() => setCreating(false)} onCreated={(inv) => { goTab('invoices'); setPreview(inv) }} />
      <InvoiceModal invoice={preview} onClose={() => setPreview(null)} onRecord={(inv) => { setPreview(null); setRecordFor({ invoiceId: inv.id }) }} />
      <RequestRefundModal open={refunding} onClose={() => setRefunding(false)} />
    </div>
  )
}

/* ============================== Finance overview ============================== */
function FinanceOverview({ f, goTab, openPreview }) {
  const money = useMoney()
  const navigate = useNavigate()
  const c = (v) => money(v, { compact: true })
  const kpis = [
    { label: 'Total revenue (invoiced)', value: c(f.billed), icon: TrendingUp, hint: `${f.invoices.length} invoices`, onClick: () => goTab('invoices') },
    { label: 'Payments received', value: c(f.received), icon: Wallet, hint: `${f.billed ? Math.round((f.received / f.billed) * 100) : 0}% collected`, onClick: () => goTab('payments') },
    { label: 'Pending payments', value: c(f.outstanding), icon: Hourglass, accent: 'gold', hint: `${f.overdue.length} overdue invoices`, onClick: () => goTab('invoices') },
    { label: 'Refunds', value: c(f.refunds), icon: Undo2, accent: 'rose', hint: `${f.refundRequests.length} open requests`, onClick: () => goTab('refunds') },
    { label: 'Expenses', value: c(f.expenses), icon: Receipt, accent: 'gold', hint: `${f.unpaidExpenses.length} unpaid bills`, onClick: () => navigate('/admin/expenses') },
    { label: 'Hospital payments', value: c(f.hospital), icon: Building2, hint: 'Paid to partner hospitals', onClick: () => navigate('/admin/expenses?category=Hospital payment') },
    { label: 'Accommodation', value: c(f.accommodation), icon: Hotel, hint: 'Hotels and apartments', onClick: () => navigate('/admin/expenses?category=Accommodation') },
    { label: 'Transportation', value: c(f.transport), icon: Car, hint: 'Fleet, vans, fuel', onClick: () => navigate('/admin/expenses?category=Transportation') },
    { label: 'Agent commissions', value: c(f.commissions), icon: BadgePercent, hint: `${f.commissionsPending.length} awaiting approval`, onClick: () => navigate('/admin/commissions') },
    { label: 'Net revenue', value: c(f.net), icon: Scale, accent: f.net < 0 ? 'rose' : 'brand', hint: 'Received − refunds − costs', onClick: () => goTab('payments') },
  ]
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((k) => <KpiCard key={k.label} {...k} />)}
      </div>
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <TrendCard className="xl:col-span-2" trend={f.d.monthlyTrend} />
        <AttentionCard f={f} goTab={goTab} />
      </div>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CostBreakdown f={f} />
        <Card className="min-w-0 !p-0">
          <div className="px-5 pt-5"><CardHeader title="Largest balances due" subtitle="Open invoices, highest first" action={<Button size="sm" variant="ghost" onClick={() => goTab('invoices')}>All invoices</Button>} /></div>
          <ul className="divide-y divide-line border-t border-line">
            {f.invoices.filter((i) => i.balance > 0).sort((a, b) => b.balance - a.balance).slice(0, 5).map((i) => {
              const p = f.d.patients.find((x) => x.id === i.patientId)
              const days = diffDays(i.due)
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => openPreview(i)} className="flex w-full items-center gap-3 px-5 py-3 text-start transition hover:bg-canvas/60">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-ink-900">{p?.name}</p>
                      <p className="text-2xs text-ink-500">{i.id} · due {formatDate(i.due)} <span className={cn(days < 0 && 'font-semibold text-rose-700')}>({relativeDay(i.due)})</span></p>
                    </div>
                    <span className="tabular text-sm font-bold text-ink-900">{money(i.balance)}</span>
                    <StatusBadge size="sm" status={i.status} />
                  </button>
                </li>
              )
            })}
          </ul>
        </Card>
      </div>
    </div>
  )
}

function TrendCard({ trend, className }) {
  const money = useMoney()
  const data = trend.map((m) => ({ ...m, net: m.revenue - m.expenses }))
  const last = data[data.length - 1]
  const prev = data[data.length - 2]
  const growth = prev ? Math.round(((last.revenue - prev.revenue) / prev.revenue) * 100) : 0
  return (
    <Card className={cn('min-w-0', className)}>
      <CardHeader title="Revenue, costs and net — last 12 months" subtitle={`This month ${money(last.revenue, { compact: true })} revenue · ${growth >= 0 ? '+' : ''}${growth}% vs last month`} />
      <ChartLegend className="mb-3" items={[{ label: 'Revenue', color: SERIES[0] }, { label: 'Costs', color: SERIES[2] }, { label: 'Net', color: SERIES[4], line: true }]} />
      <div className="h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="month" {...AXIS} />
            <YAxis {...AXIS} width={58} tickFormatter={(v) => money(v, { compact: true })} />
            <Tooltip content={<ChartTooltip format={(v) => money(v)} />} cursor={{ fill: 'rgba(15,117,86,0.06)' }} />
            <Bar isAnimationActive={false} dataKey="revenue" name="Revenue" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={20} />
            <Bar isAnimationActive={false} dataKey="expenses" name="Costs" fill={SERIES[2]} radius={[4, 4, 0, 0]} maxBarSize={20} />
            <Line isAnimationActive={false} type="monotone" dataKey="net" name="Net" stroke={SERIES[4]} strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

function AttentionCard({ f, goTab }) {
  const money = useMoney()
  const navigate = useNavigate()
  const items = [
    { label: 'Payments to verify', sub: 'Receipts uploaded, not yet matched to the bank', n: f.pendingVerification.length, total: sum(f.pendingVerification), icon: ShieldCheck, go: () => goTab('payments') },
    { label: 'Overdue invoices', sub: 'Past the due date with a balance', n: f.overdue.length, total: sum(f.overdue, (i) => i.balance), icon: AlertTriangle, tone: 'rose', go: () => goTab('invoices') },
    { label: 'Refund requests', sub: 'Awaiting approval or payout', n: f.refundRequests.length, total: sum(f.refundRequests), icon: Undo2, go: () => goTab('refunds') },
    { label: 'Commissions to approve', sub: 'Agent payouts waiting on you', n: f.commissionsPending.length, total: sum(f.commissionsPending), icon: BadgePercent, go: () => navigate('/admin/commissions') },
    { label: 'Unpaid expenses', sub: 'Vendor bills still pending', n: f.unpaidExpenses.length, total: sum(f.unpaidExpenses), icon: Receipt, go: () => navigate('/admin/expenses?status=Pending') },
  ]
  return (
    <Card className="min-w-0 !p-0">
      <div className="px-5 pt-5"><CardHeader title="Needs attention" subtitle="Money tasks waiting on the finance team" /></div>
      <ul className="divide-y divide-line border-t border-line">
        {items.map((x) => (
          <li key={x.label}>
            <button type="button" onClick={x.go} className="flex w-full items-center gap-3 px-5 py-3 text-start transition hover:bg-canvas/60">
              <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', x.n === 0 ? 'bg-canvas text-ink-400' : x.tone === 'rose' ? 'bg-rose-50 text-rose-700' : 'bg-gold-50 text-gold-700')}><x.icon size={16} /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ink-900">{x.label} <span className="tabular text-ink-500">· {x.n}</span></p>
                <p className="truncate text-2xs text-ink-500">{x.sub}</p>
              </div>
              <span className="tabular text-[13px] font-semibold text-ink-900">{x.n ? money(x.total, { compact: true }) : '—'}</span>
              <ChevronRight size={15} className="shrink-0 text-ink-300 rtl:rotate-180" />
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}

function CostBreakdown({ f }) {
  const money = useMoney()
  const navigate = useNavigate()
  const groups = {}
  f.d.expenses.forEach((e) => { groups[e.category] = (groups[e.category] ?? 0) + e.amount })
  const rows = [...Object.entries(groups), ['Agent commissions', f.commissions], ['Refunds', f.refunds]].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
  const max = Math.max(...rows.map(([, v]) => v), 1)
  const total = rows.reduce((s, [, v]) => s + v, 0)
  return (
    <Card className="min-w-0">
      <CardHeader title="Where the money goes" subtitle={`${money(total)} in costs, refunds and commissions`} />
      <ul className="space-y-3">
        {rows.map(([k, v]) => (
          <li key={k}>
            <button type="button" className="group w-full text-start" onClick={() => navigate(k === 'Agent commissions' ? '/admin/commissions' : k === 'Refunds' ? '/admin/payments?tab=refunds' : `/admin/expenses?category=${encodeURIComponent(k)}`)}>
              <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
                <span className="min-w-0 truncate text-ink-700 group-hover:text-brand-700">{k}</span>
                <span className="tabular shrink-0 font-semibold text-ink-900">{money(v)} <span className="font-normal text-ink-400">· {Math.round((v / total) * 100)}%</span></span>
              </div>
              <div className="h-2 rounded-full bg-ink-900/[0.05]"><div className="h-full rounded-full bg-brand-500 group-hover:bg-brand-600" style={{ width: `${(v / max) * 100}%` }} /></div>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  )
}
