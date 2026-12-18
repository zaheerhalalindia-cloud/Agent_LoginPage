import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarCheck, Check, X, Printer, Send, FileCheck2, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { quoteTotal } from '@/data'
import { STAFF, HOTELS, JOURNEY_STAGES, countryName } from '@/data/reference'
import { formatDate } from '@/lib/dates'
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Progress, SearchInput, StatusBadge, useToast } from '@/components/ui'
import { StatStrip, PatientCell, useData } from './shared'

/** A booking exists once a patient approves a quotation. Readiness is an 8-point checklist. */
function useBookings() {
  const d = useData()
  return useMemo(() => d.quotations.filter((q) => q.status === 'Approved').map((q) => {
    const p = d.patients.find((x) => x.id === q.patientId)
    if (!p) return null
    const adm = d.admissions.find((a) => a.patientId === p.id && a.status !== 'Cancelled')
    const tr = d.travel.find((x) => x.patientId === p.id)
    const acc = d.accommodations.filter((a) => a.patientId === p.id)
    const pickup = d.transports.find((x) => x.patientId === p.id && x.type === 'Airport pickup')
    const paid = d.payments.filter((x) => x.patientId === p.id && x.status === 'Received').reduce((s, x) => s + x.amount, 0)
    const checks = [
      ['quote', 'Quotation approved', true, 'quotations'],
      ['advance', 'Advance payment received', paid > 0, 'payments'],
      ['admission', 'Hospital admission confirmed', !!adm && ['Confirmed', 'Admitted', 'Discharged'].includes(adm.status), 'admission'],
      ['coordinator', 'Patient coordinator assigned', !!p.coordinatorId, 'overview'],
      ['visa', 'Visa approved', tr?.visaStatus === 'Visa Approved', 'visa'],
      ['flight', 'Arrival flight booked', !!tr?.inbound, 'travel'],
      ['stay', 'Accommodation confirmed', acc.some((a) => ['Confirmed', 'In Progress', 'Completed'].includes(a.status)), 'accommodation'],
      ['pickup', 'Airport pickup arranged', !!(pickup?.driverId || tr?.pickup?.driverId), 'transportation'],
    ]
    const done = checks.filter((c) => c[2]).length
    const idx = JOURNEY_STAGES.indexOf(p.stage)
    const status = idx >= JOURNEY_STAGES.indexOf('Discharge') ? 'Completed' : done === checks.length || p.bookingConfirmed ? 'Confirmed' : 'Booking Pending'
    return { id: `BK-${p.id.slice(3)}`, p, q, adm, tr, acc, paid, checks, done, status, total: quoteTotal(q.breakdown) }
  }).filter(Boolean), [d])
}

