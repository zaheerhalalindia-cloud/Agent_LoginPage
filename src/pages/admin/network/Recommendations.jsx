import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  MapPin, Star, Clock, CheckCircle2, AlertCircle, Send, FileText, Video, ExternalLink, Columns3, X, Sparkles, Globe2, Stethoscope, Wallet, BadgeCheck,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useStore, actions, nextId } from '@/store/store'
import { useMoney } from '@/i18n'
import { JOURNEY_STAGES, categoryName, countryName } from '@/data/reference'
import { matchHospital, nextConsultDates, coverStyle, hospitalInitials, DURATION_BY_CATEGORY } from '@/lib/hospitals'
import { formatDate, dayOffset } from '@/lib/dates'
import { Avatar, Badge, Button, Card, Checkbox, Modal, PageHeader, PriorityBadge, Segmented, Select, StatusBadge, Switch, EmptyState, useToast } from '@/components/ui'
import { FormModal } from '../case/kit'

const selectData = (s) => s.data
const shortDate = (iso) => formatDate(iso, 'en-GB', { weekday: 'short', year: undefined })

/** Small ring showing the match score. */
function ScoreRing({ score, size = 52 }) {
  const r = (size - 6) / 2
  const c = 2 * Math.PI * r
  const color = score >= 75 ? '#0F7556' : score >= 55 ? '#B8923F' : '#86938C'
  return (
    <span className="relative inline-grid shrink-0 place-items-center" style={{ width: size, height: size }} title={`Match score ${score} of 100`}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E4E7E1" strokeWidth="5" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="tabular absolute text-[13px] font-bold text-ink-900">{score}</span>
    </span>
  )
}

