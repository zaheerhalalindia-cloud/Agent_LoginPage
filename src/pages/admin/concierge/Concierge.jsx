import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plane, PlaneLanding, PlaneTakeoff, Car, Hotel, Plus, UtensilsCrossed, Moon, Check, FolderHeart, CalendarDays, List, Phone } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { DRIVERS, HOTELS, STAFF, SERVICE_STATUSES } from '@/data/reference'
import { VISA_CHECKLIST } from '@/data'
import { formatDate, formatTime, formatDateTime, relativeDay, diffDays, dayOffset } from '@/lib/dates'
import { Avatar, Button, Calendar, Card, DataTable, EmptyState, PageHeader, PillTabs, Progress, SearchInput, Segmented, Select, StatusBadge, useToast } from '@/components/ui'
import { FormModal, StatusMenu, RowMenu } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from '../clinical/shared'

const driverOf = (id) => DRIVERS.find((d) => d.id === id)
const hotelOf = (id) => HOTELS.find((h) => h.id === id)

/* ============================== Travel & visa ============================== */
export function TravelVisa() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState('all')
  const [q, setQ] = useState('')
  const [pickupFor, setPickupFor] = useState(null)
  const P = (id) => d.patients.find((p) => p.id === id)

  const flightStatus = (x) => (x.departed ? 'Departed' : x.outbound && diffDays(x.outbound.depart) < 0 ? 'Departed' : x.arrived || (x.inbound && diffDays(x.inbound.arrive) < 0) ? 'Landed' : x.inbound ? 'Flight Booked' : 'Not booked')
  const rows = useMemo(() => d.travel.filter((x) => {
    const inSoon = x.inbound && diffDays(x.inbound.arrive) >= 0 && diffDays(x.inbound.arrive) <= 7 && !x.arrived
    const outSoon = x.outbound && diffDays(x.outbound.depart) >= 0 && diffDays(x.outbound.depart) <= 7 && !x.departed
    return (tab === 'all' || (tab === 'arriving' && inSoon) || (tab === 'departing' && outSoon) || (tab === 'visa' && x.visaStatus !== 'Visa Approved')) &&
      (!q || P(x.patientId)?.name.toLowerCase().includes(q.toLowerCase()))
  }), [d, tab, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const pickupOf = (x) => d.transports.find((tr) => tr.patientId === x.patientId && tr.type === 'Airport pickup')
  const assignPickup = (v) => {
    const x = pickupFor
    const existing = pickupOf(x)
    const drv = driverOf(v.driverId)
    if (existing) actions.update('transports', existing.id, { driverId: v.driverId, status: 'Confirmed', notes: v.notes || existing.notes })
    else actions.add('transports', { id: nextId('transports', 'TRN-'), patientId: x.patientId, type: 'Airport pickup', pickup: `${x.inbound?.to ?? 'Airport'} — ${x.inbound?.terminal ?? ''} Arrivals`, destination: v.destination, date: x.inbound?.arrive ?? `${dayOffset(1)}T10:00:00`, driverId: v.driverId, status: 'Confirmed', notes: v.notes })
    actions.update('travel', x.id, { pickup: { status: 'Confirmed', driverId: v.driverId } })
    actions.logActivity(x.patientId, 'Airport pickup assigned', `${drv.name} · ${drv.vehicle}`)
    toast('Pickup assigned', { description: `${drv.name} · ${drv.plate}` })
    return undefined
  }
  const mark = (x, kind) => {
    actions.update('travel', x.id, kind === 'arrived' ? { arrived: true, status: 'Arrival Confirmed' } : { departed: true })
    actions.update('patients', x.patientId, (p) => (kind === 'arrived' ? (['Approval', 'Travel'].includes(p.stage) ? { stage: 'Arrival', status: 'Arrival Confirmed' } : {}) : { stage: 'Return', status: 'Returned Home' }))
    actions.logActivity(x.patientId, kind === 'arrived' ? 'Patient arrived' : 'Patient departed', '')
    toast(kind === 'arrived' ? `${P(x.patientId)?.name} arrived` : `${P(x.patientId)?.name} departed`)
  }

  const columns = [
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (x) => P(x.patientId)?.name, minWidth: 200, render: (x) => <PatientCell patient={P(x.patientId)} tab="travel" /> },
    { key: 'visa', header: 'Passport / visa', render: (x) => { const done = VISA_CHECKLIST.filter(([k]) => x.checklist?.[k]).length; return (
      <div className="min-w-[150px]" onClick={(e) => e.stopPropagation()}>
        <StatusMenu size="sm" status={x.visaStatus} options={['Documents Pending', 'Visa Assistance', 'Applied', 'Visa Approved', 'Rejected']} onChange={(s) => { actions.update('travel', x.id, { visaStatus: s }); toast(`Visa: ${s}`) }} />
        <Progress className="mt-1.5" size="sm" value={(done / VISA_CHECKLIST.length) * 100} /><p className="mt-0.5 text-2xs text-ink-500">Passport {x.passportStatus.toLowerCase()} · {done}/{VISA_CHECKLIST.length} docs</p>
      </div>
    ) } },
    { key: 'flight', header: 'Flight', render: (x) => <div><StatusBadge size="sm" status={flightStatus(x) === 'Landed' ? 'Arrival Confirmed' : flightStatus(x) === 'Not booked' ? 'Pending' : flightStatus(x) === 'Departed' ? 'Completed' : 'Flight Booked'} /><p className="mt-1 text-2xs text-ink-500">{x.inbound ? `${x.inbound.airline} ${x.inbound.flightNo}` : '—'}</p></div> },
    { key: 'arrival', header: 'Arrival', sortable: true, sortValue: (x) => x.inbound?.arrive ?? '', render: (x) => (x.inbound ? <div className="whitespace-nowrap"><p className={cn('text-[13px] font-semibold', diffDays(x.inbound.arrive) === 0 ? 'text-gold-700' : 'text-ink-900')}>{relativeDay(x.inbound.arrive)}</p><p className="text-2xs text-ink-500">{formatTime(x.inbound.arrive)} · {x.inbound.to.split(' ')[0]} {x.inbound.terminal}</p></div> : <span className="text-ink-400">—</span>) },
    { key: 'departure', header: 'Departure', sortable: true, sortValue: (x) => x.outbound?.depart ?? '', render: (x) => (x.outbound ? <div className="whitespace-nowrap"><p className="text-[13px] font-semibold text-ink-900">{relativeDay(x.outbound.depart)}</p><p className="text-2xs text-ink-500">{formatTime(x.outbound.depart)} · {x.outbound.flightNo}</p></div> : <span className="text-ink-400">—</span>) },
    { key: 'pickup', header: 'Pickup · driver', render: (x) => { const tr = pickupOf(x); const drv = driverOf(tr?.driverId ?? x.pickup?.driverId); return drv ? <div className="whitespace-nowrap"><p className="text-[13px] font-semibold text-ink-900">{drv.name}</p><p className="text-2xs text-ink-500">{drv.vehicle.split(' (')[0]} · {drv.plate}</p></div> : <Button size="xs" variant="gold" onClick={(e) => { e.stopPropagation(); setPickupFor(x) }}>Assign</Button> } },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'end', render: (x) => (
        <RowMenu items={[
          x.inbound && !x.arrived && diffDays(x.inbound.arrive) <= 0 && { label: 'Mark arrived', icon: PlaneLanding, onClick: () => mark(x, 'arrived') },
          x.outbound && !x.departed && diffDays(x.outbound.depart) <= 1 && { label: 'Mark departed', icon: PlaneTakeoff, onClick: () => mark(x, 'departed') },
          { label: 'Assign / change pickup', icon: Car, onClick: () => setPickupFor(x) },
          { label: 'Open travel tab', icon: FolderHeart, onClick: () => navigate(`/admin/cases/${x.patientId}?tab=travel`) },
        ].filter(Boolean)} />
      ),
    },
  ]
  const count = (k) => d.travel.filter((x) => (k === 'arriving' ? x.inbound && diffDays(x.inbound.arrive) >= 0 && diffDays(x.inbound.arrive) <= 7 && !x.arrived : k === 'departing' ? x.outbound && diffDays(x.outbound.depart) >= 0 && diffDays(x.outbound.depart) <= 7 && !x.departed : x.visaStatus !== 'Visa Approved')).length
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.travel')} description="Visas, flights, arrivals and departures. Visa decisions are made by the embassy — we help with documents only." />
      <StatStrip active={tab} onPick={setTab} items={[
        { key: 'arriving', label: 'Arriving in 7 days', value: count('arriving'), dot: 'bg-gold-500', hint: `${d.travel.filter((x) => x.inbound && diffDays(x.inbound.arrive) === 0).length} today` },
        { key: 'departing', label: 'Departing in 7 days', value: count('departing'), dot: 'bg-violet-500' },
        { key: 'visa', label: 'Visa in progress', value: count('visa'), dot: 'bg-amber-500', tone: 'gold' },
        { label: 'Pickups without driver', value: d.transports.filter((x) => x.type === 'Airport pickup' && !x.driverId && diffDays(x.date) >= 0).length, dot: 'bg-rose-500', tone: 'rose' },
      ]} />
      <SearchInput value={q} onChange={setQ} placeholder="Search patient…" className="mb-4 w-full sm:w-72" />
      <DataTable rows={rows} columns={columns} pageSize={10} dense onRowClick={(x) => navigate(`/admin/cases/${x.patientId}?tab=travel`)} empty={<EmptyState icon={Plane} title="No travel in this group" />} />
      <FormModal open={!!pickupFor} onClose={() => setPickupFor(null)} title="Airport pickup" subtitle={pickupFor ? `${P(pickupFor.patientId)?.name} · ${pickupFor.inbound ? `${pickupFor.inbound.flightNo} lands ${formatDateTime(pickupFor.inbound.arrive)}` : 'flight not booked'}` : ''} icon={Car} submitLabel="Assign driver"
        initial={pickupFor ? { driverId: pickupOf(pickupFor)?.driverId ?? '', destination: hotelOf(d.accommodations.find((a) => a.patientId === pickupFor.patientId)?.hotelId)?.name ?? '' } : {}}
        fields={[
          { name: 'driverId', label: 'Driver', type: 'select', required: true, span: 2, placeholder: 'Select driver', options: DRIVERS.map((x) => ({ value: x.id, label: `${x.name} — ${x.vehicle} (${x.type})` })) },
          { name: 'destination', label: 'Drop at', required: true, span: 2 },
          { name: 'notes', label: 'Notes for the driver', type: 'textarea', placeholder: 'Wheelchair, name board, extra luggage…' },
        ]}
        onSubmit={assignPickup} />
    </div>
  )
}