export default function Bookings() {
  const t = useT()
  const d = useData()
  const money = useMoney()
  const toast = useToast()
  const bookings = useBookings()
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [expanded, setExpanded] = useState(null)
  const [letter, setLetter] = useState(null)

  const rows = bookings.filter((b) => (filter === 'all' || b.status === filter) && (!q || [b.id, b.p.name, b.q.treatment].some((v) => v.toLowerCase().includes(q.toLowerCase()))))
  const count = (s) => bookings.filter((b) => b.status === s).length
  const H = (id) => d.hospitals.find((h) => h.id === id)
  const D = (id) => d.doctors.find((x) => x.id === id)

  const sendConfirmation = (b) => {
    actions.update('patients', b.p.id, { bookingConfirmed: true })
    actions.logActivity(b.p.id, 'Booking confirmation sent', `${b.id} · ${H(b.q.hospitalId)?.name}`)
    toast('Booking confirmation sent', { description: `${b.p.name} — WhatsApp, email and patient portal` })
    setLetter(null)
  }

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.bookings')} description="Approved treatments and what still needs to happen before the patient travels." />
      <StatStrip active={filter} onPick={setFilter} items={[
        { key: 'Booking Pending', label: 'Pending items', value: count('Booking Pending'), dot: 'bg-amber-500', tone: 'gold', hint: 'checklist not complete' },
        { key: 'Confirmed', label: 'Confirmed', value: count('Confirmed'), dot: 'bg-brand-500', hint: 'ready to travel or travelling' },
        { key: 'Completed', label: 'Completed', value: count('Completed'), dot: 'bg-ink-300', hint: 'treatment finished' },
        { label: 'Booked value', value: money(bookings.reduce((s, b) => s + b.total, 0), { compact: true }), dot: 'bg-gold-500', hint: `${bookings.length} bookings` },
      ]} />
      <SearchInput value={q} onChange={setQ} placeholder="Search booking, patient, treatment…" className="mb-4 w-full sm:w-80" />

      {rows.length === 0 ? <Card><EmptyState icon={CalendarCheck} title="No bookings match" description="A booking is created when a patient approves a quotation." /></Card> : (
        <div className="space-y-3">
          {rows.map((b) => {
            const isOpen = expanded === b.id
            return (
              <Card key={b.id} padded={false} className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <div className="w-24 shrink-0"><p className="tabular font-bold text-ink-900">{b.id}</p><p className="text-2xs text-ink-500">{formatDate(b.q.createdAt)}</p></div>
                  <div className="w-56 min-w-0"><PatientCell patient={b.p} /></div>
                  <div className="min-w-0 flex-1"><p className="truncate text-[13.5px] font-semibold text-ink-900">{b.q.treatment}</p><p className="truncate text-xs text-ink-500">{H(b.q.hospitalId)?.name}{b.adm ? ` · admission ${formatDate(b.adm.admitDate)}` : ''}</p></div>
                  <div className="w-36"><Progress size="sm" value={(b.done / b.checks.length) * 100} /><p className="mt-1 text-2xs text-ink-500">{b.done} of {b.checks.length} ready</p></div>
                  <StatusBadge size="sm" status={b.status} />
                  <Button size="sm" variant="secondary" icon={FileCheck2} onClick={() => setLetter(b)}>Confirmation</Button>
                  <button type="button" onClick={() => setExpanded(isOpen ? null : b.id)} className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 hover:bg-canvas" aria-expanded={isOpen} aria-label="Show checklist">
                    <ChevronDown size={18} className={cn('transition-transform', isOpen && 'rotate-180')} />
                  </button>
                </div>
                {isOpen && (
                  <ul className="grid grid-cols-1 gap-2 border-t border-line bg-canvas/40 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    {b.checks.map(([k, label, ok, tab]) => (
                      <li key={k}>
                        <Link to={`/admin/cases/${b.p.id}?tab=${tab}`} className={cn('flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[13px] transition', ok ? 'border-brand-200 bg-white text-ink-900' : 'border-amber-200 bg-amber-50/60 text-ink-700 hover:border-amber-300')}>
                          <span className={cn('grid h-5 w-5 shrink-0 place-items-center rounded-full', ok ? 'bg-brand-600 text-white' : 'bg-amber-100 text-amber-700')}>{ok ? <Check size={12} strokeWidth={3} /> : <X size={12} strokeWidth={3} />}</span>
                          <span className="flex-1">{label}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={!!letter} onClose={() => setLetter(null)} size="lg" title="Booking confirmation" subtitle={letter ? `${letter.id} · ${letter.p.name}` : ''} icon={FileCheck2}
        footer={<><Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print</Button><Button variant="gold" icon={Send} onClick={() => sendConfirmation(letter)}>Send to patient</Button></>}>
        {letter && (() => {
          const h = H(letter.q.hospitalId)
          const coordinator = STAFF.find((s) => s.id === letter.p.coordinatorId)
          const stay = letter.acc[0]
          return (
            <article className="rounded-2xl border border-line bg-white p-6 text-[13.5px] leading-relaxed text-ink-700 sm:p-8">
              <header className="flex items-start justify-between gap-4 border-b border-line pb-4">
                <div className="flex items-center gap-3"><img src="/favicon.svg" alt="" className="h-10 w-10" /><div><p className="font-bold text-ink-900">Halal Medical Tourism</p><p className="text-xs text-ink-500">Treatment booking confirmation</p></div></div>
                <div className="text-end text-xs text-ink-500"><p className="tabular font-semibold text-ink-900">{letter.id}</p><p>{formatDate(new Date().toISOString())}</p></div>
              </header>
              <p className="mt-5">Assalamu alaikum {letter.p.name},</p>
              <p className="mt-2">Your treatment at <b className="text-ink-900">{h?.name}</b>, {h?.city}, is confirmed. The details are below — please keep this letter with your travel documents.</p>
              <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 rounded-xl bg-canvas/70 p-4 sm:grid-cols-2">
                {[
                  ['Patient', `${letter.p.name} · ${letter.p.id}`], ['Nationality', countryName(letter.p.country)], ['Treatment', letter.q.treatment],
                  ['Doctor', D(letter.q.doctorId)?.name ?? '—'], ['Admission', letter.adm ? formatDate(letter.adm.admitDate) : 'To be confirmed'],
                  ['Estimated stay', letter.q.duration], ['Arrival flight', letter.tr?.inbound ? `${letter.tr.inbound.airline} ${letter.tr.inbound.flightNo} · ${formatDate(letter.tr.inbound.arrive)}` : 'To be booked'],
                  ['Accommodation', stay ? `${HOTELS.find((x) => x.id === stay.hotelId)?.name} · ${formatDate(stay.checkIn)}` : 'To be booked'],
                  ['Estimated cost', money(letter.total)], ['Paid so far', money(letter.paid)],
                ].map(([k, v]) => <div key={k}><dt className="text-2xs text-ink-500">{k}</dt><dd className="font-semibold text-ink-900">{v}</dd></div>)}
              </dl>
              <p className="mt-5 font-semibold text-ink-900">Included in your care</p>
              <div className="mt-2 flex flex-wrap gap-1.5">{['Airport pickup', 'Halal meals', 'Prayer facilities', 'Interpreter', 'Hospital transfers', ...(letter.p.special ?? [])].filter((v, i, a) => a.indexOf(v) === i).slice(0, 8).map((s) => <Badge key={s} tone="success">{s}</Badge>)}</div>
              <p className="mt-5">Your coordinator <b className="text-ink-900">{coordinator?.name}</b> ({coordinator?.phone}) is available on WhatsApp at any time.</p>
              <p className="mt-4 text-xs text-ink-500">Treatment decisions are made by your treating doctors. Final costs follow the hospital's invoice.</p>
            </article>
          )
        })()}
      </Modal>
    </div>
  )
}
