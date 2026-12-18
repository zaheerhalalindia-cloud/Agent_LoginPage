import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Star, Eye, Pencil, Trash2, MoreHorizontal, Stethoscope, LayoutGrid, List } from 'lucide-react'
import { useStore, actions } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { TREATMENT_CATEGORIES, categoryName } from '@/data/reference'
import { Avatar, Badge, Button, Card, DataTable, Dropdown, EmptyState, PageHeader, SearchInput, Segmented, Select, useConfirm, useToast } from '@/components/ui'
import { DoctorFormModal, DoctorDrawer } from '@/components/network/DoctorModals'

const selectData = (s) => s.data

export default function DoctorList() {
  const t = useT()
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const d = useStore(selectData)
  const [q, setQ] = useState('')
  const [hospital, setHospital] = useState('')
  const [specialty, setSpecialty] = useState('')
  const [gender, setGender] = useState('')
  const [language, setLanguage] = useState('')
  const [view, setView] = useState('grid')
  const [form, setForm] = useState({ open: false, doctor: null })
  const [viewing, setViewing] = useState(null)

  const hospitalName = (id) => d.hospitals.find((h) => h.id === id)?.name ?? '—'
  const languages = useMemo(() => [...new Set(d.doctors.flatMap((x) => x.languages))].sort(), [d.doctors])
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.doctors.filter((x) =>
      (!s || [x.name, x.department, x.qualifications, hospitalName(x.hospitalId)].some((v) => v?.toLowerCase().includes(s))) &&
      (!hospital || x.hospitalId === hospital) && (!specialty || x.specialty === specialty) && (!gender || x.gender === gender) && (!language || x.languages.includes(language)))
  }, [d, q, hospital, specialty, gender, language]) // eslint-disable-line react-hooks/exhaustive-deps

  const remove = async (x) => {
    const linked = d.patients.filter((p) => p.doctorId === x.id).length
    if (linked) { toast(`${x.name} is assigned to ${linked} patient${linked > 1 ? 's' : ''}`, { type: 'error', description: 'Reassign those cases first.' }); return }
    if (!(await confirm({ title: `Remove ${x.name}?`, message: 'The doctor profile will no longer be shown to patients.', confirmLabel: 'Remove doctor', tone: 'danger' }))) return
    actions.remove('doctors', x.id)
    toast(`${x.name} removed`, { type: 'warning' })
  }
  const menu = (x) => (
    <Dropdown width={200} trigger={<Button variant="ghost" size="icon-sm" aria-label={`Actions for ${x.name}`}><MoreHorizontal size={16} /></Button>}
      items={[{ label: 'View profile', icon: Eye, onClick: () => setViewing(x) }, { label: 'Edit', icon: Pencil, onClick: () => setForm({ open: true, doctor: x }) }, { divider: true }, { label: 'Remove', icon: Trash2, tone: 'danger', onClick: () => remove(x) }]} />
  )

  const columns = [
    { key: 'name', header: 'Doctor', sortable: true, minWidth: 230, render: (x) => <div className="flex items-center gap-3"><Avatar name={x.name} size="sm" /><div className="min-w-0"><p className="truncate font-semibold text-ink-900">{x.name}</p><p className="truncate text-xs text-ink-500">{x.title}</p></div></div> },
    { key: 'hospital', header: 'Hospital', sortable: true, sortValue: (x) => hospitalName(x.hospitalId), render: (x) => <p className="max-w-[200px] truncate">{hospitalName(x.hospitalId)}</p> },
    { key: 'department', header: 'Department', sortable: true, render: (x) => <p className="max-w-[160px] truncate">{x.department}</p> },
    { key: 'experience', header: 'Experience', sortable: true, render: (x) => `${x.experience} yrs` },
    { key: 'rating', header: 'Rating', sortable: true, render: (x) => <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold-500 text-gold-500" />{x.rating || '—'}</span> },
    { key: 'consultFee', header: 'Fee', sortable: true, render: (x) => money(x.consultFee) },
    { key: 'available', header: 'Days', render: (x) => <span className="whitespace-nowrap text-xs">{x.available.join(' · ')}</span> },
    { key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: menu },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.doctors')} description={`${d.doctors.length} doctors at ${d.hospitals.length} hospitals · ${d.doctors.filter((x) => x.gender === 'Female').length} female specialists`}
        actions={<Button icon={Plus} onClick={() => setForm({ open: true, doctor: null })}>Add doctor</Button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search doctor, department, hospital…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-52" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="All hospitals" options={d.hospitals.map((h) => ({ value: h.id, label: h.name }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-48" value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="All specialties" options={TREATMENT_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-32" value={gender} onChange={(e) => setGender(e.target.value)} placeholder="Any gender" options={['Female', 'Male']} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-36" value={language} onChange={(e) => setLanguage(e.target.value)} placeholder="Any language" options={languages} />
        <Segmented className="ms-auto hidden md:inline-flex" value={view} onChange={setView} options={[{ value: 'grid', label: 'Cards', icon: LayoutGrid }, { value: 'table', label: 'Table', icon: List }]} />
      </div>
      {rows.length === 0 ? <Card><EmptyState icon={Stethoscope} title="No doctors match" description="Try a different filter." /></Card> : view === 'table' ? (
        <DataTable rows={rows} columns={columns} pageSize={12} onRowClick={setViewing} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((x) => (
            <Card key={x.id} className="flex flex-col">
              <div className="flex items-start gap-3">
                <Avatar name={x.name} size="lg" />
                <div className="min-w-0 flex-1">
                  <button type="button" onClick={() => setViewing(x)} className="block truncate text-start font-semibold text-ink-900 hover:text-brand-700">{x.name}</button>
                  <p className="truncate text-xs text-ink-500">{x.title}</p>
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-700"><Star size={12} className="fill-gold-500 text-gold-500" />{x.rating || 'New'} · {x.experience} yrs · {x.gender}</p>
                </div>
                {menu(x)}
              </div>
              <p className="mt-3 text-[13px] font-medium text-ink-900">{x.department} <span className="font-normal text-ink-500">· {categoryName(x.specialty)}</span></p>
              <Link to={`/admin/hospitals/${x.hospitalId}`} className="truncate text-[13px] text-brand-700 hover:underline">{hospitalName(x.hospitalId)}</Link>
              <div className="mt-3 flex flex-wrap gap-1">{x.languages.map((l) => <Badge key={l} size="sm">{l}</Badge>)}</div>
              <div className="mt-auto flex items-center justify-between border-t border-line pt-3 text-xs text-ink-500">
                <span>{x.available.join(' · ')}</span><span className="tabular font-semibold text-ink-900">{money(x.consultFee)}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
      <DoctorFormModal open={form.open} doctor={form.doctor} onClose={() => setForm({ open: false, doctor: null })} />
      <DoctorDrawer doctor={viewing} onClose={() => setViewing(null)} onEdit={(x) => { setViewing(null); setForm({ open: true, doctor: x }) }} />
    </div>
  )
}
