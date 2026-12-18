import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  UserPlus, Download, MoreHorizontal, Eye, Pencil, UserCog, CalendarPlus, Trash2, FolderHeart, Users, X, SlidersHorizontal, Columns3,
} from 'lucide-react'
import { useCollection, actions } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useT } from '@/i18n'
import {
  COORDINATORS, COUNTRIES, JOURNEY_PHASES, JOURNEY_STAGES, PRIORITIES, TREATMENT_CATEGORIES, countryName, categoryName,
} from '@/data/reference'
import { formatDate, timeAgo, toDate } from '@/lib/dates'
import { downloadCSV } from '@/lib/export'
import {
  Avatar, Button, Card, Checkbox, CountryChip, DataTable, Dropdown, EmptyState, PageHeader, PillTabs, PriorityBadge,
  SearchInput, Select, StatusBadge, Pagination, useConfirm, useToast,
} from '@/components/ui'
import { PatientWizard } from '@/components/patients/PatientWizard'
import { PatientDrawer } from '@/components/patients/PatientDrawer'
import { AssignTeamModal, ScheduleFollowUpModal } from '@/components/patients/PatientModals'

const PRIORITY_ORDER = { Low: 0, Medium: 1, High: 2, Urgent: 3 }
// Age, gender and condition are always visible inside the Patient and Treatment cells;
// these toggles add them as their own sortable columns.
const OPTIONAL_COLUMNS = [
  ['country', 'Country'], ['age', 'Age / gender (own column)'], ['condition', 'Condition (own column)'], ['team', 'Agent / coordinator'], ['created', 'Created date'],
]
const DEFAULT_HIDDEN = ['age', 'condition', 'created']
const COLS_KEY = 'hmt-patient-columns-v2'