/* ============================== Accommodation ============================== */
export function Accommodation() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const [view, setView] = useState('list')
  const [tab, setTab] = useState('current')
  const [open, setOpen] = useState(false)
  const P = (id) => d.patients.find((p) => p.id === id)
  const nights = (a) => Math.max(1, Math.round((new Date(a.checkOut) - new Date(a.checkIn)) / 86400000))
  const isCurrent = (a) => !['Cancelled', 'Completed'].includes(a.status) && diffDays(a.checkOut) >= 0
  const rows = d.accommodations.filter((a) => tab === 'all' || (tab === 'current' ? isCurrent(a) : a.status === tab)).sort((a, b) => new Date(a.checkIn) - new Date(b.checkIn))
  const add = (v) => {
    if (new Date(v.checkOut) <= new Date(v.checkIn)) return 'Check-out must be after check-in'
    actions.add('accommodations', { id: nextId('accommodations', 'ACC-'), patientId: v.patientId, hotelId: v.hotelId, roomType: v.roomType, checkIn: v.checkIn, checkOut: v.checkOut, guests: Number(v.guests), attendants: Math.max(0, Number(v.guests) - 1), pricePerNight: Number(v.price), status: 'Pending', notes: v.notes })
    actions.logActivity(v.patientId, 'Accommodation booked', `${hotelOf(v.hotelId)?.name} · ${v.checkIn} → ${v.checkOut}`)
    toast('Booking request sent to the hotel')
    return undefined
  }
  const columns = [
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (a) => P(a.patientId)?.name, minWidth: 190, render: (a) => <PatientCell patient={P(a.patientId)} tab="accommodation" /> },
    { key: 'hotel', header: 'Hotel / location', sortable: true, sortValue: (a) => hotelOf(a.hotelId)?.name, render: (a) => { const h = hotelOf(a.hotelId); return <div className="max-w-[210px]"><p className="truncate font-medium text-ink-900">{h?.name}</p><p className="truncate text-xs text-ink-500">{h?.area}, {h?.city}{h?.prayerRoom ? ' · prayer room' : ''}</p></div> } },
    { key: 'dates', header: 'Check-in → out', sortable: true, sortValue: (a) => a.checkIn, render: (a) => <div className="whitespace-nowrap text-[13px]"><p className="font-semibold text-ink-900">{formatDate(a.checkIn, 'en-GB', { year: undefined })} → {formatDate(a.checkOut, 'en-GB', { year: undefined })}</p><p className="text-2xs text-ink-500">{nights(a)} nights · {diffDays(a.checkIn) === 0 ? 'checks in today' : diffDays(a.checkOut) === 0 ? 'checks out today' : relativeDay(a.checkIn)}</p></div> },
    { key: 'room', header: 'Room / guests', render: (a) => <div className="text-[13px]"><p className="text-ink-900">{a.roomType}</p><p className="text-2xs text-ink-500">{a.guests} guests · {a.attendants} attendant{a.attendants === 1 ? '' : 's'}</p></div> },
    { key: 'price', header: 'Price', sortable: true, align: 'end', sortValue: (a) => a.pricePerNight * nights(a), render: (a) => <div className="text-end"><p className="tabular font-semibold text-ink-900">{money(a.pricePerNight * nights(a))}</p><p className="text-2xs text-ink-500">{money(a.pricePerNight)}/night</p></div> },
    { key: 'status', header: 'Status', render: (a) => <span onClick={(e) => e.stopPropagation()}><StatusMenu size="sm" status={a.status} options={SERVICE_STATUSES} onChange={(s) => { actions.update('accommodations', a.id, { status: s }); toast(`Booking ${s.toLowerCase()}`) }} /></span> },
  ]
  const occupancy = HOTELS.map((h) => ({ h, n: d.accommodations.filter((a) => a.hotelId === h.id && isCurrent(a) && diffDays(a.checkIn) <= 0).length })).filter((x) => x.n)
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.accommodation')} description="Halal-friendly stays for patients and their families." actions={<Button icon={Plus} onClick={() => setOpen(true)}>New booking</Button>} />
      <StatStrip items={[
        { label: 'Staying now', value: d.accommodations.filter((a) => isCurrent(a) && diffDays(a.checkIn) <= 0 && a.status !== 'Pending').length, dot: 'bg-brand-500', hint: occupancy.map((x) => `${x.h.name.split(' ')[0]} ${x.n}`).join(' · ') || '—' },
        { label: 'Check-ins today', value: d.accommodations.filter((a) => diffDays(a.checkIn) === 0).length, dot: 'bg-gold-500' },
        { label: 'Check-outs today / tomorrow', value: d.accommodations.filter((a) => [0, 1].includes(diffDays(a.checkOut)) && a.status !== 'Completed').length, dot: 'bg-violet-500' },
        { label: 'Awaiting hotel confirmation', value: d.accommodations.filter((a) => a.status === 'Pending').length, dot: 'bg-amber-500', tone: 'gold' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={tab} onChange={setTab} tabs={[{ value: 'current', label: 'Current & upcoming' }, { value: 'Pending', label: 'Pending' }, { value: 'Completed', label: 'Completed' }, { value: 'all', label: 'All' }]} />
        <Segmented className="ms-auto" value={view} onChange={setView} options={[{ value: 'list', label: 'List', icon: List }, { value: 'calendar', label: 'Calendar', icon: CalendarDays }]} />
      </div>
      {view === 'calendar' ? (
        <Calendar events={d.accommodations.flatMap((a) => [
          { id: `${a.id}-in`, date: `${a.checkIn}T12:00:00`, title: `In: ${P(a.patientId)?.name.split(' ')[0]} · ${hotelOf(a.hotelId)?.name.split(' ')[0]}`, tone: 'brand' },
          { id: `${a.id}-out`, date: `${a.checkOut}T11:00:00`, title: `Out: ${P(a.patientId)?.name.split(' ')[0]}`, tone: 'violet' },
        ])} />
      ) : <DataTable rows={rows} columns={columns} pageSize={10} dense empty={<EmptyState icon={Hotel} title="No bookings here" />} />}
      <FormModal open={open} onClose={() => setOpen(false)} title="New accommodation booking" icon={Hotel} submitLabel="Request booking" size="lg"
        initial={{ checkIn: dayOffset(2), checkOut: dayOffset(10), guests: '2', roomType: 'Studio', price: '60' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => !['Enquiry', 'Completed'].includes(p.stage)) },
          { name: 'hotelId', label: 'Hotel / apartment', type: 'select', required: true, span: 2, placeholder: 'Select stay', options: HOTELS.map((h) => ({ value: h.id, label: `${h.name} — ${h.area}, ${h.city}${h.prayerRoom ? ' · prayer room' : ''}` })) },
          { name: 'checkIn', label: 'Check-in', type: 'date', required: true }, { name: 'checkOut', label: 'Check-out', type: 'date', required: true },
          { name: 'roomType', label: 'Room type', type: 'select', options: ['Studio', 'Studio (ground floor, accessible)', '1-bedroom apartment', '2-bedroom apartment', '3-bedroom apartment', 'Deluxe room', 'Executive suite'] },
          { name: 'guests', label: 'Guests (incl. patient)', type: 'number', min: 1, required: true },
          { name: 'price', label: 'Price per night (USD)', type: 'number', min: 0, required: true },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Halal meals, accessibility, Qibla direction…' },
        ]}
        onSubmit={add} />
    </div>
  )
}

