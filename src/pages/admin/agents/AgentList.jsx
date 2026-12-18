import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Eye, Pencil, ShieldCheck, Ban, Trash2, RotateCcw, Phone, Mail } from 'lucide-react'
import { useStore, actions } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { COUNTRIES, countryName } from '@/data/reference'
import { agentMetrics, commissionLabel } from '@/lib/agents'
import { Avatar, Button, CountryChip, DataTable, PageHeader, PillTabs, SearchInput, Select, StatusBadge, useConfirm, useToast } from '@/components/ui'
import { AgentFormModal } from '@/components/agents/AgentForm'
import { RowMenu } from '../case/kit'
import { StatStrip } from '../clinical/shared'

const selectData = (s) => s.data

export default function AgentList() {
  const t = useT()
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const d = useStore(selectData)
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [country, setCountry] = useState('')
  const [form, setForm] = useState({ open: false, agent: null })

  const rows = useMemo(() => d.agents.map((a) => ({ ...a, m: agentMetrics(a, d) })).filter((a) =>
    (tab === 'all' || a.status === tab) && (!country || a.country === country) &&
    (!q || [a.name, a.company, a.referralCode, a.email, a.city].some((v) => v?.toLowerCase().includes(q.toLowerCase())))), [d, tab, q, country])

  const all = useMemo(() => d.agents.map((a) => agentMetrics(a, d)), [d])
  const count = (s) => d.agents.filter((a) => a.status === s).length

  const setStatus = async (a, status) => {
    if (status === 'Suspended' && !(await confirm({ title: `Suspend ${a.name}?`, message: 'The agent can no longer refer patients or see case updates. Existing patients stay with their coordinators.', confirmLabel: 'Suspend agent', tone: 'danger' }))) return
    actions.update('agents', a.id, { status, ...(status === 'Active' ? { verification: 'Verified', agreement: a.agreement === 'Expired' ? 'Signed' : a.agreement === 'Sent' ? 'Signed' : a.agreement } : {}) })
    toast(status === 'Active' ? `${a.name} verified and activated` : `${a.name} — ${status.toLowerCase()}`, { type: status === 'Suspended' ? 'warning' : 'success' })
  }
  const remove = async (a) => {
    if (a.m.patients.length) { toast(`${a.name} has ${a.m.patients.length} patients`, { type: 'error', description: 'Suspend the agent instead of deleting.' }); return }
    if (!(await confirm({ title: `Delete ${a.name}?`, message: 'The agent record will be removed.', confirmLabel: 'Delete agent', tone: 'danger' }))) return
    actions.remove('agents', a.id)
    toast(`${a.name} deleted`, { type: 'warning' })
  }

  const columns = [
    { key: 'name', header: 'Agent', sortable: true, minWidth: 220, render: (a) => <div className="flex items-center gap-3"><Avatar name={a.name} size="sm" /><div className="min-w-0"><p className="truncate font-semibold text-ink-900">{a.name}</p><p className="truncate text-xs text-ink-500">{a.company}</p></div></div> },
    { key: 'country', header: 'Country', sortable: true, sortValue: (a) => countryName(a.country), render: (a) => <CountryChip code={a.country} name={a.city} className="max-w-[130px]" /> },
    { key: 'contact', header: 'Contact', render: (a) => <div className="text-xs"><a href={`tel:${a.phone}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-1 text-ink-700 hover:text-brand-700"><Phone size={11} />{a.phone}</a><a href={`mailto:${a.email}`} onClick={(e) => e.stopPropagation()} className="flex max-w-[170px] items-center gap-1 truncate text-ink-500 hover:text-brand-700"><Mail size={11} />{a.email}</a></div> },
    { key: 'referred', header: 'Referred', sortable: true, align: 'center', sortValue: (a) => a.m.referred12, render: (a) => <div><p className="tabular font-semibold text-ink-900">{a.m.referred12}</p><p className="text-2xs text-ink-400">{a.m.conversion}% conv.</p></div> },
    { key: 'active', header: 'Active', sortable: true, align: 'center', sortValue: (a) => a.m.active + a.m.newEnquiries, render: (a) => <span className="tabular font-semibold text-ink-900">{a.m.active + a.m.newEnquiries}</span> },
    { key: 'revenue', header: 'Revenue (12 mo)', sortable: true, align: 'end', sortValue: (a) => a.m.revenue12, render: (a) => <span className="tabular font-semibold text-ink-900">{money(a.m.revenue12, { compact: true })}</span> },
    { key: 'commission', header: 'Commission', sortable: true, sortValue: (a) => a.m.pending, render: (a) => <div><p className="text-xs text-ink-700">{commissionLabel(a.commission)}</p>{a.m.pending > 0 && <p className="tabular text-2xs font-semibold text-gold-700">{money(a.m.pending)} pending</p>}</div> },
    { key: 'status', header: 'Status', sortable: true, render: (a) => <StatusBadge size="sm" status={a.status} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (a) => (
        <RowMenu items={[
          { label: 'View profile', icon: Eye, onClick: () => navigate(`/admin/agents/${a.id}`) },
          { label: 'Edit', icon: Pencil, onClick: () => setForm({ open: true, agent: a }) },
          a.status !== 'Active' && { label: a.status === 'Suspended' ? 'Reactivate' : 'Verify & activate', icon: a.status === 'Suspended' ? RotateCcw : ShieldCheck, onClick: () => setStatus(a, 'Active') },
          a.status === 'Active' && { label: 'Suspend', icon: Ban, tone: 'danger', onClick: () => setStatus(a, 'Suspended') },
          { divider: true },
          { label: 'Delete', icon: Trash2, tone: 'danger', onClick: () => remove(a) },
        ].filter(Boolean)} />
      ),
    },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.agents')} description="Referral partners abroad — their patients, conversion and commission." actions={<Button icon={Plus} onClick={() => setForm({ open: true, agent: null })}>Register agent</Button>} />
      <StatStrip items={[
        { label: 'Active agents', value: count('Active'), dot: 'bg-brand-500', hint: `${d.agents.length} registered in ${new Set(d.agents.map((a) => a.country)).size} countries` },
        { label: 'Patients referred', value: all.reduce((s, m) => s + m.referred12, 0), dot: 'bg-sky-500', hint: 'last 12 months' },
        { label: 'Revenue from agents', value: money(all.reduce((s, m) => s + m.revenue12, 0), { compact: true }), dot: 'bg-gold-500', hint: 'last 12 months' },
        { label: 'Commission pending', value: money(all.reduce((s, m) => s + m.pending, 0)), dot: 'bg-amber-500', tone: 'gold', hint: 'awaiting approval or payment' },
      ]} />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={[{ value: 'all', label: 'All agents', count: d.agents.length }, { value: 'Active', label: 'Active', count: count('Active') }, { value: 'Pending', label: 'Awaiting verification', count: count('Pending') }, { value: 'Suspended', label: 'Suspended', count: count('Suspended') }]} />
      <div className="mb-4 flex flex-wrap gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search name, company, referral code…" className="w-full sm:w-80" />
        <Select size="sm" wrapperClassName="w-full sm:w-52" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="All countries" options={COUNTRIES.filter((c) => d.agents.some((a) => a.country === c.code)).map((c) => ({ value: c.code, label: c.name }))} />
      </div>
      <DataTable rows={rows} columns={columns} pageSize={10} dense onRowClick={(a) => navigate(`/admin/agents/${a.id}`)} />
      <AgentFormModal open={form.open} agent={form.agent} onClose={() => setForm({ open: false, agent: null })} onSaved={(a) => !form.agent && navigate(`/admin/agents/${a.id}`)} />
    </div>
  )
}