export default function PatientManagement() {
  const t = useT()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const L = useLookups()
  const patients = useCollection('patients')
  const agents = useCollection('agents')

  const [phase, setPhase] = useState('all')
  const [q, setQ] = useState('')
  const [country, setCountry] = useState('')
  const [category, setCategory] = useState('')
  const [agent, setAgent] = useState('')
  const [priority, setPriority] = useState('')
  const [coordinator, setCoordinator] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [selected, setSelected] = useState([])
  const [mobilePage, setMobilePage] = useState(1)
  const [hiddenCols, setHiddenCols] = useState(() => {
    try { return JSON.parse(localStorage.getItem(COLS_KEY)) ?? DEFAULT_HIDDEN } catch { return DEFAULT_HIDDEN }
  })

  const [wizard, setWizard] = useState({ open: false, patient: null })
  const [preview, setPreview] = useState(null)
  const [assignFor, setAssignFor] = useState(null)
  const [followFor, setFollowFor] = useState(null)

  // ?new=1 opens registration directly (used by shortcuts elsewhere in the app)
  useEffect(() => {
    if (params.get('new')) { setWizard({ open: true, patient: null }); params.delete('new'); setParams(params, { replace: true }) }
  }, [params, setParams])
  useEffect(() => { try { localStorage.setItem(COLS_KEY, JSON.stringify(hiddenCols)) } catch { /* ignore */ } }, [hiddenCols])

  const phaseOf = (p) => JOURNEY_PHASES.find((ph) => ph.stages.includes(p.stage))?.id

  const base = useMemo(() => {
    const s = q.trim().toLowerCase()
    return patients.filter((p) =>
      (!s || [p.id, p.name, p.condition, p.treatment, p.phone, p.email, countryName(p.country)].some((v) => v?.toLowerCase().includes(s))) &&
      (!country || p.country === country) && (!category || p.category === category) &&
      (!agent || (agent === 'direct' ? !p.agentId : p.agentId === agent)) &&
      (!priority || p.priority === priority) && (!coordinator || p.coordinatorId === coordinator))
  }, [patients, q, country, category, agent, priority, coordinator])

  // Newest registrations first by default (column sorting overrides this).
  const rows = useMemo(
    () => (phase === 'all' ? base : base.filter((p) => phaseOf(p) === phase))
      .slice()
      .sort((a, b) => toDate(b.createdAt) - toDate(a.createdAt) || b.id.localeCompare(a.id)),
    [base, phase], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const phaseCounts = useMemo(() => base.reduce((m, p) => ({ ...m, [phaseOf(p)]: (m[phaseOf(p)] ?? 0) + 1 }), {}), [base]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeFilters = [
    country && { key: 'country', label: countryName(country), clear: () => setCountry('') },
    category && { key: 'category', label: categoryName(category), clear: () => setCategory('') },
    agent && { key: 'agent', label: agent === 'direct' ? 'Direct patients' : L.agent(agent)?.name, clear: () => setAgent('') },
    priority && { key: 'priority', label: `${priority} priority`, clear: () => setPriority('') },
    coordinator && { key: 'coordinator', label: L.staff(coordinator)?.name, clear: () => setCoordinator('') },
  ].filter(Boolean)
  const clearAll = () => { setQ(''); setCountry(''); setCategory(''); setAgent(''); setPriority(''); setCoordinator('') }

  useEffect(() => { setMobilePage(1) }, [q, country, category, agent, priority, coordinator, phase])

  /* ---------- actions ---------- */
  const openEdit = (p) => { setPreview(null); setWizard({ open: true, patient: p }) }
  const openAssign = (p) => { setPreview(null); setAssignFor(p) }
  const openFollow = (p) => { setPreview(null); setFollowFor(p) }
  const remove = async (p) => {
    const ok = await confirm({
      title: `Delete ${p.name}?`,
      message: 'The patient record and its case will be removed from this demo. Follow-ups and bookings that reference the patient stay in the data.',
      confirmLabel: 'Delete patient', tone: 'danger',
    })
    if (!ok) return
    actions.remove('patients', p.id)
    setSelected((s) => s.filter((id) => id !== p.id))
    toast(`${p.name} deleted`, { type: 'warning' })
  }

  const exportRows = (list, name) => {
    downloadCSV(name, list, [
      { key: 'id', header: 'Patient ID' }, { key: 'name', header: 'Name' }, { header: 'Country', value: (p) => countryName(p.country) },
      { key: 'age', header: 'Age' }, { key: 'gender', header: 'Gender' }, { key: 'condition', header: 'Medical condition' },
      { header: 'Treatment category', value: (p) => categoryName(p.category) }, { key: 'treatment', header: 'Treatment' },
      { header: 'Agent', value: (p) => L.agent(p.agentId)?.name ?? 'Direct' }, { header: 'Coordinator', value: (p) => L.staff(p.coordinatorId)?.name },
      { key: 'stage', header: 'Stage' }, { key: 'status', header: 'Status' }, { key: 'priority', header: 'Priority' },
      { key: 'phone', header: 'Phone' }, { key: 'email', header: 'Email' }, { key: 'createdAt', header: 'Created' },
    ])
    toast(`Exported ${list.length} patients`, { description: name })
  }

  const bulkAssign = (coordId) => {
    const c = COORDINATORS.find((x) => x.id === coordId)
    selected.forEach((id) => {
      actions.update('patients', id, { coordinatorId: coordId, lastActivity: new Date().toISOString() })
      actions.logActivity(id, 'Coordinator assigned', c.name)
    })
    toast(`${selected.length} patients assigned to ${c.name}`)
    setSelected([])
  }

  const rowMenu = (p) => (
    <Dropdown
      width={220}
      trigger={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${p.name}`}><MoreHorizontal size={16} /></Button>}
      items={[
        { label: 'View patient', icon: Eye, onClick: () => setPreview(p) },
        { label: 'Open case', icon: FolderHeart, onClick: () => navigate(`/admin/cases/${p.id}`) },
        { label: 'Edit patient', icon: Pencil, onClick: () => openEdit(p) },
        { label: 'Assign coordinator & agent', icon: UserCog, onClick: () => openAssign(p) },
        { label: 'Schedule follow-up', icon: CalendarPlus, onClick: () => openFollow(p) },
        { divider: true },
        { label: 'Delete patient', icon: Trash2, tone: 'danger', onClick: () => remove(p) },
      ]}
    />
  )

  const allColumns = [
    {
      key: 'name', header: 'Patient / ID', sortable: true, minWidth: 200,
      render: (p) => (
        <div className="flex items-center gap-3">
          <Avatar name={p.name} size="sm" />
          <div className="min-w-0">
            <p className="max-w-[160px] truncate font-semibold text-ink-900" title={p.name}>{p.name}</p>
            <p className="tabular whitespace-nowrap text-xs text-ink-500">{p.id} · {p.age ?? '—'} {p.gender === 'Female' ? 'F' : 'M'}</p>
          </div>
        </div>
      ),
    },
    { key: 'country', header: 'Country', sortable: true, sortValue: (p) => countryName(p.country), render: (p) => <CountryChip code={p.country} name={countryName(p.country)} className="max-w-[124px]" /> },
    { key: 'age', header: 'Age / gender', sortable: true, sortValue: (p) => p.age ?? -1, render: (p) => <span className="whitespace-nowrap">{p.age ?? '—'} · {p.gender === 'Female' ? 'F' : 'M'}</span> },
    { key: 'condition', header: 'Condition', sortable: true, render: (p) => <p className="max-w-[180px] truncate" title={p.condition}>{p.condition}</p> },
    {
      key: 'category', header: 'Treatment / condition', sortable: true, sortValue: (p) => categoryName(p.category),
      render: (p) => (
        <div className="max-w-[170px]" title={`${p.treatment} — ${p.condition}`}>
          <p className="truncate font-medium text-ink-900">{categoryName(p.category)}</p>
          <p className="truncate text-xs text-ink-500">{p.condition}</p>
        </div>
      ),
    },
    {
      key: 'team', header: 'Agent / coordinator', sortable: true, sortValue: (p) => L.agent(p.agentId)?.name ?? 'zz',
      render: (p) => (
        <div className="whitespace-nowrap">
          <p className={L.agent(p.agentId) ? 'text-ink-900' : 'text-ink-400'}>{L.agent(p.agentId)?.name ?? 'Direct'}</p>
          <p className="text-xs text-ink-500">{L.staff(p.coordinatorId)?.name ?? 'Unassigned'}</p>
        </div>
      ),
    },
    {
      key: 'stage', header: 'Current stage', sortable: true, sortValue: (p) => JOURNEY_STAGES.indexOf(p.stage),
      render: (p) => (
        <div className="whitespace-nowrap">
          <StatusBadge status={p.status} size="sm" />
          <p className="mt-1 text-2xs text-ink-500">{t(`journey.${p.stage}`)} · {JOURNEY_STAGES.indexOf(p.stage) + 1}/14</p>
        </div>
      ),
    },
    { key: 'priority', header: 'Priority', sortable: true, sortValue: (p) => PRIORITY_ORDER[p.priority], render: (p) => <PriorityBadge priority={p.priority} /> },
    { key: 'created', header: 'Created', sortable: true, sortValue: (p) => toDate(p.createdAt).getTime(), render: (p) => <span className="whitespace-nowrap text-xs text-ink-500">{formatDate(p.createdAt)}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: rowMenu },
  ]
  const columns = allColumns.filter((c) => !hiddenCols.includes(c.key))

  const MOBILE_SIZE = 8
  const mobileRows = [...rows].sort((a, b) => toDate(b.lastActivity) - toDate(a.lastActivity))
  const mobilePages = Math.max(1, Math.ceil(mobileRows.length / MOBILE_SIZE))

  return (
    <div className="animate-fade-in">
      <PageHeader
        title={t('nav.patients')}
        description={`${patients.length} patients · ${patients.filter((p) => p.stage === 'Enquiry').length} new enquiries waiting for first contact`}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={() => exportRows(rows, `patients-${new Date().toISOString().slice(0, 10)}.csv`)}>Export</Button>
            <Button icon={UserPlus} onClick={() => setWizard({ open: true, patient: null })}>Add patient</Button>
          </>
        }
      />

      <PillTabs
        className="mb-4"
        value={phase}
        onChange={setPhase}
        tabs={[{ value: 'all', label: 'All patients', count: base.length }, ...JOURNEY_PHASES.map((ph) => ({ value: ph.id, label: ph.label, count: phaseCounts[ph.id] ?? 0 }))]}
      />

      <Card padded={false} className="overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-2 p-4">
          <SearchInput value={q} onChange={setQ} placeholder="Search name, ID, condition, phone…" className="w-full md:w-80" />
          <Button variant={showFilters || activeFilters.length ? 'soft' : 'secondary'} size="sm" icon={SlidersHorizontal} onClick={() => setShowFilters((s) => !s)} className="h-10">
            Filters{activeFilters.length ? ` · ${activeFilters.length}` : ''}
          </Button>
          <div className="ms-auto hidden md:block">
            <Dropdown width={230} trigger={<Button variant="ghost" size="sm" icon={Columns3} className="h-10">Columns</Button>}>
              {() => (
                <div className="p-1">
                  <p className="px-1.5 pb-2 pt-1 text-2xs font-semibold text-ink-400">Show columns</p>
                  {OPTIONAL_COLUMNS.map(([key, label]) => (
                    <div key={key} className="rounded-lg px-1.5 py-1.5 hover:bg-canvas">
                      <Checkbox checked={!hiddenCols.includes(key)} onChange={(v) => setHiddenCols((h) => (v ? h.filter((x) => x !== key) : [...h, key]))} label={label} />
                    </div>
                  ))}
                </div>
              )}
            </Dropdown>
          </div>
        </div>

        {showFilters && (
          <div className="grid grid-cols-2 gap-2 border-t border-line bg-canvas/50 p-4 md:grid-cols-3 xl:grid-cols-5">
            <Select size="sm" value={country} onChange={(e) => setCountry(e.target.value)} placeholder="All countries"
              options={COUNTRIES.filter((c) => patients.some((p) => p.country === c.code)).map((c) => ({ value: c.code, label: c.name }))} />
            <Select size="sm" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="All treatments" options={TREATMENT_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />
            <Select size="sm" value={agent} onChange={(e) => setAgent(e.target.value)} placeholder="All agents"
              options={[{ value: 'direct', label: 'Direct patients only' }, ...agents.map((a) => ({ value: a.id, label: a.name }))]} />
            <Select size="sm" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="All priorities" options={PRIORITIES} />
            <Select size="sm" value={coordinator} onChange={(e) => setCoordinator(e.target.value)} placeholder="All coordinators" options={COORDINATORS.map((c) => ({ value: c.id, label: c.name }))} wrapperClassName="col-span-2 md:col-span-1" />
          </div>
        )}

        {(activeFilters.length > 0 || q) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2.5">
            <span className="text-xs text-ink-500">{rows.length} result{rows.length === 1 ? '' : 's'}</span>
            {activeFilters.map((f) => (
              <button key={f.key} onClick={f.clear} className="inline-flex items-center gap-1 rounded-full bg-mint px-2.5 py-1 text-xs font-medium text-brand-800 hover:bg-brand-100">
                {f.label} <X size={12} />
              </button>
            ))}
            <button onClick={clearAll} className="text-xs font-semibold text-brand-700 hover:underline">{t('common.clearFilters')}</button>
          </div>
        )}

        {/* Bulk bar */}
        {selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-line bg-forest-900 px-4 py-2.5 text-white">
            <span className="text-[13px] font-semibold">{selected.length} selected</span>
            <span className="mx-1 h-4 w-px bg-white/20" />
            <Dropdown
              width={240}
              trigger={<Button size="sm" variant="ghost" icon={UserCog} className="text-white hover:bg-white/10">Assign coordinator</Button>}
              items={COORDINATORS.map((c) => ({ label: c.name, meta: c.languages[1], onClick: () => bulkAssign(c.id) }))}
            />
            <Button size="sm" variant="ghost" icon={Download} className="text-white hover:bg-white/10" onClick={() => exportRows(patients.filter((p) => selected.includes(p.id)), 'patients-selected.csv')}>Export selected</Button>
            <button onClick={() => setSelected([])} className="ms-auto text-[13px] font-medium text-white/70 hover:text-white">Clear selection</button>
          </div>
        )}

        {/* Desktop table */}
        <div className="hidden md:block">
          <DataTable
            bare
            dense
            rows={rows}
            columns={columns}
            pageSize={10}
            selectable
            selected={selected}
            onSelectedChange={setSelected}
            onRowClick={setPreview}
            empty={
              <EmptyState
                icon={Users}
                title={patients.length ? 'No patients match these filters' : 'No patients yet'}
                description={patients.length ? 'Try a different search, or clear the filters.' : 'Register the first patient to start a case.'}
                action={patients.length ? <Button variant="secondary" onClick={() => { clearAll(); setPhase('all') }}>Clear filters</Button> : <Button icon={UserPlus} onClick={() => setWizard({ open: true, patient: null })}>Add patient</Button>}
              />
            }
          />
        </div>

        {/* Phone cards */}
        <ul className="divide-y divide-line border-t border-line md:hidden">
          {mobileRows.length === 0 && <EmptyState icon={Users} title="No patients match" description="Try a different search or clear the filters." />}
          {mobileRows.slice((mobilePage - 1) * MOBILE_SIZE, mobilePage * MOBILE_SIZE).map((p) => (
            <li key={p.id} className="flex items-start gap-3 px-4 py-3.5" onClick={() => setPreview(p)}>
              <Avatar name={p.name} />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink-900">{p.name}</p>
                    <p className="tabular text-xs text-ink-500">{p.id} · {p.age ?? '—'} · {countryName(p.country)}</p>
                  </div>
                  <div onClick={(e) => e.stopPropagation()}>{rowMenu(p)}</div>
                </div>
                <p className="mt-1 truncate text-[13px] text-ink-700">{categoryName(p.category)} — {p.treatment}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StatusBadge status={p.status} size="sm" />
                  <PriorityBadge priority={p.priority} />
                  <span className="text-2xs text-ink-400">{timeAgo(p.lastActivity)}</span>
                </div>
              </div>
            </li>
          ))}
          {mobilePages > 1 && (
            <li className="flex items-center justify-between px-4 py-3 text-xs text-ink-500">
              <span>{mobileRows.length} patients</span>
              <Pagination page={mobilePage} pages={mobilePages} onChange={setMobilePage} />
            </li>
          )}
        </ul>
      </Card>

      <p className="mt-3 hidden text-xs text-ink-400 md:block">Tip: click a row for a quick view, or tick rows to assign a coordinator to several patients at once.</p>

      <PatientWizard
        open={wizard.open}
        patient={wizard.patient}
        onClose={() => setWizard({ open: false, patient: null })}
        onSaved={(p) => { if (!wizard.patient) setPreview(p) }}
      />
      <PatientDrawer
        patient={preview ? patients.find((x) => x.id === preview.id) ?? preview : null}
        onClose={() => setPreview(null)}
        onEdit={openEdit}
        onAssign={openAssign}
        onFollowUp={openFollow}
      />
      <AssignTeamModal patient={assignFor} onClose={() => setAssignFor(null)} />
      <ScheduleFollowUpModal patient={followFor} onClose={() => setFollowFor(null)} />
      <span className="sr-only" aria-live="polite">{rows.length} patients shown</span>
    </div>
  )
}