export default function Recommendations() {
  const d = useStore(selectData)
  const money = useMoney()
  const toast = useToast()
  const [params, setParams] = useSearchParams()

  // Patients still choosing a hospital come first in the picker.
  const candidates = useMemo(() => [...d.patients].sort((a, b) => {
    const pa = JOURNEY_STAGES.indexOf(a.stage) <= 4 ? 0 : 1
    const pb = JOURNEY_STAGES.indexOf(b.stage) <= 4 ? 0 : 1
    return pa - pb || JOURNEY_STAGES.indexOf(b.stage) - JOURNEY_STAGES.indexOf(a.stage)
  }), [d.patients])
  const defaultId = d.patients.find((p) => p.stage === 'Hospital Matching')?.id ?? candidates[0]?.id
  const patient = d.patients.find((p) => p.id === (params.get('patient') ?? defaultId))

  const [sort, setSort] = useState('match')
  const [specialistsOnly, setSpecialistsOnly] = useState(true)
  const [compare, setCompare] = useState([])
  const [compareOpen, setCompareOpen] = useState(false)
  const [recommendFor, setRecommendFor] = useState(null)
  const [consultFor, setConsultFor] = useState(null)

  const matches = useMemo(() => {
    if (!patient) return []
    const list = d.hospitals
      .filter((h) => !specialistsOnly || h.specialties.includes(patient.category))
      .map((h) => ({ h, ...matchHospital(h, patient, d.doctors) }))
    const by = {
      match: (a, b) => b.score - a.score,
      cost: (a, b) => (a.estimate?.mid ?? 1e9) - (b.estimate?.mid ?? 1e9),
      rating: (a, b) => b.h.rating - a.h.rating,
      reply: (a, b) => a.h.responseHours - b.h.responseHours,
    }[sort]
    return list.sort(by)
  }, [d.hospitals, d.doctors, patient, specialistsOnly, sort])

  if (!patient) return <Card><EmptyState icon={Sparkles} title="No patients yet" description="Register a patient to start matching hospitals." /></Card>
  const existing = d.recommendations.filter((r) => r.patientId === patient.id)
  const recStatus = (hid) => existing.find((r) => r.hospitalId === hid)?.status
  const pickPatient = (id) => { setParams({ patient: id }, { replace: true }); setCompare([]) }
  const toggleCompare = (hid) => setCompare((c) => (c.includes(hid) ? c.filter((x) => x !== hid) : c.length >= 4 ? (toast('Compare up to 4 hospitals at a time', { type: 'info' }), c) : [...c, hid]))

  const requestQuote = (m) => {
    const already = d.quotations.find((q) => q.patientId === patient.id && q.hospitalId === m.h.id && ['Requested', 'Received', 'Draft', 'Sent to Patient'].includes(q.status))
    if (already) { toast(`Quotation ${already.id} is already ${already.status.toLowerCase()}`, { type: 'info' }); return }
    const id = nextId('quotations', 'QT-')
    actions.add('quotations', { id, patientId: patient.id, hospitalId: m.h.id, doctorId: m.doctor?.id ?? null, treatment: m.estimate?.treatment ?? patient.treatment, status: 'Requested', createdAt: dayOffset(0), validUntil: null, duration: DURATION_BY_CATEGORY[patient.category], currency: 'USD', breakdown: {} })
    actions.logActivity(patient.id, 'Quotation requested', `${m.h.name} · ${id}`)
    toast('Quotation requested', { description: `${m.h.name} usually replies in ~${m.h.responseHours} h` })
  }

  const recommend = (v) => {
    const h = d.hospitals.find((x) => x.id === v.hospitalId)
    if (existing.some((r) => r.hospitalId === v.hospitalId && r.status !== 'Declined')) return `${h.name} is already recommended to this patient`
    actions.add('recommendations', { id: nextId('recommendations', 'REC-'), patientId: patient.id, hospitalId: v.hospitalId, doctorId: v.doctorId, treatment: v.treatment, estCost: Number(v.estCost) || 0, duration: v.duration, status: 'Sent', notes: v.message, createdAt: dayOffset(0) })
    if (JOURNEY_STAGES.indexOf(patient.stage) <= 2) actions.update('patients', patient.id, { stage: 'Hospital Matching', status: 'Recommendation Sent', lastActivity: new Date().toISOString() })
    actions.logActivity(patient.id, 'Hospital recommended', `${h.name} · ${money(Number(v.estCost))} · ${v.duration}`)
    toast(`Recommendation sent to ${patient.name}`, { description: `${h.name} — on WhatsApp and the patient portal` })
    return undefined
  }

  const scheduleConsult = (v) => {
    actions.add('appointments', { id: nextId('appointments', 'APT-'), patientId: patient.id, hospitalId: consultFor.h.id, doctorId: v.doctorId, kind: 'Consultation', mode: v.mode, date: `${v.date}T${v.time}:00`, status: 'Scheduled', notes: v.notes })
    actions.logActivity(patient.id, 'Consultation scheduled', `${consultFor.h.name} · ${v.date} ${v.time}`)
    toast('Consultation scheduled', { description: `${shortDate(v.date)} at ${v.time}` })
    return undefined
  }

  const selected = matches.filter((m) => compare.includes(m.h.id))
  const wantsFemale = patient.doctorGender === 'Female' || (patient.special ?? []).some((s) => /female doctor/i.test(s))

  return (
    <div className="animate-fade-in pb-20">
      <PageHeader title="Hospital Recommendations" description="Shortlist hospitals on verified data — specialty, budget, doctors and services. Final treatment advice comes from the treating doctors." />

      {/* Patient brief */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-start gap-4">
          <Avatar name={patient.name} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/admin/cases/${patient.id}?tab=recommendations`} className="text-lg font-bold text-ink-900 hover:text-brand-700">{patient.name}</Link>
              <StatusBadge size="sm" status={patient.status} />
              <PriorityBadge priority={patient.priority} />
            </div>
            <p className="mt-0.5 text-[13px] text-ink-500">{patient.id} · {patient.gender}, {patient.age} · {countryName(patient.country)}</p>
            <p className="mt-2 text-sm text-ink-900"><b className="font-semibold">{categoryName(patient.category)}</b> — {patient.treatment}</p>
            <p className="text-[13px] text-ink-500">{patient.condition}</p>
          </div>
          <Select wrapperClassName="w-full sm:w-72" value={patient.id} onChange={(e) => pickPatient(e.target.value)}
            options={candidates.map((p) => ({ value: p.id, label: `${p.name} — ${p.stage}` }))} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4 sm:grid-cols-4">
          <div><p className="text-2xs text-ink-500">Budget</p><p className="text-[13px] font-semibold text-ink-900">{patient.budget?.max ? `${money(patient.budget.min)} – ${money(patient.budget.max)}` : 'Not given'}</p></div>
          <div><p className="text-2xs text-ink-500">Doctor preference</p><p className="text-[13px] font-semibold text-ink-900">{wantsFemale ? 'Female doctor' : 'No preference'}</p></div>
          <div><p className="text-2xs text-ink-500">Preferred city</p><p className="text-[13px] font-semibold text-ink-900">{patient.preferredCity || 'Any'}</p></div>
          <div><p className="text-2xs text-ink-500">Already recommended</p><p className="text-[13px] font-semibold text-ink-900">{existing.length ? existing.map((r) => d.hospitals.find((h) => h.id === r.hospitalId)?.name.split(' ')[0]).join(', ') : 'None yet'}</p></div>
        </div>
        {patient.special?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{patient.special.map((s) => <Badge key={s} tone="success" size="sm">{s}</Badge>)}</div>}
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="text-[13px] text-ink-500"><b className="font-semibold text-ink-900">{matches.length}</b> hospitals</p>
        <Switch checked={specialistsOnly} onChange={setSpecialistsOnly} label="Specialists only" />
        <Segmented className="ms-auto" size="sm" value={sort} onChange={setSort} options={[{ value: 'match', label: 'Best match' }, { value: 'cost', label: 'Lowest cost' }, { value: 'rating', label: 'Rating' }, { value: 'reply', label: 'Fastest reply' }]} />
      </div>

      {matches.length === 0 ? <Card><EmptyState icon={Sparkles} title="No specialist hospitals for this treatment" description="Turn off “Specialists only” to see every partner hospital." /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 2xl:grid-cols-3">
          {matches.map((m) => {
            const { h } = m
            const status = recStatus(h.id)
            const dates = nextConsultDates(m.doctor, 3)
            const inCompare = compare.includes(h.id)
            return (
              <Card key={h.id} padded={false} className={cn('flex flex-col overflow-hidden transition', inCompare && 'ring-2 ring-brand-500')}>
                <div className="relative h-24" style={coverStyle(h.hue)}>
                  <div className="girih absolute inset-0 opacity-[0.12]" aria-hidden />
                  <span className="absolute -bottom-6 start-4 grid h-12 w-12 place-items-center rounded-xl border-2 border-white bg-white text-sm font-bold shadow-card" style={{ color: `hsl(${h.hue} 45% 26%)` }}>{hospitalInitials(h.name)}</span>
                  <span className="absolute end-3 top-3 rounded-full bg-white/95 p-0.5 shadow-card"><ScoreRing score={m.score} size={48} /></span>
                  {status && <span className="absolute start-3 top-3"><StatusBadge size="sm" status={status === 'Sent' ? 'Recommendation Sent' : status} /></span>}
                </div>
                <div className="flex flex-1 flex-col px-4 pb-4 pt-8">
                  <Link to={`/admin/hospitals/${h.id}`} className="font-semibold text-ink-900 hover:text-brand-700">{h.name}</Link>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1"><MapPin size={12} />{h.city}</span>
                    <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold-500 text-gold-500" />{h.rating}</span>
                    <span className="inline-flex items-center gap-1"><Clock size={12} />~{h.responseHours} h reply</span>
                    {h.accreditation.map((a) => <span key={a} className="font-semibold text-gold-700">{a}</span>)}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line">
                    <div className="bg-white px-3 py-2.5"><p className="flex items-center gap-1 text-2xs text-ink-500"><Wallet size={11} />Estimated cost</p><p className="tabular text-[13px] font-bold text-ink-900">{m.estimate ? `${money(m.estimate.min, { compact: true })} – ${money(m.estimate.max, { compact: true })}` : 'On assessment'}</p></div>
                    <div className="bg-white px-3 py-2.5"><p className="flex items-center gap-1 text-2xs text-ink-500"><Clock size={11} />Duration</p><p className="text-[13px] font-bold text-ink-900">{DURATION_BY_CATEGORY[patient.category]}</p></div>
                  </div>
                  <p className="mt-2 text-xs text-ink-500">{m.estimate ? <>Treatment: <span className="text-ink-700">{m.estimate.treatment}</span></> : 'Treatment availability confirmed after medical review'}</p>

                  {m.doctor && (
                    <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-canvas/70 px-3 py-2.5">
                      <Avatar name={m.doctor.name} size="sm" />
                      <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-ink-900">{m.doctor.name}</p><p className="truncate text-2xs text-ink-500">{m.doctor.department} · {m.doctor.experience} yrs · {m.doctor.languages.slice(0, 3).join(', ')}</p></div>
                      <Stethoscope size={15} className="shrink-0 text-brand-600" />
                    </div>
                  )}
                  {dates.length > 0 && (
                    <div className="mt-3"><p className="mb-1.5 text-2xs text-ink-500">Next consultation dates</p><div className="flex flex-wrap gap-1.5">{dates.map((x) => <span key={x} className="rounded-lg bg-mint px-2 py-1 text-2xs font-semibold text-brand-800">{shortDate(x)}</span>)}</div></div>
                  )}

                  <ul className="mt-3 space-y-1 text-xs">
                    {m.pros.slice(0, 3).map((x) => <li key={x} className="flex items-start gap-1.5 text-ink-700"><CheckCircle2 size={13} className="mt-px shrink-0 text-brand-600" />{x}</li>)}
                    {m.cons.slice(0, 2).map((x) => <li key={x} className="flex items-start gap-1.5 text-ink-500"><AlertCircle size={13} className="mt-px shrink-0 text-amber-600" />{x}</li>)}
                  </ul>
                  <div className="mt-3 flex flex-wrap gap-1">{h.intlServices.slice(0, 3).map((s) => <Badge key={s} size="sm"><Globe2 size={10} className="me-0.5 inline" />{s}</Badge>)}</div>

                  <div className="mt-auto pt-4">
                    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      <Checkbox checked={inCompare} onChange={() => toggleCompare(h.id)} label="Compare" />
                      <Link to={`/admin/hospitals/${h.id}`} className="ms-auto inline-flex items-center gap-1 text-xs font-semibold text-ink-500 hover:text-brand-700">Profile <ExternalLink size={12} /></Link>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <Button size="sm" variant="gold" icon={Send} onClick={() => setRecommendFor(m)} disabled={status === 'Sent' || status === 'Accepted'}>{status === 'Accepted' ? 'Chosen' : status === 'Sent' ? 'Sent' : 'Recommend'}</Button>
                      <Button size="sm" variant="secondary" icon={FileText} onClick={() => requestQuote(m)}>Quote</Button>
                      <Button size="sm" variant="secondary" icon={Video} onClick={() => setConsultFor(m)}>Consult</Button>
                    </div>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Compare tray */}
      {compare.length > 0 && (
        <div className="fixed inset-x-0 bottom-20 z-30 px-4 lg:bottom-6 lg:ps-[calc(264px+2rem)]">
          <div className="mx-auto flex max-w-3xl animate-toast-in flex-wrap items-center gap-2 rounded-2xl bg-forest-950 p-2.5 ps-4 text-white shadow-lift">
            <span className="text-[13px] font-semibold">Compare</span>
            {selected.map((m) => (
              <span key={m.h.id} className="inline-flex items-center gap-1 rounded-full bg-white/10 py-1 pe-1 ps-2.5 text-xs">
                {m.h.name.split(' ').slice(0, 2).join(' ')}
                <button onClick={() => toggleCompare(m.h.id)} className="grid h-5 w-5 place-items-center rounded-full hover:bg-white/20" aria-label={`Remove ${m.h.name}`}><X size={12} /></button>
              </span>
            ))}
            <span className="ms-auto text-2xs text-white/60">{compare.length}/4</span>
            <Button size="sm" variant="gold" icon={Columns3} disabled={compare.length < 2} onClick={() => setCompareOpen(true)}>Compare side by side</Button>
          </div>
        </div>
      )}

      {/* Side-by-side comparison */}
      <Modal open={compareOpen} onClose={() => setCompareOpen(false)} size="full" title="Compare hospitals" subtitle={`${patient.name} · ${patient.treatment}`} icon={Columns3}>
        <div className="scroll-thin -mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
          <table className="w-full min-w-[760px] border-separate border-spacing-0 text-[13px]">
            <thead>
              <tr>
                <th className="w-44 p-3 text-start align-bottom text-xs font-semibold text-ink-500" />
                {selected.map((m) => (
                  <th key={m.h.id} className="border-b border-line p-3 text-start align-bottom">
                    <div className="flex items-center gap-3">
                      <ScoreRing score={m.score} size={44} />
                      <div className="min-w-0"><p className="font-semibold text-ink-900">{m.h.name}</p><p className="text-xs font-normal text-ink-500">{m.h.city}</p></div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                ['Specialty', (m) => m.h.specialties.map(categoryName).join(', ')],
                ['Doctor', (m) => (m.doctor ? <><p className="font-semibold">{m.doctor.name}</p><p className="text-xs text-ink-500">{m.doctor.title} · {m.doctor.experience} yrs · {m.doctor.gender}</p></> : '—')],
                ['Treatment option', (m) => m.estimate?.treatment ?? 'On assessment'],
                ['Estimated cost', (m) => (m.estimate ? <b className="tabular">{money(m.estimate.min)} – {money(m.estimate.max)}</b> : '—'), (m) => m.estimate?.mid],
                ['Duration', () => DURATION_BY_CATEGORY[patient.category]],
                ['Rating', (m) => <span className="inline-flex items-center gap-1"><Star size={13} className="fill-gold-500 text-gold-500" />{m.h.rating} ({m.h.reviews})</span>],
                ['Hospital response', (m) => `~${m.h.responseHours} hours`],
                ['Accreditation', (m) => m.h.accreditation.join(', ') || '—'],
                ['Consultation', (m) => nextConsultDates(m.doctor, 2).map(shortDate).join(' · ') || '—'],
                ['Facilities', (m) => <ul className="space-y-0.5">{m.h.facilities.slice(0, 4).map((f) => <li key={f}>{f}</li>)}</ul>],
                ['Halal & intl. services', (m) => <ul className="space-y-0.5">{m.h.intlServices.slice(0, 4).map((f) => <li key={f}>{f}</li>)}</ul>],
                ['Accommodation', (m) => m.h.accommodation || '—'],
                ['Pros', (m) => <ul className="space-y-1">{m.pros.map((x) => <li key={x} className="flex gap-1.5"><CheckCircle2 size={13} className="mt-0.5 shrink-0 text-brand-600" />{x}</li>)}</ul>],
                ['Cons', (m) => (m.cons.length ? <ul className="space-y-1">{m.cons.map((x) => <li key={x} className="flex gap-1.5 text-ink-500"><AlertCircle size={13} className="mt-0.5 shrink-0 text-amber-600" />{x}</li>)}</ul> : <span className="text-ink-400">None noted</span>)],
              ].map(([label, cell, best]) => {
                const bestId = best ? selected.filter((m) => best(m) != null).sort((a, b) => best(a) - best(b))[0]?.h.id : null
                return (
                  <tr key={label}>
                    <th className="border-b border-line p-3 text-start align-top text-xs font-semibold text-ink-500">{label}</th>
                    {selected.map((m) => (
                      <td key={m.h.id} className={cn('border-b border-line p-3 align-top text-ink-900', bestId === m.h.id && 'bg-mint-soft')}>
                        {cell(m)}
                        {bestId === m.h.id && <span className="mt-1 flex items-center gap-1 text-2xs font-semibold text-brand-700"><BadgeCheck size={12} />Lowest</span>}
                      </td>
                    ))}
                  </tr>
                )
              })}
              <tr>
                <td />
                {selected.map((m) => (
                  <td key={m.h.id} className="p-3">
                    <Button size="sm" variant="gold" icon={Send} className="w-full" disabled={['Sent', 'Accepted'].includes(recStatus(m.h.id))} onClick={() => { setCompareOpen(false); setRecommendFor(m) }}>
                      {recStatus(m.h.id) ? 'Already sent' : 'Recommend'}
                    </Button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </Modal>

      <FormModal open={!!recommendFor} onClose={() => setRecommendFor(null)} title="Recommend to patient" subtitle={`${patient.name} · sent on WhatsApp and the patient portal`} icon={Send} submitLabel="Send recommendation" size="lg"
        initial={recommendFor ? {
          hospitalId: recommendFor.h.id, doctorId: recommendFor.doctor?.id ?? '', treatment: recommendFor.estimate?.treatment ?? patient.treatment,
          estCost: String(recommendFor.estimate?.mid ?? ''), duration: DURATION_BY_CATEGORY[patient.category],
          message: `Assalamu alaikum ${patient.name.split(' ')[0]}, based on your reports we recommend ${recommendFor.h.name} in ${recommendFor.h.city}${recommendFor.doctor ? ` with ${recommendFor.doctor.name}` : ''}. ${recommendFor.pros.slice(0, 2).join('. ')}. Your coordinator will call to answer any questions.`,
        } : {}}
        fields={[
          { name: 'hospitalId', label: 'Hospital', type: 'select', required: true, span: 2, options: d.hospitals.map((h) => ({ value: h.id, label: `${h.name} — ${h.city}` })) },
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, span: 2, placeholder: 'Select doctor', options: (v) => d.doctors.filter((x) => x.hospitalId === v.hospitalId).map((x) => ({ value: x.id, label: `${x.name} — ${x.department}` })) },
          { name: 'treatment', label: 'Treatment', required: true, span: 2 },
          { name: 'estCost', label: 'Estimated cost (USD)', type: 'number', min: 0, required: true },
          { name: 'duration', label: 'Estimated duration', required: true },
          { name: 'message', label: 'Message to patient', type: 'textarea', rows: 4, required: true },
        ]}
        onSubmit={recommend}
      />

      <FormModal open={!!consultFor} onClose={() => setConsultFor(null)} title="Schedule consultation" subtitle={consultFor ? `${patient.name} · ${consultFor.h.name}` : ''} icon={Video} submitLabel="Schedule"
        initial={consultFor ? { doctorId: consultFor.doctor?.id ?? '', mode: 'Video', date: nextConsultDates(consultFor.doctor, 1)[0] ?? dayOffset(2), time: '11:00' } : {}}
        fields={[
          { name: 'doctorId', label: 'Doctor', type: 'select', required: true, span: 2, placeholder: 'Select doctor', options: consultFor ? d.doctors.filter((x) => x.hospitalId === consultFor.h.id).map((x) => ({ value: x.id, label: `${x.name} — ${x.available.join(', ')}` })) : [] },
          { name: 'mode', label: 'Mode', type: 'select', options: ['Video', 'In-person'] },
          { name: 'date', label: 'Date', type: 'date', required: true },
          { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'notes', label: 'Notes', type: 'textarea', placeholder: 'Interpreter, reports to share…' },
        ]}
        onSubmit={scheduleConsult}
      />
    </div>
  )
}
