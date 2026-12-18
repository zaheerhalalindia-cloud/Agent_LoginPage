import { useState } from 'react'
import { Plane, PlaneLanding, PlaneTakeoff, Plus, Hotel, Car, UtensilsCrossed, Check, FileCheck2, MapPin, Moon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useLookups } from '@/store/lookups'
import { useMoney } from '@/i18n'
import { DRIVERS, HOTELS, STAFF, SERVICE_STATUSES } from '@/data/reference'
import { VISA_CHECKLIST } from '@/data'
import { formatDate, formatDateTime, formatTime, relativeDay, dayOffset, diffDays } from '@/lib/dates'
import { Badge, Button, Card, Progress, Select, useToast } from '@/components/ui'
import { TabSection, EmptyTab, KV, StatusMenu, FormModal } from '../kit'

const log = (p, a, d) => actions.logActivity(p.id, a, d)

/** Creates the travel record for a patient if it doesn't exist yet; returns its id. */
const ensureTravel = (c) => {
  if (c.travel) return c.travel.id
  const id = nextId('travel', 'TRV-')
  actions.add('travel', {
    id, patientId: c.patient.id, passportStatus: c.patient.passport?.status ?? 'Not provided', visaType: 'e-Medical Visa', visaStatus: 'Documents Pending',
    status: 'Travel Planning', attendants: c.patient.companions ?? 1, inbound: null, outbound: null, pickup: { status: 'Pending', driverId: null },
    checklist: Object.fromEntries(VISA_CHECKLIST.map(([k]) => [k, false])),
  })
  return id
}

function FlightCard({ leg, dir }) {
  const Icon = dir === 'in' ? PlaneLanding : PlaneTakeoff
  const dur = Math.round((new Date(leg.arrive) - new Date(leg.depart)) / 60000)
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-ink-900"><Icon size={16} className="text-brand-700" />{dir === 'in' ? 'Arrival flight' : 'Return flight'}</span>
        {/* Arrivals are labelled by landing day, returns by take-off day */}
        <Badge tone={diffDays(dir === 'in' ? leg.arrive : leg.depart) < 0 ? 'neutral' : 'success'}>
          {dir === 'in' ? 'Lands ' : 'Departs '}{relativeDay(dir === 'in' ? leg.arrive : leg.depart).toLowerCase()}
        </Badge>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div>
          <p className="tabular text-2xl font-bold text-ink-900">{formatTime(leg.depart)}</p>
          <p className="text-xs text-ink-500">{formatDate(leg.depart)}</p>
          <p className="mt-1 text-[13px] font-medium text-ink-700">{leg.from}</p>
        </div>
        <div className="flex flex-col items-center text-ink-400">
          <Plane size={16} className="rtl:-scale-x-100" />
          <span className="mt-1 h-px w-16 bg-ink-200" />
          <span className="mt-1 text-2xs">{dur > 0 ? `${Math.floor(dur / 60)}h ${dur % 60}m` : ''}</span>
        </div>
        <div className="text-end">
          <p className="tabular text-2xl font-bold text-ink-900">{formatTime(leg.arrive)}</p>
          <p className="text-xs text-ink-500">{formatDate(leg.arrive)}</p>
          <p className="mt-1 text-[13px] font-medium text-ink-700">{leg.to}</p>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-dashed border-line pt-3 text-xs text-ink-500">
        <span><b className="font-semibold text-ink-700">{leg.airline}</b> {leg.flightNo}</span>
        <span>Terminal {leg.terminal}</span>
      </div>
    </div>
  )
}

