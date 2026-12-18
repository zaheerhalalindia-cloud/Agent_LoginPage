import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, MapPin, Star, Globe2, Eye, Pencil, Trash2, LayoutGrid, List, BadgeCheck, MoreHorizontal, Building2, Users } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useStore, actions } from '@/store/store'
import { useT } from '@/i18n'
import { TREATMENT_CATEGORIES, categoryName } from '@/data/reference'
import { coverStyle, hospitalInitials } from '@/lib/hospitals'
import { Badge, Button, Card, DataTable, Dropdown, EmptyState, PageHeader, PillTabs, SearchInput, Segmented, Select, StatusBadge, useConfirm, useToast } from '@/components/ui'
import { HospitalForm, HOSPITAL_STATUSES } from '@/components/network/HospitalForm'

const selectData = (s) => s.data

export default function HospitalList() {
  const t = useT()
  const toast = useToast()
  const confirm = useConfirm()
  const navigate = useNavigate()
  const d = useStore(selectData)
  const [q, setQ] = useState('')
  const [city, setCity] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [status, setStatus] = useState('all')
  const [view, setView] = useState('grid')
  const [form, setForm] = useState({ open: false, hospital: null })

  const stats = useMemo(() => Object.fromEntries(d.hospitals.map((h) => [h.id, {
    patients: d.patients.filter((p) => p.hospitalId === h.id).length,
    doctors: d.doctors.filter((x) => x.hospitalId === h.id).length,
  }])), [d])

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.hospitals.filter((h) =>
      (!s || [h.name, h.city, h.state, ...h.departments].some((v) => v?.toLowerCase().includes(s))) &&
      (!city || h.city === city) && (!specialty || h.specialties.includes(specialty)) &&
      (status === 'all' || (status === 'attention' ? ['Pending Verification', 'Suspended', 'Inactive'].includes(h.status) : h.status === status)))
  }, [d.hospitals, q, city, specialty, status])

  const changeStatus = (h, s) => {
    actions.update('hospitals', h.id, { status: s, verification: s === 'Pending Verification' ? 'Pending Verification' : 'Verified' })
    toast(`${h.name} — ${s}`)
  }
  const remove = async (h) => {
    if (stats[h.id].patients > 0) { toast(`${h.name} has ${stats[h.id].patients} patient cases`, { type: 'error', description: 'Mark it Inactive instead of deleting it.' }); return }
    if (!(await confirm({ title: `Delete ${h.name}?`, message: 'The hospital and its listing will be removed. Doctors linked to it stay in the directory.', confirmLabel: 'Delete hospital', tone: 'danger' }))) return
    actions.remove('hospitals', h.id)
    toast(`${h.name} deleted`, { type: 'warning' })
  }
  const menu = (h) => (
    <Dropdown width={230} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${h.name}`}><MoreHorizontal size={16} /></Button>}
      items={[
        { label: 'View profile', icon: Eye, onClick: () => navigate(`/admin/hospitals/${h.id}`) },
        { label: 'Edit details', icon: Pencil, onClick: () => setForm({ open: true, hospital: h }) },
        { heading: 'Status' },
        ...HOSPITAL_STATUSES.map((s) => ({ label: s, active: h.status === s, onClick: () => changeStatus(h, s) })),
        { divider: true },
        { label: 'Delete hospital', icon: Trash2, tone: 'danger', onClick: () => remove(h) },
      ]} />
  )

  const columns = [
    {
      key: 'name', header: 'Hospital', sortable: true, minWidth: 260,
      render: (h) => (
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-xs font-bold text-white" style={coverStyle(h.hue)}>{hospitalInitials(h.name)}</span>
          <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{h.name}</p><p className="text-xs text-ink-500">{h.city}, {h.state}</p></div>
        </div>
      ),
    },
    { key: 'specialty', header: 'Specialty', sortValue: (h) => categoryName(h.specialties[0]), sortable: true, render: (h) => <p className="max-w-[180px] truncate">{h.specialties.map(categoryName).join(', ')}</p> },
    { key: 'departments', header: 'Departments', sortable: true, sortValue: (h) => h.departments.length, align: 'center', render: (h) => h.departments.length },
    { key: 'status', header: 'Status', sortable: true, render: (h) => <StatusBadge size="sm" status={h.status} /> },
    { key: 'intl', header: 'Intl. services', sortable: true, sortValue: (h) => h.intlServices.length, render: (h) => (h.intlDesk ? <Badge tone="success" size="sm">Desk · {h.intlServices.length}</Badge> : <Badge size="sm">Partner</Badge>) },
    { key: 'patients', header: 'Patients', sortable: true, sortValue: (h) => stats[h.id].patients, align: 'center', render: (h) => stats[h.id].patients },
    {
      key: 'performance', header: 'Performance', sortable: true, render: (h) => (
        <div className="flex items-center gap-2">
          <div className="h-1.5 w-16 rounded-full bg-ink-900/[0.06]"><div className="h-full rounded-full bg-brand-500" style={{ width: `${h.performance}%` }} /></div>
          <span className="tabular text-xs font-semibold text-ink-900">{h.performance || '—'}</span>
        </div>
      ),
    },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: menu },
  ]

  const cities = [...new Set(d.hospitals.map((h) => h.city))].sort()
  const counts = { all: d.hospitals.length, Active: d.hospitals.filter((h) => h.status === 'Active').length, attention: d.hospitals.filter((h) => ['Pending Verification', 'Suspended', 'Inactive'].includes(h.status)).length }

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.hospitals')} description={`${d.hospitals.length} partner hospitals across ${cities.length} cities · ${d.doctors.length} doctors`}
        actions={<Button icon={Plus} onClick={() => setForm({ open: true, hospital: null })}>Add hospital</Button>} />
      <PillTabs className="mb-4" value={status} onChange={setStatus} tabs={[{ value: 'all', label: 'All hospitals', count: counts.all }, { value: 'Active', label: 'Active', count: counts.Active }, { value: 'attention', label: 'Needs review', count: counts.attention }]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search hospital, city, department…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-40" value={city} onChange={(e) => setCity(e.target.value)} placeholder="All cities" options={cities} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-52" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="All specialties" options={TREATMENT_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />
        <Segmented className="ms-auto hidden md:inline-flex" value={view} onChange={setView} options={[{ value: 'grid', label: 'Cards', icon: LayoutGrid }, { value: 'table', label: 'Table', icon: List }]} />
      </div>

      {rows.length === 0 ? (
        <Card><EmptyState icon={Building2} title="No hospitals match" description="Try another city or specialty." action={<Button variant="secondary" onClick={() => { setQ(''); setCity(''); setSpecialty(''); setStatus('all') }}>Clear filters</Button>} /></Card>
      ) : view === 'table' ? (
        <DataTable rows={rows} columns={columns} pageSize={12} onRowClick={(h) => navigate(`/admin/hospitals/${h.id}`)} />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((h) => (
            <Card key={h.id} padded={false} className="group flex flex-col overflow-hidden transition hover:shadow-lift">
              <Link to={`/admin/hospitals/${h.id}`} className="relative block h-28 overflow-hidden" style={coverStyle(h.hue)}>
                <div className="girih absolute inset-0 opacity-[0.12]" aria-hidden />
                <span className="absolute bottom-3 start-4 grid h-12 w-12 place-items-center rounded-xl bg-white/95 text-sm font-bold shadow-card" style={{ color: `hsl(${h.hue} 45% 26%)` }}>{hospitalInitials(h.name)}</span>
                <span className="absolute end-3 top-3 flex gap-1">{h.accreditation.map((a) => <span key={a} className="rounded-md bg-black/25 px-1.5 py-0.5 text-2xs font-semibold text-white backdrop-blur">{a}</span>)}</span>
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/admin/hospitals/${h.id}`} className="block truncate font-semibold text-ink-900 hover:text-brand-700">{h.name}</Link>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} />{h.city}, {h.state}</p>
                  </div>
                  {menu(h)}
                </div>
                <p className="mt-2 line-clamp-1 text-[13px] text-ink-700">{h.specialties.map(categoryName).join(' · ')}</p>
                <div className="mb-4 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-500">
                  <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold-500 text-gold-500" /><b className="font-semibold text-ink-900">{h.rating || 'New'}</b>{h.reviews ? ` (${h.reviews})` : ''}</span>
                  <span className="inline-flex items-center gap-1"><Users size={12} />{stats[h.id].patients} patients</span>
                  <span>{h.departments.length} departments</span>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                  <StatusBadge size="sm" status={h.status} />
                  {h.intlDesk && <span className="inline-flex items-center gap-1 text-2xs font-medium text-brand-700"><Globe2 size={12} />International desk</span>}
                  {h.verification === 'Verified' && <span className={cn('inline-flex items-center gap-1 text-2xs font-medium text-ink-500')}><BadgeCheck size={13} className="text-brand-600" />Verified</span>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <HospitalForm open={form.open} hospital={form.hospital} onClose={() => setForm({ open: false, hospital: null })} onSaved={(h) => !form.hospital && navigate(`/admin/hospitals/${h.id}`)} />
    </div>
  )
}
