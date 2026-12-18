import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, Check, X, Wallet, BadgePercent } from 'lucide-react'
import { useStore } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { formatDate } from '@/lib/dates'
import { commissionLabel } from '@/lib/agents'
import { downloadCSV } from '@/lib/export'
import { Avatar, Button, Card, DataTable, PageHeader, PillTabs, Select, StatusBadge, useConfirm, useToast } from '@/components/ui'
import { approveCommission, rejectCommission, PayCommissionModal } from '@/components/agents/CommissionActions'
import { CommissionRuleModal } from '@/components/agents/AgentForm'
import { StatStrip, PatientCell } from '../clinical/shared'

const selectData = (s) => s.data
const TABS = [['all', 'All'], ['Pending', 'Awaiting approval'], ['Approved', 'Approved, unpaid'], ['Paid', 'Paid'], ['Not Eligible Yet', 'Not eligible yet'], ['Rejected', 'Rejected']]

export default function Commissions() {
  const t = useT()
  const d = useStore(selectData)
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const [tab, setTab] = useState('all')
  const [agent, setAgent] = useState('')
  const [selected, setSelected] = useState([])
  const [payFor, setPayFor] = useState(null)
  const [ruleFor, setRuleFor] = useState(null)

  const A = (id) => d.agents.find((a) => a.id === id)
  const P = (id) => d.patients.find((p) => p.id === id)
  const rows = useMemo(() => d.commissions.filter((c) => (tab === 'all' || c.status === tab) && (!agent || c.agentId === agent)).sort((a, b) => new Date(b.date) - new Date(a.date)), [d.commissions, tab, agent])
  const sum = (s) => d.commissions.filter((c) => c.status === s).reduce((x, c) => x + c.amount, 0)
  const count = (s) => (s === 'all' ? d.commissions.length : d.commissions.filter((c) => c.status === s).length)

  const bulkApprove = async () => {
    const list = d.commissions.filter((c) => selected.includes(c.id) && c.status === 'Pending')
    if (!list.length) { toast('Select commissions that are awaiting approval', { type: 'info' }); return }
    if (!(await confirm({ title: `Approve ${list.length} commissions?`, message: `Total ${money(list.reduce((s, c) => s + c.amount, 0))}. Approved records are locked and the agents are notified.`, confirmLabel: 'Approve all' }))) return
    list.forEach((c) => approveCommission(c, () => {}, money))
    toast(`${list.length} commissions approved`)
    setSelected([])
  }

  const columns = [
    { key: 'id', header: 'Commission', sortable: true, render: (c) => <div><p className="tabular font-semibold text-ink-900">{c.id}</p><p className="text-2xs text-ink-500">{formatDate(c.date)}</p></div> },
    { key: 'agent', header: 'Agent', sortable: true, sortValue: (c) => A(c.agentId)?.name, render: (c) => <Link to={`/admin/agents/${c.agentId}?tab=commissions`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2.5 hover:text-brand-700"><Avatar name={A(c.agentId)?.name} size="sm" /><span className="min-w-0"><span className="block truncate font-semibold text-ink-900">{A(c.agentId)?.name}</span><span className="block truncate text-2xs text-ink-500">{A(c.agentId)?.company}</span></span></Link> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (c) => P(c.patientId)?.name, render: (c) => <PatientCell patient={P(c.patientId)} tab="payments" /> },
    { key: 'basis', header: 'Basis', render: (c) => <p className="max-w-[200px] truncate text-xs text-ink-700" title={c.basis}>{c.basis}</p> },
    { key: 'amount', header: 'Amount', sortable: true, align: 'end', render: (c) => <span className="tabular font-bold text-ink-900">{money(c.amount)}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (c) => <div className="flex items-center gap-1.5"><StatusBadge size="sm" status={c.status} />{['Approved', 'Paid'].includes(c.status) && <Lock size={12} className="text-ink-400" aria-label="Locked" />}</div> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (c) => (
        <div className="flex justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
          {c.status === 'Pending' && <><Button size="xs" icon={Check} onClick={() => approveCommission(c, toast, money)}>Approve</Button><Button size="xs" variant="ghost" icon={X} onClick={() => rejectCommission(c, toast)} aria-label="Reject" /></>}
          {c.status === 'Approved' && <Button size="xs" variant="gold" icon={Wallet} onClick={() => setPayFor(c)}>Mark paid</Button>}
          {c.status === 'Paid' && <span className="text-2xs text-ink-500">{c.paidOn ? `Paid ${formatDate(c.paidOn)}` : 'Paid'}</span>}
        </div>
      ),
    },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.commissions')} description="Commissions earned by referral agents. Only a Super Admin can approve or pay them; approved records are locked."
        actions={<Button variant="secondary" onClick={() => { downloadCSV('agent-commissions.csv', rows, [{ key: 'id', header: 'ID' }, { header: 'Agent', value: (c) => A(c.agentId)?.name }, { header: 'Patient', value: (c) => P(c.patientId)?.name }, { key: 'basis', header: 'Basis' }, { key: 'amount', header: 'Amount (USD)' }, { key: 'status', header: 'Status' }, { key: 'date', header: 'Date' }]); toast(`Exported ${rows.length} records`) }}>Export</Button>} />
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'Pending', label: 'Awaiting approval', value: money(sum('Pending')), dot: 'bg-amber-500', tone: 'gold', hint: `${count('Pending')} records` },
        { key: 'Approved', label: 'Approved, to pay', value: money(sum('Approved')), dot: 'bg-sky-500', hint: `${count('Approved')} records` },
        { key: 'Paid', label: 'Paid', value: money(sum('Paid')), dot: 'bg-brand-500', hint: `${count('Paid')} records` },
        { label: 'Agents earning', value: new Set(d.commissions.filter((c) => c.amount > 0).map((c) => c.agentId)).size, dot: 'bg-gold-500', hint: `of ${d.agents.length} agents` },
      ]} />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={TABS.map(([value, label]) => ({ value, label, count: count(value) }))} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Select size="sm" wrapperClassName="w-full sm:w-64" value={agent} onChange={(e) => setAgent(e.target.value)} placeholder="All agents" options={d.agents.map((a) => ({ value: a.id, label: a.name }))} />
        {agent && <Button size="sm" variant="secondary" icon={BadgePercent} onClick={() => setRuleFor(A(agent))}>{commissionLabel(A(agent)?.commission)}</Button>}
        {selected.length > 0 && <div className="ms-auto flex items-center gap-2"><span className="text-xs text-ink-500">{selected.length} selected</span><Button size="sm" icon={Check} onClick={bulkApprove}>Approve selected</Button></div>}
      </div>
      <DataTable rows={rows} columns={columns} pageSize={10} dense selectable selected={selected} onSelectedChange={setSelected} />
      <Card className="mt-5 !p-4 text-[13px] text-ink-700">
        <p className="font-semibold text-ink-900">How commissions work</p>
        <p className="mt-1 text-ink-500">A record is created when a referred patient's treatment is confirmed. The Super Admin approves it after the patient pays, then records the payout. Agents see their records in the agent portal but cannot change them.</p>
      </Card>
      <PayCommissionModal commission={payFor} onClose={() => setPayFor(null)} />
      <CommissionRuleModal open={!!ruleFor} agent={ruleFor} onClose={() => setRuleFor(null)} />
    </div>
  )
}