/* ============================== Travel ============================== */
export function TravelTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [leg, setLeg] = useState(null)
  const t = c.travel
  const save = (v) => {
    const id = ensureTravel(c)
    const data = { airline: v.airline, flightNo: v.flightNo, from: v.from, to: v.to, depart: `${v.departDate}T${v.departTime}:00`, arrive: `${v.arriveDate}T${v.arriveTime}:00`, terminal: v.terminal }
    if (new Date(data.arrive) <= new Date(data.depart)) return 'Arrival must be after departure'
    actions.update('travel', id, (x) => ({ [leg === 'in' ? 'inbound' : 'outbound']: data, ...(leg === 'in' ? { status: 'Flight Booked' } : {}) }))
    if (leg === 'in' && ['Approval', 'Travel'].includes(p.stage)) actions.update('patients', p.id, { stage: 'Travel', status: 'Flight Booked' })
    log(p, leg === 'in' ? 'Arrival flight added' : 'Return flight added', `${v.airline} ${v.flightNo} · ${v.departDate}`)
    toast('Flight details saved', { description: `${v.airline} ${v.flightNo}` })
    return undefined
  }
  const current = leg === 'in' ? t?.inbound : t?.outbound
  const split = (iso) => (iso ? [iso.slice(0, 10), iso.slice(11, 16)] : ['', ''])

  return (
    <div className="space-y-5">
      {t && (
        <TabSection title="Travel overview" action={<StatusMenu status={t.status} options={['Travel Planning', 'Documents Pending', 'Visa Assistance', 'Visa Approved', 'Flight Booked', 'Arrival Confirmed', 'Return Journey Pending']} onChange={(s) => { actions.update('travel', t.id, { status: s }); log(p, 'Travel status', s); toast(`Travel status: ${s}`) }} />}>
          <KV cols={4} rows={[['Passport', t.passportStatus], ['Visa', t.visaStatus], ['Travelling with', `${t.attendants} attendant${t.attendants === 1 ? '' : 's'}`], ['Airport pickup', t.pickup?.driverId ? `${t.pickup.status} · ${L.driver(t.pickup.driverId)?.name}` : t.pickup?.status ?? 'Pending']]} />
        </TabSection>
      )}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {[['in', t?.inbound], ['out', t?.outbound]].map(([dir, data]) => (
          data ? (
            <div key={dir} className="space-y-2">
              <FlightCard leg={data} dir={dir} />
              <Button size="xs" variant="ghost" onClick={() => setLeg(dir)}>Edit flight</Button>
            </div>
          ) : (
            <Card key={dir} className="flex flex-col items-center justify-center py-10 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-mint text-brand-700">{dir === 'in' ? <PlaneLanding size={18} /> : <PlaneTakeoff size={18} />}</span>
              <p className="mt-3 text-sm font-semibold text-ink-900">{dir === 'in' ? 'Arrival flight not added' : 'Return flight not added'}</p>
              <p className="mt-1 text-xs text-ink-500">{dir === 'in' ? 'Add it once the patient books a ticket.' : 'Usually booked after the fitness-to-travel review.'}</p>
              <Button size="sm" className="mt-4" icon={Plus} onClick={() => setLeg(dir)}>Add flight details</Button>
            </Card>
          )
        ))}
      </div>
      <FormModal open={!!leg} onClose={() => setLeg(null)} title={leg === 'in' ? 'Arrival flight' : 'Return flight'} subtitle={p.name} icon={Plane} submitLabel="Save flight"
        initial={current ? { ...current, departDate: split(current.depart)[0], departTime: split(current.depart)[1], arriveDate: split(current.arrive)[0], arriveTime: split(current.arrive)[1] } : { departDate: dayOffset(7), arriveDate: dayOffset(7), departTime: '09:00', arriveTime: '14:00', terminal: 'T2 International' }}
        fields={[
          { name: 'airline', label: 'Airline', required: true, placeholder: 'e.g. Emirates' },
          { name: 'flightNo', label: 'Flight number', required: true, placeholder: 'e.g. EK 546' },
          { name: 'from', label: 'From', required: true, placeholder: 'City (code)' },
          { name: 'to', label: 'To', required: true, placeholder: 'City (code)' },
          { name: 'departDate', label: 'Departure date', type: 'date', required: true },
          { name: 'departTime', label: 'Departure time', type: 'time', required: true },
          { name: 'arriveDate', label: 'Arrival date', type: 'date', required: true },
          { name: 'arriveTime', label: 'Arrival time', type: 'time', required: true },
          { name: 'terminal', label: 'Terminal', span: 2 },
        ]}
        onSubmit={save}
      />
    </div>
  )
}

