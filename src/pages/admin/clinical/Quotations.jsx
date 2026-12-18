import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, FileSpreadsheet, Download, Columns3, Send, Check, X, PenLine, FolderHeart } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { QUOTE_LINES, quoteTotal } from '@/data'
import { formatDate, diffDays, dayOffset } from '@/lib/dates'
import { Badge, Button, DataTable, Drawer, Modal, PageHeader, PillTabs, SearchInput, Select, StatusBadge, useToast } from '@/components/ui'
import { FormModal } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from './shared'

const TABS = [
  ['all', 'All'], ['Requested', 'Awaiting hospital'], ['Received', 'Received'], ['Draft', 'Draft'], ['Sent to Patient', 'With patient'], ['Approved', 'Approved'], ['closed', 'Rejected / expired'],
]

export default function Quotations() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [hospital, setHospital] = useState('')
  const [view, setView] = useState(null) // quotation id in drawer
  const [costsFor, setCostsFor] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [selected, setSelected] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)

  const P = (id) => d.patients.find((p) => p.id === id)
  const H = (id) => d.hospitals.find((h) => h.id === id)
  const D = (id) => d.doctors.find((x) => x.id === id)
  const isExpired = (x) => x.validUntil && diffDays(x.validUntil) < 0 && !['Approved', 'Rejected'].includes(x.status)
  const statusOf = (x) => (isExpired(x) ? 'Expired' : x.status)

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.quotations
      .filter((x) => (tab === 'all' || (tab === 'closed' ? ['Rejected', 'Expired'].includes(statusOf(x)) : statusOf(x) === tab)) && (!hospital || x.hospitalId === hospital) &&
        (!s || [x.id, x.treatment, P(x.patientId)?.name, H(x.hospitalId)?.name].some((v) => v?.toLowerCase().includes(s))))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }, [d, tab, q, hospital]) // eslint-disable-line react-hooks/exhaustive-deps

  const counts = Object.fromEntries(TABS.map(([k]) => [k, k === 'all' ? d.quotations.length : d.quotations.filter((x) => (k === 'closed' ? ['Rejected', 'Expired'].includes(statusOf(x)) : statusOf(x) === k)).length]))
  const open = d.quotations.filter((x) => ['Received', 'Draft', 'Sent to Patient'].includes(statusOf(x)))
  const decided = d.quotations.filter((x) => ['Approved', 'Rejected'].includes(x.status))

  const setStatus = (x, status) => {
    actions.update('quotations', x.id, { status, ...(status === 'Sent to Patient' && !x.validUntil ? { validUntil: dayOffset(30) } : {}) })
    if (status === 'Approved') actions.update('patients', x.patientId, (p) => ({ hospitalId: x.hospitalId, doctorId: x.doctorId, ...(['Hospital Matching', 'Consultation', 'Quotation'].includes(p.stage) ? { stage: 'Approval', status: 'Treatment Approved' } : {}), lastActivity: new Date().toISOString() }))
    if (status === 'Sent to Patient') actions.update('patients', x.patientId, (p) => (['Hospital Matching', 'Consultation'].includes(p.stage) ? { stage: 'Quotation', status: 'Quotation Sent to Patient' } : {}))
    actions.logActivity(x.patientId, `Quotation ${status.toLowerCase()}`, `${x.id} · ${money(quoteTotal(x.breakdown))}`)
    toast(`${x.id} — ${status}`)
  }
  const saveCosts = (v) => {
    const breakdown = Object.fromEntries(QUOTE_LINES.map(([k]) => [k, Number(v[k]) || 0]))
    if (quoteTotal(breakdown) <= 0) return 'Enter at least one cost line'
    actions.update('quotations', costsFor.id, { breakdown, duration: v.duration || costsFor.duration, status: costsFor.status === 'Requested' ? 'Received' : costsFor.status, validUntil: costsFor.validUntil ?? dayOffset(30) })
    actions.logActivity(costsFor.patientId, 'Quotation costs entered', `${costsFor.id} · ${money(quoteTotal(breakdown))}`)
    toast(`${costsFor.id} updated`, { description: money(quoteTotal(breakdown)) })
    return undefined
  }
  const create = (v) => {
    const breakdown = Object.fromEntries(QUOTE_LINES.map(([k]) => [k, Number(v[k]) || 0]))
    const id = nextId('quotations', 'QT-')
    const requested = quoteTotal(breakdown) === 0
    actions.add('quotations', { id, patientId: v.patientId, hospitalId: v.hospitalId, doctorId: v.doctorId, treatment: v.treatment || P(v.patientId)?.treatment, status: requested ? 'Requested' : 'Draft', createdAt: dayOffset(0), validUntil: requested ? null : dayOffset(30), duration: v.duration, currency: 'USD', breakdown })
    actions.logActivity(v.patientId, requested ? 'Quotation requested' : 'Quotation created', `${id} · ${H(v.hospitalId)?.name}`)
    toast(requested ? `Quotation ${id} requested from the hospital` : `Quotation ${id} saved as draft`)
    return undefined
  }

  const viewing = d.quotations.find((x) => x.id === view)
  const selectedRows = d.quotations.filter((x) => selected.includes(x.id))
  const samePatient = selectedRows.length > 1 && new Set(selectedRows.map((x) => x.patientId)).size === 1

  const columns = [
    { key: 'id', header: 'Quotation', sortable: true, render: (x) => <div><p className="tabular font-semibold text-ink-900">{x.id}</p><p className="text-xs text-ink-500">{formatDate(x.createdAt)}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (x) => P(x.patientId)?.name, minWidth: 200, render: (x) => <PatientCell patient={P(x.patientId)} tab="quotations" /> },
    { key: 'treatment', header: 'Hospital / treatment', sortable: true, sortValue: (x) => H(x.hospitalId)?.name, render: (x) => <div className="max-w-[240px]"><p className="truncate font-medium text-ink-900">{H(x.hospitalId)?.name}</p><p className="truncate text-xs text-ink-500">{x.treatment}</p></div> },
    { key: 'total', header: 'Total', sortable: true, align: 'end', sortValue: (x) => quoteTotal(x.breakdown), render: (x) => (quoteTotal(x.breakdown) ? <span className="tabular font-bold text-ink-900">{money(quoteTotal(x.breakdown))}</span> : <span className="text-xs text-ink-400">Awaiting costs</span>) },
    { key: 'valid', header: 'Valid until', sortable: true, sortValue: (x) => x.validUntil ?? '', render: (x) => (x.validUntil ? <span className={cn('whitespace-nowrap text-xs', isExpired(x) ? 'font-semibold text-rose-700' : 'text-ink-500')}>{formatDate(x.validUntil)}</span> : <span className="text-xs text-ink-400">—</span>) },
    { key: 'status', header: 'Status', sortable: true, sortValue: statusOf, render: (x) => <StatusBadge size="sm" status={statusOf(x)} /> },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.quotations')} description="Hospital quotations from request to the patient's decision." actions={<Button icon={Plus} onClick={() => setCreateOpen(true)}>New quotation</Button>} />
      <StatStrip items={[
        { label: 'Awaiting hospitals', value: counts.Requested, dot: 'bg-amber-500', tone: 'gold', hint: 'costs not received yet' },
        { label: 'Open pipeline', value: money(open.reduce((s, x) => s + quoteTotal(x.breakdown), 0), { compact: true }), dot: 'bg-sky-500', hint: `${open.length} quotations awaiting a decision` },
        { label: 'Approval rate', value: `${decided.length ? Math.round((decided.filter((x) => x.status === 'Approved').length / decided.length) * 100) : 0}%`, dot: 'bg-brand-500', hint: `${decided.length} decided` },
        { label: 'Average approved', value: money(Math.round(d.quotations.filter((x) => x.status === 'Approved').reduce((s, x, _, arr) => s + quoteTotal(x.breakdown) / arr.length, 0)), { compact: true }), dot: 'bg-gold-500', hint: 'per patient' },
      ]} />
      <PillTabs className="mb-4" value={tab} onChange={setTab} tabs={TABS.map(([value, label]) => ({ value, label, count: counts[value] }))} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search ID, patient, hospital, treatment…" className="w-full sm:w-80" />
        <Select size="sm" wrapperClassName="w-full sm:w-60" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="All hospitals" options={d.hospitals.map((h) => ({ value: h.id, label: h.name }))} />
        {selected.length > 0 && (
          <div className="ms-auto flex items-center gap-2">
            <span className="text-xs text-ink-500">{selected.length} selected</span>
            <Button size="sm" variant="secondary" icon={Columns3} disabled={!samePatient} title={samePatient ? '' : 'Pick 2–4 quotations for the same patient'} onClick={() => setCompareOpen(true)}>Compare</Button>
            <Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear</Button>
          </div>
        )}
      </div>
      <DataTable rows={rows} columns={columns} pageSize={10} selectable selected={selected} onSelectedChange={(s) => setSelected(s.slice(-4))} onRowClick={(x) => setView(x.id)} />
      <p className="mt-3 hidden text-xs text-ink-400 md:block">Tick 2–4 quotations for the same patient to compare their cost breakdown side by side.</p>

      {/* Detail drawer */}
      <Drawer open={!!viewing} onClose={() => setView(null)} width="lg" title={viewing ? `${viewing.id} · ${viewing.treatment}` : ''} subtitle={viewing ? `${P(viewing.patientId)?.name} · ${H(viewing.hospitalId)?.name}` : ''}
        footer={viewing && (
          <div className="flex w-full flex-wrap gap-2">
            <Button variant="ghost" icon={FolderHeart} onClick={() => navigate(`/admin/cases/${viewing.patientId}?tab=quotations`)}>Open case</Button>
            <span className="flex-1" />
            {['Requested', 'Received', 'Draft'].includes(viewing.status) && <Button variant="secondary" icon={PenLine} onClick={() => setCostsFor(viewing)}>{quoteTotal(viewing.breakdown) ? 'Edit costs' : 'Enter hospital costs'}</Button>}
            {['Received', 'Draft'].includes(viewing.status) && quoteTotal(viewing.breakdown) > 0 && <Button variant="gold" icon={Send} onClick={() => setStatus(viewing, 'Sent to Patient')}>Send to patient</Button>}
            {viewing.status === 'Sent to Patient' && <><Button variant="secondary" icon={X} onClick={() => setStatus(viewing, 'Rejected')}>Rejected</Button><Button icon={Check} onClick={() => setStatus(viewing, 'Approved')}>Approved</Button></>}
          </div>
        )}>
        {viewing && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={statusOf(viewing)} /><Badge>{viewing.duration}</Badge>{viewing.validUntil && <Badge>Valid until {formatDate(viewing.validUntil)}</Badge>}</div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-ink-500">Doctor</dt><dd className="font-medium text-ink-900">{D(viewing.doctorId)?.name ?? '—'}</dd></div>
              <div><dt className="text-xs text-ink-500">Patient budget</dt><dd className="font-medium text-ink-900">{P(viewing.patientId)?.budget?.max ? `${money(P(viewing.patientId).budget.min)} – ${money(P(viewing.patientId).budget.max)}` : '—'}</dd></div>
            </dl>
            {quoteTotal(viewing.breakdown) === 0 ? (
              <p className="rounded-xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">The hospital has not sent costs yet. Enter them when the quotation arrives by email.</p>
            ) : (
              <table className="w-full text-[13px]">
                <tbody>
                  {QUOTE_LINES.filter(([k]) => viewing.breakdown[k]).map(([k, label]) => (
                    <tr key={k} className="border-b border-line/70"><td className="py-2.5 text-ink-700">{label}</td><td className="tabular py-2.5 text-end font-medium text-ink-900">{money(viewing.breakdown[k])}</td></tr>
                  ))}
                  <tr><td className="pt-3 font-semibold text-ink-900">Total estimate</td><td className="tabular pt-3 text-end text-lg font-bold text-ink-900">{money(quoteTotal(viewing.breakdown))}</td></tr>
                </tbody>
              </table>
            )}
            <Button variant="secondary" size="sm" icon={Download} onClick={() => toast(`${viewing.id}.pdf downloaded`, { description: 'Demo — no real file' })}>Download PDF</Button>
          </div>
        )}
      </Drawer>

      {/* Compare */}
      <Modal open={compareOpen && samePatient} onClose={() => setCompareOpen(false)} size="xl" title="Compare quotations" subtitle={samePatient ? `${P(selectedRows[0].patientId)?.name} · all amounts in ${money.currency}` : ''} icon={Columns3}>
        {samePatient && (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] text-[13px]">
              <thead>
                <tr className="border-b border-line">
                  <th className="p-2.5 text-start text-xs font-semibold text-ink-500">Cost line</th>
                  {selectedRows.map((x) => <th key={x.id} className="p-2.5 text-end"><p className="font-semibold text-ink-900">{H(x.hospitalId)?.name}</p><p className="text-xs font-normal text-ink-500">{x.id} · <StatusBadge size="sm" status={statusOf(x)} /></p></th>)}
                </tr>
              </thead>
              <tbody>
                {QUOTE_LINES.map(([k, label]) => {
                  const vals = selectedRows.map((x) => x.breakdown[k] || 0)
                  const min = Math.min(...vals.filter(Boolean))
                  return (
                    <tr key={k} className="border-b border-line/70">
                      <td className="p-2.5 text-ink-700">{label}</td>
                      {selectedRows.map((x, i) => <td key={x.id} className={cn('tabular p-2.5 text-end', vals[i] && vals[i] === min && vals.filter(Boolean).length > 1 ? 'font-semibold text-brand-700' : 'text-ink-900')}>{vals[i] ? money(vals[i]) : '—'}</td>)}
                    </tr>
                  )
                })}
                <tr>
                  <td className="p-2.5 font-semibold text-ink-900">Total</td>
                  {selectedRows.map((x) => <td key={x.id} className="tabular p-2.5 text-end text-base font-bold text-ink-900">{money(quoteTotal(x.breakdown))}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Modal>

      <FormModal open={!!costsFor} onClose={() => setCostsFor(null)} title={costsFor ? `Hospital costs — ${costsFor.id}` : ''} subtitle={costsFor ? `${H(costsFor.hospitalId)?.name} · amounts in USD` : ''} icon={FileSpreadsheet} submitLabel="Save costs" size="lg"
        initial={costsFor ? { duration: costsFor.duration, ...Object.fromEntries(QUOTE_LINES.map(([k]) => [k, costsFor.breakdown[k] ? String(costsFor.breakdown[k]) : ''])) } : {}}
        fields={[{ name: 'duration', label: 'Estimated duration', span: 2 }, ...QUOTE_LINES.map(([k, label]) => ({ name: k, label, type: 'number', min: 0, placeholder: '0' }))]}
        onSubmit={saveCosts} />

      <FormModal open={createOpen} onClose={() => setCreateOpen(false)} title="New quotation" subtitle="Leave costs empty to request them from the hospital" icon={FileSpreadsheet} submitLabel="Save quotation" size="lg"
        initial={{ duration: '' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => p.stage !== 'Completed') },
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, placeholder: 'Select hospital', options: d.hospitals.map((h) => ({ value: h.id, label: h.name })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, placeholder: 'Select doctor', options: (v) => d.doctors.filter((x) => x.hospitalId === v.hospitalId).map((x) => ({ value: x.id, label: x.name })) },
          { name: 'treatment', label: 'Treatment', placeholder: 'Defaults to the patient’s treatment' },
          { name: 'duration', label: 'Estimated duration', required: true, placeholder: 'e.g. 12–14 days' },
          { label: 'Cost breakdown (optional)', type: 'heading' },
          ...QUOTE_LINES.map(([k, label]) => ({ name: k, label, type: 'number', min: 0, placeholder: '0' })),
        ]}
        onSubmit={create} />
    </div>
  )
}
