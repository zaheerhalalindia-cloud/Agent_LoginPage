import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, BedDouble, Pencil, FolderHeart } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { formatDate, relativeDay, diffDays, dayOffset } from '@/lib/dates'
import { Button, DataTable, PageHeader, SearchInput, Select, useToast } from '@/components/ui'
import { FormModal, StatusMenu, RowMenu } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from './shared'

const STATUSES = ['Requested', 'Confirmed', 'Admitted', 'Discharged', 'Cancelled']

export default function Admissions() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [hospital, setHospital] = useState('')
  const [editing, setEditing] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const P = (id) => d.patients.find((p) => p.id === id)
  const H = (id) => d.hospitals.find((h) => h.id === id)

  const rows = useMemo(() => d.admissions.filter((a) =>
    (filter === 'all' || (filter === 'today' ? diffDays(a.admitDate) === 0 : a.status === filter)) && (!hospital || a.hospitalId === hospital) &&
    (!q || [P(a.patientId)?.name, H(a.hospitalId)?.name, a.ward, a.room].some((v) => v?.toLowerCase().includes(q.toLowerCase())))
  ).sort((a, b) => new Date(a.admitDate) - new Date(b.admitDate)), [d, filter, q, hospital]) // eslint-disable-line react-hooks/exhaustive-deps

  const setStatus = (a, s) => {
    actions.update('admissions', a.id, { status: s })
    if (s === 'Admitted') actions.update('patients', a.patientId, (p) => (['Approval', 'Travel', 'Arrival', 'Admission'].includes(p.stage) ? { stage: 'Admission', status: 'Admitted', lastActivity: new Date().toISOString() } : {}))
    if (s === 'Confirmed') actions.update('patients', a.patientId, (p) => (['Approval', 'Travel', 'Arrival'].includes(p.stage) ? { status: 'Admission Confirmed' } : {}))
    actions.logActivity(a.patientId, `Admission ${s.toLowerCase()}`, `${H(a.hospitalId)?.name} · ${a.ward}`)
    toast(`${P(a.patientId)?.name} — admission ${s.toLowerCase()}`)
  }
  const saveEdit = (v) => {
    if (v.expectedDischarge && new Date(v.expectedDischarge) < new Date(v.admitDate)) return 'Discharge must be after admission'
    actions.update('admissions', editing.id, { admitDate: v.admitDate, procedureDate: v.procedureDate || null, expectedDischarge: v.expectedDischarge || null, ward: v.ward, room: v.room })
    actions.logActivity(editing.patientId, 'Admission details updated', `${v.ward}, ${v.room} · ${v.admitDate}`)
    toast('Admission updated')
    return undefined
  }
  const create = (v) => {
    const p = P(v.patientId)
    if (d.admissions.some((a) => a.patientId === v.patientId && ['Requested', 'Confirmed', 'Admitted'].includes(a.status))) return `${p.name} already has an open admission`
    actions.add('admissions', { id: nextId('admissions', 'ADM-'), patientId: v.patientId, hospitalId: v.hospitalId, admitDate: v.admitDate, procedureDate: v.procedureDate || null, expectedDischarge: v.expectedDischarge || null, ward: v.ward || 'To be allotted', room: 'Pending', status: 'Requested' })
    actions.logActivity(v.patientId, 'Admission requested', `${H(v.hospitalId)?.name} · ${v.admitDate}`)
    toast('Admission requested', { description: `${p.name} · ${H(v.hospitalId)?.name}` })
    return undefined
  }

  const columns = [
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (a) => P(a.patientId)?.name, minWidth: 210, render: (a) => <PatientCell patient={P(a.patientId)} tab="admission" /> },
    { key: 'hospital', header: 'Hospital / ward', sortable: true, sortValue: (a) => H(a.hospitalId)?.name, render: (a) => <div className="max-w-[230px]"><p className="truncate font-medium text-ink-900">{H(a.hospitalId)?.name}</p><p className="truncate text-xs text-ink-500">{a.ward} · room {a.room}</p></div> },
    { key: 'admitDate', header: 'Admission', sortable: true, render: (a) => <div><p className={cn('text-[13px] font-semibold', diffDays(a.admitDate) === 0 ? 'text-gold-700' : 'text-ink-900')}>{relativeDay(a.admitDate)}</p><p className="text-xs text-ink-500">{formatDate(a.admitDate)}</p></div> },
    { key: 'procedureDate', header: 'Procedure', sortable: true, render: (a) => <span className="whitespace-nowrap text-[13px]">{a.procedureDate ? formatDate(a.procedureDate) : '—'}</span> },
    { key: 'expectedDischarge', header: 'Expected discharge', sortable: true, render: (a) => <span className="whitespace-nowrap text-[13px]">{a.expectedDischarge ? formatDate(a.expectedDischarge) : '—'}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (a) => <StatusMenu size="sm" status={a.status} options={STATUSES} onChange={(s) => setStatus(a, s)} /> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (a) => (
        <RowMenu items={[
          { label: 'Edit dates & room', icon: Pencil, onClick: () => setEditing(a) },
          { label: 'Open case', icon: FolderHeart, onClick: () => navigate(`/admin/cases/${a.patientId}?tab=admission`) },
        ]} />
      ),
    },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.admissions')} description="Admission requests sent to hospitals, confirmations and patients currently admitted." actions={<Button icon={Plus} onClick={() => setCreateOpen(true)}>Request admission</Button>} />
      <StatStrip active={filter} onPick={setFilter} items={[
        { key: 'today', label: 'Admitting today', value: d.admissions.filter((a) => diffDays(a.admitDate) === 0).length, dot: 'bg-gold-500' },
        { key: 'Requested', label: 'Awaiting confirmation', value: d.admissions.filter((a) => a.status === 'Requested').length, dot: 'bg-amber-500', tone: 'gold' },
        { key: 'Confirmed', label: 'Confirmed', value: d.admissions.filter((a) => a.status === 'Confirmed').length, dot: 'bg-sky-500' },
        { key: 'Admitted', label: 'In hospital now', value: d.admissions.filter((a) => a.status === 'Admitted').length, dot: 'bg-brand-500' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search patient, hospital, ward…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-full sm:w-60" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="All hospitals" options={d.hospitals.map((h) => ({ value: h.id, label: h.name }))} />
        {filter !== 'all' && <Button size="sm" variant="ghost" onClick={() => setFilter('all')}>Show all</Button>}
      </div>
      <DataTable rows={rows} columns={columns} pageSize={10} onRowClick={(a) => setEditing(a)} />

      <FormModal open={!!editing} onClose={() => setEditing(null)} title="Admission details" subtitle={editing ? `${P(editing.patientId)?.name} · ${H(editing.hospitalId)?.name}` : ''} icon={BedDouble} submitLabel="Save"
        initial={editing ? { admitDate: editing.admitDate, procedureDate: editing.procedureDate ?? '', expectedDischarge: editing.expectedDischarge ?? '', ward: editing.ward, room: editing.room } : {}}
        fields={[
          { name: 'admitDate', label: 'Admission date', type: 'date', required: true }, { name: 'procedureDate', label: 'Procedure date', type: 'date' },
          { name: 'expectedDischarge', label: 'Expected discharge', type: 'date' }, { name: 'ward', label: 'Ward', required: true }, { name: 'room', label: 'Room', required: true },
        ]}
        onSubmit={saveEdit} />
      <FormModal open={createOpen} onClose={() => setCreateOpen(false)} title="Request admission" icon={BedDouble} submitLabel="Send request" initial={{ admitDate: dayOffset(3) }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => ['Approval', 'Travel', 'Arrival'].includes(p.stage)) },
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, span: 2, placeholder: 'Select hospital', options: (v) => { const p = P(v.patientId); return d.hospitals.map((h) => ({ value: h.id, label: `${h.name}${p?.hospitalId === h.id ? ' ★ chosen hospital' : ''}` })) } },
          { name: 'admitDate', label: 'Admission date', type: 'date', required: true }, { name: 'procedureDate', label: 'Procedure date', type: 'date' },
          { name: 'expectedDischarge', label: 'Expected discharge', type: 'date' }, { name: 'ward', label: 'Ward preference', placeholder: 'e.g. Private room' },
        ]}
        onSubmit={create} />
    </div>
  )
}