/* ============================== Visa ============================== */
export function VisaTab({ c }) {
  const p = c.patient
  const toast = useToast()
  const t = c.travel
  const checklist = t?.checklist ?? {}
  const done = VISA_CHECKLIST.filter(([k]) => checklist[k]).length
  const toggle = (k) => {
    const id = ensureTravel(c)
    actions.update('travel', id, (x) => ({ checklist: { ...x.checklist, [k]: !x.checklist?.[k] } }))
  }
  const setVisa = (s) => {
    const id = ensureTravel(c)
    actions.update('travel', id, { visaStatus: s, ...(s === 'Visa Approved' ? { status: 'Visa Approved' } : {}) })
    log(p, 'Visa status updated', s)
    toast(`Visa status: ${s}`)
  }
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_1.3fr]">
      <TabSection title="Visa assistance" subtitle="We prepare documents — the embassy decides on the visa">
        <KV cols={2} rows={[['Visa type', t?.visaType ?? 'e-Medical Visa'], ['Passport', p.passport?.number && p.passport.number !== '—' ? p.passport.number : 'Not provided'], ['Passport expiry', p.passport?.expiry ? formatDate(p.passport.expiry) : '—'], ['Attendant visas', t?.attendants ?? p.companions ?? 0]]} />
        <div className="mt-5">
          <Select label="Visa status" value={t?.visaStatus ?? 'Documents Pending'} onChange={(e) => setVisa(e.target.value)} options={['Documents Pending', 'Visa Assistance', 'Applied', 'Visa Approved', 'Rejected']} />
        </div>
        <Progress className="mt-5" value={(done / VISA_CHECKLIST.length) * 100} label="Documents ready" />
      </TabSection>
      <TabSection title="Visa document checklist">
        <ul className="space-y-2">
          {VISA_CHECKLIST.map(([k, label]) => (
            <li key={k}>
              <button type="button" onClick={() => toggle(k)} className={cn('flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-start text-[13px] transition', checklist[k] ? 'border-brand-200 bg-mint-soft' : 'border-line hover:border-ink-200')}>
                <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', checklist[k] ? 'bg-brand-600 text-white' : 'border-2 border-ink-200')}>{checklist[k] && <Check size={12} strokeWidth={3} />}</span>
                <span className={cn('flex-1', checklist[k] ? 'text-ink-900' : 'text-ink-700')}>{label}</span>
                {checklist[k] && <FileCheck2 size={15} className="text-brand-600" />}
              </button>
            </li>
          ))}
        </ul>
      </TabSection>
    </div>
  )
}