/* ============================== Transportation ============================== */
export function Transportation() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [when, setWhen] = useState('today')
  const [open, setOpen] = useState(false)
  const P = (id) => d.patients.find((p) => p.id === id)
  const inRange = (x) => (when === 'today' ? diffDays(x.date) === 0 : when === 'tomorrow' ? diffDays(x.date) === 1 : when === 'week' ? diffDays(x.date) >= 0 && diffDays(x.date) <= 7 : true)
  const rows = d.transports.filter(inRange).sort((a, b) => new Date(a.date) - new Date(b.date))
  const add = (v) => {
    actions.add('transports', { id: nextId('transports', 'TRN-'), patientId: v.patientId, type: v.type, pickup: v.pickup, destination: v.destination, date: `${v.date}T${v.time}:00`, driverId: v.driverId || null, status: v.driverId ? 'Confirmed' : 'Pending', notes: v.notes })
    actions.logActivity(v.patientId, 'Trip scheduled', `${v.type} · ${v.date} ${v.time}`)
    toast('Trip scheduled')
    return undefined
  }
  const columns = [
    { key: 'date', header: 'When', sortable: true, render: (x) => <div className="whitespace-nowrap"><p className="tabular text-sm font-bold text-ink-900">{formatTime(x.date)}</p><p className="text-2xs text-ink-500">{relativeDay(x.date)}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (x) => P(x.patientId)?.name, minWidth: 180, render: (x) => <PatientCell patient={P(x.patientId)} tab="transportation" /> },
    { key: 'route', header: 'Trip', render: (x) => <div className="max-w-[260px]"><p className="text-[13px] font-semibold text-ink-900">{x.type}</p><p className="truncate text-xs text-ink-500" title={`${x.pickup} → ${x.destination}`}>{x.pickup} → {x.destination}</p></div> },
    { key: 'driver', header: 'Driver · vehicle', render: (x) => (
      <div onClick={(e) => e.stopPropagation()}>
        {x.driverId ? <div className="whitespace-nowrap"><p className="text-[13px] font-semibold text-ink-900">{driverOf(x.driverId)?.name}</p><p className="text-2xs text-ink-500">{driverOf(x.driverId)?.plate}</p></div>
          : <Select size="sm" wrapperClassName="w-40" value="" placeholder="Assign driver" options={DRIVERS.map((dd) => ({ value: dd.id, label: dd.name }))} onChange={(e) => { actions.update('transports', x.id, { driverId: e.target.value, status: 'Confirmed' }); toast(`${driverOf(e.target.value)?.name} assigned`) }} />}
      </div>
    ) },
    { key: 'status', header: 'Status', render: (x) => <span onClick={(e) => e.stopPropagation()}><StatusMenu size="sm" status={x.status} options={SERVICE_STATUSES} onChange={(s) => { actions.update('transports', x.id, { status: s }); toast(`Trip ${s.toLowerCase()}`) }} /></span> },
  ]
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.transportation')} description="Airport transfers, hospital trips and local assistance." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Schedule trip</Button>} />
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {DRIVERS.map((dr) => {
          const today = d.transports.filter((x) => x.driverId === dr.id && diffDays(x.date) === 0)
          const next = d.transports.filter((x) => x.driverId === dr.id && new Date(x.date) >= new Date() && x.status !== 'Completed').sort((a, b) => new Date(a.date) - new Date(b.date))[0]
          return (
            <Card key={dr.id} className="!p-4">
              <div className="flex items-center gap-2.5"><Avatar name={dr.name} size="sm" /><div className="min-w-0"><p className="truncate text-[13px] font-semibold text-ink-900">{dr.name}</p><p className="truncate text-2xs text-ink-500">{dr.type}</p></div></div>
              <p className="mt-2 text-xs text-ink-700"><b className="tabular font-semibold">{today.length}</b> {today.length === 1 ? 'trip' : 'trips'} today</p>
              <p className="truncate text-2xs text-ink-500">{next ? `Next ${relativeDay(next.date).toLowerCase()} ${formatTime(next.date)} · ${next.type}` : 'Free'}</p>
              <a href={`tel:${dr.phone}`} className="mt-2 inline-flex items-center gap-1 text-2xs font-semibold text-brand-700"><Phone size={11} />{dr.phone}</a>
            </Card>
          )
        })}
      </div>
      <PillTabs className="mb-4" value={when} onChange={setWhen} tabs={[{ value: 'today', label: 'Today', count: d.transports.filter((x) => diffDays(x.date) === 0).length }, { value: 'tomorrow', label: 'Tomorrow', count: d.transports.filter((x) => diffDays(x.date) === 1).length }, { value: 'week', label: 'Next 7 days' }, { value: 'all', label: 'All' }]} />
      <DataTable rows={rows} columns={columns} pageSize={10} dense empty={<EmptyState icon={Car} title="No trips in this period" />} />
      <FormModal open={open} onClose={() => setOpen(false)} title="Schedule trip" icon={Car} submitLabel="Schedule trip" size="lg"
        initial={{ type: 'Hospital transfer', date: dayOffset(1), time: '09:00' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => !['Enquiry', 'Completed'].includes(p.stage)) },
          { name: 'type', label: 'Trip type', type: 'select', options: ['Airport pickup', 'Airport drop', 'Hospital transfer', 'Local assistance'] },
          { name: 'driverId', label: 'Driver', type: 'select', placeholder: 'Assign later', options: DRIVERS.map((x) => ({ value: x.id, label: `${x.name} — ${x.type}` })) },
          { name: 'pickup', label: 'Pickup', required: true }, { name: 'destination', label: 'Destination', required: true },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        onSubmit={add} />
    </div>
  )
}

