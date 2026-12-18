import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Video, Building2, List, CalendarDays, Copy, FolderHeart } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { diffDays, formatDate, formatTime, dayOffset } from '@/lib/dates'
import { Button, Calendar, Card, EmptyState, Modal, PageHeader, SearchInput, Segmented, Select, useToast } from '@/components/ui'
import { FormModal, StatusMenu, RowMenu } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from './shared'

const STATUSES = ['Requested', 'Scheduled', 'Completed', 'Cancelled']
const groupOf = (iso) => { const n = diffDays(iso); return n < 0 ? 'Past' : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n <= 7 ? 'This week' : 'Later' }
const GROUP_ORDER = ['Today', 'Tomorrow', 'This week', 'Later', 'Past']

export default function Consultations() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const navigate = useNavigate()
  const [view, setView] = useState('list')
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [hospital, setHospital] = useState('')
  const [mode, setMode] = useState('')
  const [open, setOpen] = useState(false)
  const [eventView, setEventView] = useState(null)

  const P = (id) => d.patients.find((p) => p.id === id)
  const H = (id) => d.hospitals.find((h) => h.id === id)
  const D = (id) => d.doctors.find((x) => x.id === id)

  const rows = useMemo(() => {
    const s = q.trim().toLowerCase()
    return d.appointments.filter((a) =>
      (filter === 'all' || (filter === 'today' ? diffDays(a.date) === 0 : a.status === filter)) &&
      (!hospital || a.hospitalId === hospital) && (!mode || a.mode === mode) &&
      (!s || [P(a.patientId)?.name, D(a.doctorId)?.name, a.kind, H(a.hospitalId)?.name].some((v) => v?.toLowerCase().includes(s))))
  }, [d, filter, q, hospital, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = GROUP_ORDER.map((g) => [g, rows.filter((a) => groupOf(a.date) === g).sort((a, b) => (g === 'Past' ? new Date(b.date) - new Date(a.date) : new Date(a.date) - new Date(b.date)))]).filter(([, l]) => l.length)

  const setStatus = (a, s) => {
    actions.update('appointments', a.id, { status: s })
    actions.logActivity(a.patientId, `Appointment ${s.toLowerCase()}`, `${a.kind} · ${H(a.hospitalId)?.name}`)
    toast(`${a.kind} — ${s}`)
  }
  const add = (v) => {
    const when = `${v.date}T${v.time}:00`
    const clash = d.appointments.find((a) => a.doctorId === v.doctorId && a.date === when && a.status !== 'Cancelled')
    if (clash) return `${D(v.doctorId)?.name} already has a consultation at that time`
    actions.add('appointments', { id: nextId('appointments', 'APT-'), patientId: v.patientId, hospitalId: v.hospitalId, doctorId: v.doctorId, kind: v.kind, mode: v.mode, date: when, status: v.status, notes: v.notes })
    actions.logActivity(v.patientId, 'Consultation scheduled', `${v.kind} · ${D(v.doctorId)?.name} · ${v.date} ${v.time}`)
    toast('Consultation saved', { description: `${P(v.patientId)?.name} · ${formatDate(v.date)} ${v.time}` })
    return undefined
  }

  const today = d.appointments.filter((a) => diffDays(a.date) === 0 && a.status !== 'Cancelled').length
  const stats = [
    { key: 'today', label: 'Today', value: today, dot: 'bg-gold-500', hint: 'consultations and visits' },
    { key: 'Requested', label: 'Awaiting a slot', value: d.appointments.filter((a) => a.status === 'Requested').length, dot: 'bg-amber-500', tone: 'gold', hint: 'requested by patients' },
    { key: 'Scheduled', label: 'Scheduled', value: d.appointments.filter((a) => a.status === 'Scheduled').length, dot: 'bg-sky-500', hint: 'upcoming' },
    { key: 'Completed', label: 'Completed', value: d.appointments.filter((a) => a.status === 'Completed').length, dot: 'bg-brand-500', hint: 'all time' },
  ]

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.consultations')} description="Video consultations, medical opinions and hospital visits for every patient." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Schedule consultation</Button>} />
      <StatStrip items={stats} active={filter} onPick={setFilter} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search patient, doctor, hospital…" className="w-full sm:w-72" />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-56" value={hospital} onChange={(e) => setHospital(e.target.value)} placeholder="All hospitals" options={d.hospitals.map((h) => ({ value: h.id, label: h.name }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-36" value={mode} onChange={(e) => setMode(e.target.value)} placeholder="Any mode" options={['Video', 'In-person']} />
        {filter !== 'all' && <Button size="sm" variant="ghost" onClick={() => setFilter('all')}>Show all</Button>}
        <Segmented className="ms-auto" value={view} onChange={setView} options={[{ value: 'list', label: 'List', icon: List }, { value: 'calendar', label: 'Calendar', icon: CalendarDays }]} />
      </div>

      {view === 'calendar' ? (
        <Calendar
          events={rows.map((a) => ({ id: a.id, date: a.date, title: `${formatTime(a.date)} ${P(a.patientId)?.name.split(' ')[0]} · ${a.kind}`, tone: a.status === 'Requested' ? 'gold' : a.status === 'Completed' ? 'neutral' : a.mode === 'Video' ? 'sky' : 'brand' }))}
          onEventClick={(e) => setEventView(d.appointments.find((a) => a.id === e.id))}
        />
      ) : groups.length === 0 ? (
        <Card><EmptyState icon={Video} title="No consultations match" description="Change the filters or schedule a new consultation." /></Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([g, list]) => (
            <section key={g}>
              <h2 className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-ink-500">{g}<span className="tabular rounded-full bg-white px-2 text-2xs ring-1 ring-line">{list.length}</span></h2>
              <Card padded={false} className="overflow-hidden">
                <ul className="divide-y divide-line">
                  {list.map((a) => {
                    const doc = D(a.doctorId)
                    return (
                      <li key={a.id} className={cn('flex flex-wrap items-center gap-4 px-5 py-3.5', g === 'Past' && 'opacity-75')}>
                        <div className="w-20 shrink-0">
                          <p className="tabular text-sm font-bold text-ink-900">{formatTime(a.date)}</p>
                          <p className="text-2xs text-ink-500">{formatDate(a.date, 'en-GB', { year: undefined, weekday: 'short' })}</p>
                        </div>
                        <div className="w-56 min-w-0"><PatientCell patient={P(a.patientId)} tab="consultations" /></div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[13.5px] font-semibold text-ink-900">{a.kind} <span className="font-normal text-ink-500">· {a.mode}</span></p>
                          <p className="truncate text-xs text-ink-500">{doc?.name} · {H(a.hospitalId)?.name}</p>
                        </div>
                        <StatusMenu status={a.status} options={STATUSES} onChange={(s) => setStatus(a, s)} />
                        <RowMenu items={[
                          { label: 'Open case', icon: FolderHeart, onClick: () => navigate(`/admin/cases/${a.patientId}?tab=consultations`) },
                          a.mode === 'Video' && { label: 'Copy video link', icon: Copy, onClick: () => toast('Video link copied', { description: `meet.halalmedtour.demo/${a.id.toLowerCase()}` }) },
                          { label: 'Hospital profile', icon: Building2, onClick: () => navigate(`/admin/hospitals/${a.hospitalId}`) },
                        ].filter(Boolean)} />
                      </li>
                    )
                  })}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}

      <Modal open={!!eventView} onClose={() => setEventView(null)} title={eventView?.kind} subtitle={eventView && `${P(eventView.patientId)?.name} · ${formatDate(eventView.date)} ${formatTime(eventView.date)}`} icon={Video} size="sm"
        footer={<><Button variant="secondary" onClick={() => setEventView(null)}>Close</Button><Button onClick={() => navigate(`/admin/cases/${eventView.patientId}?tab=consultations`)}>Open case</Button></>}>
        {eventView && (
          <dl className="space-y-2 text-[13px]">
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Doctor</dt><dd className="font-medium text-ink-900">{D(eventView.doctorId)?.name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Hospital</dt><dd className="text-end font-medium text-ink-900">{H(eventView.hospitalId)?.name}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Mode</dt><dd className="font-medium text-ink-900">{eventView.mode}</dd></div>
            <div className="flex items-center justify-between gap-3"><dt className="text-ink-500">Status</dt><dd><StatusMenu status={eventView.status} options={STATUSES} onChange={(s) => { setStatus(eventView, s); setEventView({ ...eventView, status: s }) }} /></dd></div>
            {eventView.notes && <p className="rounded-lg bg-canvas p-3 text-ink-700">{eventView.notes}</p>}
          </dl>
        )}
      </Modal>

      <FormModal open={open} onClose={() => setOpen(false)} title="Schedule consultation" icon={Video} submitLabel="Save consultation" size="lg"
        initial={{ kind: 'Consultation', mode: 'Video', date: dayOffset(2), time: '11:00', status: 'Scheduled' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => p.stage !== 'Completed') },
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, placeholder: 'Select hospital', options: (v) => { const p = P(v.patientId); return d.hospitals.filter((h) => h.status === 'Active').sort((a, b) => (p ? b.specialties.includes(p.category) - a.specialties.includes(p.category) : 0)).map((h) => ({ value: h.id, label: `${h.name}${p && h.specialties.includes(p.category) ? ' ★' : ''}` })) } },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, placeholder: 'Select doctor', options: (v) => d.doctors.filter((x) => x.hospitalId === v.hospitalId).map((x) => ({ value: x.id, label: `${x.name} (${x.available.join(', ')})` })) },
          { name: 'kind', label: 'Type', type: 'select', options: ['Consultation', 'Medical opinion', 'Pre-op consultation', 'Remote follow-up', 'Hospital visit'] },
          { name: 'mode', label: 'Mode', type: 'select', options: ['Video', 'In-person'] },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'status', label: 'Status', type: 'select', options: ['Requested', 'Scheduled'] },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Interpreter, reports to review…' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}