/* ============================== Accommodation ============================== */
export function AccommodationTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const add = (v) => {
    if (new Date(v.checkOut) <= new Date(v.checkIn)) return 'Check-out must be after check-in'
    actions.add('accommodations', { id: nextId('accommodations', 'ACC-'), patientId: p.id, hotelId: v.hotelId, roomType: v.roomType, checkIn: v.checkIn, checkOut: v.checkOut, guests: Number(v.guests), attendants: Number(v.guests) - 1, pricePerNight: Number(v.price), status: 'Pending', notes: v.notes })
    log(p, 'Accommodation booked', `${L.hotel(v.hotelId)?.name} · ${v.checkIn} → ${v.checkOut}`)
    toast('Booking request sent to the hotel')
    return undefined
  }
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Book accommodation</Button></div>
      {c.accommodations.length === 0 ? <EmptyTab icon={Hotel} title="No accommodation booked" description="Book a halal-friendly stay near the hospital for the patient and attendants." /> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {c.accommodations.map((a) => {
            const h = L.hotel(a.hotelId)
            const nights = Math.max(1, Math.round((new Date(a.checkOut) - new Date(a.checkIn)) / 86400000))
            return (
              <Card key={a.id} padded={false} className="overflow-hidden">
                <div className="flex items-start justify-between gap-3 p-5">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink-900">{h?.name}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-500"><MapPin size={12} />{h?.area}, {h?.city} · {h?.distanceKm} km from hospital</p>
                  </div>
                  <StatusMenu size="sm" status={a.status} options={SERVICE_STATUSES} onChange={(s) => { actions.update('accommodations', a.id, { status: s }); log(p, 'Accommodation status', `${h?.name} · ${s}`); toast(`Booking ${s.toLowerCase()}`) }} />
                </div>
                <div className="grid grid-cols-2 gap-px border-y border-line bg-line sm:grid-cols-4">
                  {[['Check-in', formatDate(a.checkIn)], ['Check-out', formatDate(a.checkOut)], ['Room', a.roomType], ['Guests', `${a.guests} (${a.attendants} attendant${a.attendants === 1 ? '' : 's'})`]].map(([k, v]) => (
                    <div key={k} className="bg-white px-4 py-3"><p className="text-2xs text-ink-500">{k}</p><p className="text-[13px] font-semibold text-ink-900">{v}</p></div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 px-5 py-3">
                  {h?.halal && <Badge tone="success">Halal food</Badge>}
                  {h?.prayerRoom && <Badge tone="success">Prayer room</Badge>}
                  <Badge><Moon size={11} className="me-0.5 inline" /> {nights} nights</Badge>
                  <span className="tabular ms-auto text-sm font-bold text-ink-900">{money(a.pricePerNight * nights)}</span>
                  <span className="text-2xs text-ink-500">{money(a.pricePerNight)}/night</span>
                </div>
                {a.notes && <p className="border-t border-line px-5 py-3 text-xs text-ink-500">{a.notes}</p>}
              </Card>
            )
          })}
        </div>
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title="Book accommodation" subtitle={p.name} icon={Hotel} submitLabel="Request booking"
        initial={{ checkIn: dayOffset(3), checkOut: dayOffset(12), guests: String((p.companions ?? 1) + 1), roomType: 'Studio', price: '60' }}
        fields={[
          { name: 'hotelId', label: 'Hotel / apartment', type: 'select', required: true, span: 2, placeholder: 'Select stay', options: HOTELS.map((h) => ({ value: h.id, label: `${h.name} — ${h.area}, ${h.city}${h.prayerRoom ? ' · prayer room' : ''}` })) },
          { name: 'checkIn', label: 'Check-in', type: 'date', required: true },
          { name: 'checkOut', label: 'Check-out', type: 'date', required: true },
          { name: 'roomType', label: 'Room type', type: 'select', options: ['Studio', 'Studio (ground floor, accessible)', '1-bedroom apartment', '2-bedroom apartment', 'Deluxe room', 'Executive suite'] },
          { name: 'guests', label: 'Guests (incl. patient)', type: 'number', min: 1, required: true },
          { name: 'price', label: 'Price per night (USD)', type: 'number', min: 0, required: true },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Halal meals, wheelchair access, Qibla direction…' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Transportation ============================== */
export function TransportationTab({ c }) {
  const p = c.patient
  const L = useLookups()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = [...c.transports].sort((a, b) => new Date(a.date) - new Date(b.date))
  const add = (v) => {
    actions.add('transports', { id: nextId('transports', 'TRN-'), patientId: p.id, type: v.type, pickup: v.pickup, destination: v.destination, date: `${v.date}T${v.time}:00`, driverId: v.driverId || null, status: v.driverId ? 'Confirmed' : 'Pending', notes: v.notes })
    log(p, 'Trip scheduled', `${v.type} · ${v.date} ${v.time}`)
    toast('Trip scheduled', { description: v.driverId ? L.driver(v.driverId)?.name : 'Driver to be assigned' })
  }
  return (
    <div className="space-y-5">
      <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Schedule trip</Button></div>
      {list.length === 0 ? <EmptyTab icon={Car} title="No trips scheduled" description="Airport pickup, hospital transfers and local assistance appear here." /> : (
        <TabSection padded={false}>
          <ul className="divide-y divide-line">
            {list.map((x) => (
              <li key={x.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                <div className="w-20 shrink-0 text-center">
                  <p className="text-xs font-semibold text-brand-700">{relativeDay(x.date)}</p>
                  <p className="tabular text-[13px] font-semibold text-ink-900">{formatTime(x.date)}</p>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">{x.type}</p>
                  <p className="truncate text-[13px] text-ink-700">{x.pickup} → {x.destination}</p>
                  <p className="text-xs text-ink-500">{x.driverId ? `${L.driver(x.driverId)?.name} · ${L.driver(x.driverId)?.vehicle} · ${L.driver(x.driverId)?.plate}` : 'No driver assigned'}</p>
                </div>
                {!x.driverId && (
                  <Select size="sm" wrapperClassName="w-44" value="" placeholder="Assign driver" options={DRIVERS.map((d) => ({ value: d.id, label: `${d.name} — ${d.type}` }))}
                    onChange={(e) => { actions.update('transports', x.id, { driverId: e.target.value, status: 'Confirmed' }); log(p, 'Driver assigned', L.driver(e.target.value)?.name); toast(`${L.driver(e.target.value)?.name} assigned`) }} />
                )}
                <StatusMenu status={x.status} options={SERVICE_STATUSES} onChange={(s) => { actions.update('transports', x.id, { status: s }); toast(`Trip ${s.toLowerCase()}`) }} />
              </li>
            ))}
          </ul>
        </TabSection>
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title="Schedule trip" subtitle={p.name} icon={Car} submitLabel="Schedule trip"
        initial={{ type: 'Hospital transfer', date: dayOffset(1), time: '09:00' }}
        fields={[
          { name: 'type', label: 'Trip type', type: 'select', options: ['Airport pickup', 'Airport drop', 'Hospital transfer', 'Local assistance'] },
          { name: 'driverId', label: 'Driver', type: 'select', placeholder: 'Assign later', options: DRIVERS.map((d) => ({ value: d.id, label: `${d.name} — ${d.type}` })) },
          { name: 'pickup', label: 'Pickup', required: true, span: 2 },
          { name: 'destination', label: 'Destination', required: true, span: 2 },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Wheelchair, name board, luggage…' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

/* ============================== Hospitality ============================== */
export function HospitalityTab({ c }) {
  const p = c.patient
  const money = useMoney()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  const list = c.hospitality
  const done = list.filter((s) => ['Confirmed', 'Completed'].includes(s.status)).length
  const add = (v) => {
    actions.add('hospitality', { id: `HS-${Date.now()}`, patientId: p.id, service: v.service, category: v.category, staffId: v.staffId, provider: v.provider, status: 'Pending', date: `${v.date}T${v.time}:00`, cost: Number(v.cost) || 0, confirmation: '', notes: v.notes })
    log(p, 'Hospitality service added', v.service)
    toast('Service added to the checklist')
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">{(p.special ?? []).map((s) => <Badge key={s} tone="success">{s}</Badge>)}</div>
        <Button size="sm" icon={Plus} onClick={() => setOpen(true)}>Add service</Button>
      </div>
      {list.length === 0 ? <EmptyTab icon={UtensilsCrossed} title="No hospitality services yet" description="Halal meals, prayer facilities, interpreters and attendant support for this patient." /> : (
        <TabSection title="Hospitality checklist" subtitle={`${done} of ${list.length} confirmed or completed`} padded={false}>
          <div className="scroll-thin overflow-x-auto border-t border-line">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead><tr className="bg-canvas/70 text-xs text-ink-500">{['Service', 'Provider', 'Staff', 'Date', 'Cost', 'Status'].map((h) => <th key={h} className="px-4 py-2.5 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className="border-t border-line/70">
                    <td className="px-4 py-3"><p className="font-semibold text-ink-900">{s.service}</p><p className="text-xs text-ink-500">{s.category}{s.notes ? ` · ${s.notes}` : ''}</p></td>
                    <td className="px-4 py-3 text-ink-700">{s.provider}{s.confirmation && <p className="text-2xs text-ink-400">Ref {s.confirmation}</p>}</td>
                    <td className="px-4 py-3 text-ink-700">{STAFF.find((x) => x.id === s.staffId)?.name}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-ink-700">{formatDateTime(s.date)}</td>
                    <td className="tabular px-4 py-3 text-ink-900">{s.cost ? money(s.cost) : 'Included'}</td>
                    <td className="px-4 py-3"><StatusMenu size="sm" status={s.status} options={SERVICE_STATUSES} onChange={(st) => { actions.update('hospitality', s.id, { status: st }); toast(`${s.service} — ${st}`) }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TabSection>
      )}
      <FormModal open={open} onClose={() => setOpen(false)} title="Add hospitality service" subtitle={p.name} icon={UtensilsCrossed} submitLabel="Add service"
        initial={{ category: 'Food', staffId: 'ST-06', date: dayOffset(1), time: '12:00' }}
        fields={[
          { name: 'service', label: 'Service', required: true, span: 2, placeholder: 'e.g. Halal meal plan (3 meals/day)' },
          { name: 'category', label: 'Category', type: 'select', options: ['Food', 'Prayer', 'Accommodation', 'Transport', 'Assistance'] },
          { name: 'staffId', label: 'Assigned staff', type: 'select', options: STAFF.map((s) => ({ value: s.id, label: s.name })) },
          { name: 'provider', label: 'Provider', required: true },
          { name: 'cost', label: 'Cost (USD)', type: 'number', min: 0 },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'time', label: 'Time', type: 'time' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        onSubmit={add}
      />
    </div>
  )
}