/* ============================== Halal hospitality ============================== */
const CAT_ICON = { Food: UtensilsCrossed, Prayer: Moon, Accommodation: Hotel, Transport: Car, Assistance: Check }

export function Hospitality() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const [cat, setCat] = useState('all')
  const [status, setStatus] = useState('open')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  const P = (id) => d.patients.find((p) => p.id === id)
  const rows = d.hospitality.filter((s) => (cat === 'all' || s.category === cat) && (status === 'all' || (status === 'open' ? ['Pending', 'In Progress'].includes(s.status) : s.status === status)) && (!q || [s.service, P(s.patientId)?.name, s.provider].some((v) => v?.toLowerCase().includes(q.toLowerCase()))))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
  const add = (v) => {
    actions.add('hospitality', { id: `HS-${Date.now()}`, patientId: v.patientId, service: v.service, category: v.category, staffId: v.staffId, provider: v.provider, status: 'Pending', date: `${v.date}T${v.time || '12:00'}:00`, cost: Number(v.cost) || 0, confirmation: '', notes: v.notes })
    actions.logActivity(v.patientId, 'Hospitality service added', v.service)
    toast('Service added')
    return undefined
  }
  const columns = [
    { key: 'service', header: 'Service', sortable: true, minWidth: 220, render: (s) => { const Icon = CAT_ICON[s.category] ?? Check; return <div className="flex items-center gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-brand-700"><Icon size={16} /></span><div className="min-w-0"><p className="truncate font-semibold text-ink-900">{s.service}</p><p className="truncate text-xs text-ink-500">{s.category}{s.notes ? ` · ${s.notes}` : ''}</p></div></div> } },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (s) => P(s.patientId)?.name, render: (s) => <PatientCell patient={P(s.patientId)} tab="hospitality" /> },
    { key: 'provider', header: 'Provider · staff', render: (s) => <div className="text-[13px]"><p className="text-ink-900">{s.provider}</p><p className="text-2xs text-ink-500">{STAFF.find((x) => x.id === s.staffId)?.name}{s.confirmation ? ` · ref ${s.confirmation}` : ''}</p></div> },
    { key: 'date', header: 'When', sortable: true, render: (s) => <div className="whitespace-nowrap text-[13px]"><p className="font-semibold text-ink-900">{relativeDay(s.date)}</p><p className="text-2xs text-ink-500">{formatTime(s.date)}</p></div> },
    { key: 'cost', header: 'Cost', sortable: true, align: 'end', render: (s) => <span className="tabular text-[13px] text-ink-900">{s.cost ? money(s.cost) : 'Included'}</span> },
    { key: 'status', header: 'Status', render: (s) => <span onClick={(e) => e.stopPropagation()}><StatusMenu size="sm" status={s.status} options={SERVICE_STATUSES} onChange={(st) => { actions.update('hospitality', s.id, { status: st }); toast(`${s.service} — ${st}`) }} /></span> },
  ]
  const cats = ['Food', 'Prayer', 'Accommodation', 'Transport', 'Assistance']
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.hospitality')} description="Halal meals, prayer facilities, interpreters and attendant care — every service with an owner and a status." actions={<Button icon={Plus} onClick={() => setOpen(true)}>Add service</Button>} />
      <StatStrip active={status} onPick={(k) => setStatus(k === 'all' ? 'open' : k)} items={[
        { key: 'Pending', label: 'Pending', value: d.hospitality.filter((s) => s.status === 'Pending').length, dot: 'bg-amber-500', tone: 'gold' },
        { key: 'In Progress', label: 'In progress', value: d.hospitality.filter((s) => s.status === 'In Progress').length, dot: 'bg-sky-500' },
        { key: 'Confirmed', label: 'Confirmed', value: d.hospitality.filter((s) => s.status === 'Confirmed').length, dot: 'bg-brand-500' },
        { key: 'Completed', label: 'Completed', value: d.hospitality.filter((s) => s.status === 'Completed').length, dot: 'bg-ink-300' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={cat} onChange={setCat} tabs={[{ value: 'all', label: 'All services' }, ...cats.map((c) => ({ value: c, label: c, count: d.hospitality.filter((s) => s.category === c).length }))]} />
        <SearchInput value={q} onChange={setQ} placeholder="Search service, patient…" className="w-full sm:ms-auto sm:w-64" />
      </div>
      {status !== 'open' && <Button size="sm" variant="ghost" className="mb-2" onClick={() => setStatus('open')}>Show open services</Button>}
      <DataTable rows={rows} columns={columns} pageSize={10} dense empty={<EmptyState icon={UtensilsCrossed} title="No services here" />} />
      <FormModal open={open} onClose={() => setOpen(false)} title="Add hospitality service" icon={UtensilsCrossed} submitLabel="Add service" size="lg"
        initial={{ category: 'Food', staffId: 'ST-06', date: dayOffset(1), time: '12:00' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients, (p) => !['Enquiry', 'Completed'].includes(p.stage)) },
          { name: 'service', label: 'Service', required: true, span: 2, placeholder: 'e.g. Halal meal plan (3 meals/day)' },
          { name: 'category', label: 'Category', type: 'select', options: cats }, { name: 'staffId', label: 'Assigned staff', type: 'select', options: STAFF.map((s) => ({ value: s.id, label: s.name })) },
          { name: 'provider', label: 'Provider', required: true }, { name: 'cost', label: 'Cost (USD)', type: 'number', min: 0 },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'time', label: 'Time', type: 'time' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        onSubmit={add} />
    </div>
  )
}

