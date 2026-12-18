import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MoreHorizontal, Eye, UserCog, CalendarPlus, MessageCircle, ArrowUpCircle } from 'lucide-react'
import { useCollection, actions } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useT } from '@/i18n'
import { COORDINATORS, JOURNEY_STAGES, PRIORITIES, countryName, categoryName } from '@/data/reference'
import { timeAgo, toDate } from '@/lib/dates'
import { Avatar, Button, Card, CountryChip, DataTable, Dropdown, PriorityBadge, SearchInput, Select, StatusBadge, useToast } from '@/components/ui'
import { AssignTeamModal, ScheduleFollowUpModal } from '@/components/patients/PatientModals'

const PRIORITY_ORDER = { Low: 0, Medium: 1, High: 2, Urgent: 3 }

export function RecentPatients() {
  const t = useT()
  const toast = useToast()
  const navigate = useNavigate()
  const L = useLookups()
  const patients = useCollection('patients')
  const [q, setQ] = useState('')
  const [stage, setStage] = useState('')
  const [priority, setPriority] = useState('')
  const [coordinator, setCoordinator] = useState('')
  const [assignFor, setAssignFor] = useState(null)
  const [followFor, setFollowFor] = useState(null)

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return patients.filter((p) =>
      (!s || [p.id, p.name, p.treatment, p.condition, countryName(p.country), L.agent(p.agentId)?.name].some((v) => v?.toLowerCase().includes(s))) &&
      (!stage || p.stage === stage) && (!priority || p.priority === priority) && (!coordinator || p.coordinatorId === coordinator))
  }, [patients, q, stage, priority, coordinator, L])

  const filtersOn = q || stage || priority || coordinator

  const columns = [
    {
      key: 'name', header: 'Patient / ID', sortable: true, minWidth: 190,
      render: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-semibold text-ink-900">{p.name}</p>
            <p className="tabular truncate text-xs text-ink-500">{p.id} · {p.gender}{p.age ? `, ${p.age}` : ''}</p>
          </div>
        </div>
      ),
    },
    { key: 'country', header: 'Country', sortable: true, sortValue: (p) => countryName(p.country), render: (p) => <CountryChip code={p.country} name={countryName(p.country)} className="max-w-[128px]" /> },
    {
      key: 'treatment', header: 'Treatment', sortable: true,
      render: (p) => (
        <div className="min-w-0 max-w-[150px]">
          <p className="truncate font-medium text-ink-900">{categoryName(p.category)}</p>
          <p className="truncate text-xs text-ink-500" title={p.treatment}>{p.treatment}</p>
        </div>
      ),
    },
    {
      key: 'team', header: 'Agent / coordinator', sortable: true, sortValue: (p) => L.agent(p.agentId)?.name ?? 'zz',
      render: (p) => (
        <div className="whitespace-nowrap">
          <p className={L.agent(p.agentId) ? 'text-ink-900' : 'text-ink-400'}>{L.agent(p.agentId)?.name ?? 'Direct patient'}</p>
          <p className="text-xs text-ink-500">{L.staff(p.coordinatorId)?.name ?? '—'}</p>
        </div>
      ),
    },
    {
      key: 'status', header: 'Current status', sortable: true, sortValue: (p) => JOURNEY_STAGES.indexOf(p.stage),
      render: (p) => (
        <div className="whitespace-nowrap">
          <StatusBadge status={p.status} />
          <p className="mt-1 text-2xs text-ink-500">{t(`journey.${p.stage}`)} · stage {JOURNEY_STAGES.indexOf(p.stage) + 1} of 14</p>
        </div>
      ),
    },
    { key: 'priority', header: 'Priority', sortable: true, sortValue: (p) => PRIORITY_ORDER[p.priority], render: (p) => <PriorityBadge priority={p.priority} /> },
    { key: 'lastActivity', header: 'Last activity', sortable: true, sortValue: (p) => toDate(p.lastActivity).getTime(), render: (p) => <span className="whitespace-nowrap text-xs text-ink-500">{timeAgo(p.lastActivity)}</span> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end',
      render: (p) => (
        <Dropdown
          width={220}
          trigger={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}><MoreHorizontal size={16} /></Button>}
          items={[
            { label: 'Open case', icon: Eye, onClick: () => navigate(`/admin/cases/${p.id}`) },
            { label: 'Assign team & priority', icon: UserCog, onClick: () => setAssignFor(p) },
            { label: 'Schedule follow-up', icon: CalendarPlus, onClick: () => setFollowFor(p) },
            p.priority !== 'Urgent' && {
              label: 'Escalate to urgent', icon: ArrowUpCircle,
              onClick: () => {
                actions.update('patients', p.id, { priority: 'Urgent', lastActivity: new Date().toISOString() })
                actions.logActivity(p.id, 'Priority escalated', `${p.priority} → Urgent`)
                toast(`${p.name} escalated to Urgent`, { type: 'warning' })
              },
            },
            { divider: true },
            { label: 'Message patient', icon: MessageCircle, onClick: () => navigate('/admin/communication') },
          ].filter(Boolean)}
        />
      ),
    },
  ]

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-5">
        <div>
          <h3 className="text-[15px] font-semibold text-ink-900">Recent patients</h3>
          <p className="text-[13px] text-ink-500">Sorted by latest activity · {rows.length} of {patients.length}</p>
        </div>
        <Link to="/admin/patients" className="text-[13px] font-semibold text-brand-700 hover:underline">Open Patient Management</Link>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-5 py-4">
        <SearchInput value={q} onChange={setQ} placeholder="Search name, ID, treatment, agent…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-full sm:w-44" value={stage} onChange={(e) => setStage(e.target.value)} placeholder="All stages" options={JOURNEY_STAGES.map((s) => ({ value: s, label: t(`journey.${s}`) }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-36" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="All priorities" options={PRIORITIES} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-44" value={coordinator} onChange={(e) => setCoordinator(e.target.value)} placeholder="All coordinators" options={COORDINATORS.map((c) => ({ value: c.id, label: c.name }))} />
        {filtersOn && <Button variant="ghost" size="sm" onClick={() => { setQ(''); setStage(''); setPriority(''); setCoordinator('') }}>{t('common.clearFilters')}</Button>}
      </div>
      <DataTable
        bare
        rows={rows}
        columns={columns}
        dense
        pageSize={8}
        pageSizes={[8, 15, 25]}
        initialSort={{ key: 'lastActivity', dir: 'desc' }}
        onRowClick={(p) => navigate(`/admin/cases/${p.id}`)}
      />
      <AssignTeamModal patient={assignFor} onClose={() => setAssignFor(null)} />
      <ScheduleFollowUpModal patient={followFor} onClose={() => setFollowFor(null)} />
    </Card>
  )
}
