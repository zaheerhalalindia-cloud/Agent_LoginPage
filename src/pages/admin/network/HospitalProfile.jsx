import { useMemo, useState } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, MapPin, Star, BedDouble, Clock, Phone, Mail, Pencil, Plus, Globe2, BadgeCheck, CheckCircle2, FileText, Download, Upload,
  Stethoscope, Users, Award, Building2, Trash2,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { useStore, actions } from '@/store/store'
import { useMoney } from '@/i18n'
import { categoryName, countryName, JOURNEY_STAGES } from '@/data/reference'
import { quoteTotal } from '@/data'
import { coverStyle, hospitalInitials, DURATION_BY_CATEGORY } from '@/lib/hospitals'
import { formatDate, formatDateTime, relativeDay, diffDays } from '@/lib/dates'
import { Avatar, Badge, Button, Card, PriorityBadge, Select, StatusBadge, Tabs, useConfirm, useToast } from '@/components/ui'
import { HospitalForm, HOSPITAL_STATUSES } from '@/components/network/HospitalForm'
import { DoctorFormModal, DoctorDrawer } from '@/components/network/DoctorModals'
import { TabSection, EmptyTab, KV, FormModal } from '../case/kit'
import { HOSPITAL_VOLUME } from '@/data/analytics'

const TABS = [
  ['overview', 'Overview'], ['departments', 'Departments'], ['doctors', 'Doctors'], ['treatments', 'Treatments'], ['facilities', 'Facilities'],
  ['international', 'International Services'], ['quotations', 'Quotations'], ['cases', 'Patient Cases'], ['appointments', 'Appointments'],
  ['documents', 'Documents'], ['reviews', 'Reviews'],
]
const selectData = (s) => s.data

const REVIEW_SAMPLES = [
  ['Hassan M.', 'IQ', 5, 'Doctors explained everything through the Arabic interpreter. Prayer room on our floor was a blessing.'],
  ['Shirin A.', 'UZ', 5, 'Very clean and organised. Russian-speaking coordinator met us at every appointment.'],
  ['Kabir H.', 'BD', 4, 'Excellent surgery result. Billing desk was slow on the day of discharge.'],
  ['Amina O.', 'NG', 5, 'Halal food was good and the nurses were kind to my mother.'],
]

export default function HospitalProfile() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const d = useStore(selectData)
  const money = useMoney()
  const toast = useToast()
  const confirm = useConfirm()
  const h = d.hospitals.find((x) => x.id === id)
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview'
  const [editOpen, setEditOpen] = useState(false)
  const [doctorForm, setDoctorForm] = useState({ open: false, doctor: null })
  const [doctorView, setDoctorView] = useState(null)
  const [deptOpen, setDeptOpen] = useState(false)
  const [costOpen, setCostOpen] = useState(false)

  const rel = useMemo(() => {
    if (!h) return null
    const patients = d.patients.filter((p) => p.hospitalId === h.id || p.preferredHospitalId === h.id)
    return {
      doctors: d.doctors.filter((x) => x.hospitalId === h.id),
      patients,
      quotations: d.quotations.filter((q) => q.hospitalId === h.id),
      appointments: d.appointments.filter((a) => a.hospitalId === h.id).sort((a, b) => new Date(a.date) - new Date(b.date)),
      feedback: d.feedback.filter((f) => d.patients.find((p) => p.id === f.patientId)?.hospitalId === h.id),
    }
  }, [d, h])

  if (!h) return <Navigate to="/admin/hospitals" replace />
  const goTab = (v) => { const n = new URLSearchParams(params); if (v === 'overview') n.delete('tab'); else n.set('tab', v); setParams(n, { replace: true }) }
  const patientName = (pid) => d.patients.find((p) => p.id === pid)?.name ?? pid
  const doctorName = (did) => d.doctors.find((x) => x.id === did)?.name ?? '—'

  const tabs = TABS.map(([value, label]) => ({
    value, label,
    count: { doctors: rel.doctors.length, departments: h.departments.length, quotations: rel.quotations.length || undefined, cases: rel.patients.length || undefined, appointments: rel.appointments.length || undefined }[value],
  }))

  return (
    <div className="animate-fade-in space-y-6">
      <Link to="/admin/hospitals" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500 hover:text-ink-900"><ArrowLeft size={15} className="rtl:rotate-180" /> Hospitals</Link>

      <Card padded={false} className="overflow-hidden">
        <div className="relative h-36 sm:h-44" style={coverStyle(h.hue)}>
          <div className="girih absolute inset-0 opacity-[0.12]" aria-hidden />
          <div className="absolute end-4 top-4 flex gap-2">
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
          </div>
        </div>
        <div className="relative px-5 pb-5 sm:px-6">
          <span className="absolute -top-10 start-5 grid h-20 w-20 place-items-center rounded-2xl border-4 border-white bg-white text-2xl font-bold shadow-card sm:start-6" style={{ color: `hsl(${h.hue} 45% 26%)` }}>{hospitalInitials(h.name)}</span>
          <div className="flex flex-wrap items-start justify-between gap-4 pt-12">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold text-ink-900">{h.name}</h1>
                <StatusBadge status={h.status} />
                {h.accreditation.map((a) => <Badge key={a} tone="gold">{a}</Badge>)}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-ink-500">
                <span className="inline-flex items-center gap-1.5"><MapPin size={14} />{h.address || `${h.city}, ${h.state}`}</span>
                <span className="inline-flex items-center gap-1.5"><Star size={14} className="fill-gold-500 text-gold-500" />{h.rating || 'New'} ({h.reviews} reviews)</span>
              </div>
            </div>
            <Select size="sm" wrapperClassName="w-52" value={h.status} options={HOSPITAL_STATUSES}
              onChange={(e) => { actions.update('hospitals', h.id, { status: e.target.value, verification: e.target.value === 'Pending Verification' ? 'Pending Verification' : 'Verified' }); toast(`Status changed to ${e.target.value}`) }} />
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              [Users, 'Active cases', rel.patients.length], [Stethoscope, 'Doctors', rel.doctors.length], [BedDouble, 'Beds', h.beds || '—'],
              [Clock, 'Avg. reply', `${h.responseHours} h`], [Award, 'Treated (12 mo)', HOSPITAL_VOLUME[h.id] ?? 0], [BadgeCheck, 'Performance', h.performance || '—'],
            ].map(([Icon, label, value]) => (
              <div key={label} className="rounded-xl bg-canvas/70 px-3.5 py-3">
                <p className="flex items-center gap-1.5 text-2xs text-ink-500"><Icon size={12} />{label}</p>
                <p className="tabular mt-1 text-lg font-bold text-ink-900">{value}</p>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div>
        <div className="sticky top-16 z-20 -mx-4 bg-canvas/95 px-4 pt-1 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="hidden md:block"><Tabs tabs={tabs} value={tab} onChange={goTab} /></div>
          <div className="pb-3 md:hidden"><Select value={tab} onChange={(e) => goTab(e.target.value)} options={tabs.map((t) => ({ value: t.value, label: t.label }))} /></div>
        </div>
        <div className="pt-5" key={tab}>
          {tab === 'overview' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.5fr_1fr]">
              <TabSection title="About">
                <KV rows={[['Specialties', h.specialties.map(categoryName).join(', ')], ['Established', h.established], ['Accreditation', h.accreditation.join(', ') || 'None listed'], ['Consultation fee', money(h.consultFee)], ['Accommodation nearby', h.accommodation], ['Country', h.country]]} />
              </TabSection>
              <TabSection title="International patient desk">
                <div className="space-y-3 text-[13px]">
                  <p className="font-semibold text-ink-900">{h.contact?.name}</p>
                  <p className="text-ink-500">{h.contact?.role}</p>
                  {h.contact?.phone && <a href={`tel:${h.contact.phone}`} className="flex items-center gap-2 text-ink-700 hover:text-brand-700"><Phone size={14} />{h.contact.phone}</a>}
                  {h.contact?.email && <a href={`mailto:${h.contact.email}`} className="flex items-center gap-2 text-ink-700 hover:text-brand-700"><Mail size={14} />{h.contact.email}</a>}
                  {h.intlDesk ? <Badge tone="success">Dedicated international desk</Badge> : <Badge>Handled by front office</Badge>}
                </div>
              </TabSection>
            </div>
          )}

          {tab === 'departments' && (
            <TabSection title="Departments" subtitle={`${h.departments.length} departments`} action={<Button size="sm" icon={Plus} onClick={() => setDeptOpen(true)}>Add department</Button>}>
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {h.departments.map((dep) => {
                  const docs = rel.doctors.filter((x) => x.department === dep)
                  return (
                    <li key={dep} className="group flex items-center gap-3 rounded-xl border border-line px-4 py-3">
                      <span className="grid h-9 w-9 place-items-center rounded-lg bg-mint text-brand-700"><Building2 size={16} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{dep}</span><span className="text-xs text-ink-500">{docs.length ? `${docs.length} doctor${docs.length > 1 ? 's' : ''}` : 'No doctors listed'}</span></span>
                      <button type="button" aria-label={`Remove ${dep}`} className="text-ink-300 opacity-0 hover:text-rose-600 group-hover:opacity-100"
                        onClick={async () => { if (await confirm({ title: `Remove ${dep}?`, message: 'The department is removed from this hospital\'s profile.', confirmLabel: 'Remove', tone: 'danger' })) { actions.update('hospitals', h.id, { departments: h.departments.filter((x) => x !== dep) }); toast('Department removed') } }}>
                        <Trash2 size={15} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </TabSection>
          )}

          {tab === 'doctors' && (
            <div className="space-y-4">
              <div className="flex justify-end"><Button size="sm" icon={Plus} onClick={() => setDoctorForm({ open: true, doctor: null })}>Add doctor</Button></div>
              {rel.doctors.length === 0 ? <EmptyTab icon={Stethoscope} title="No doctors listed" description="Add the doctors who see international patients." /> : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {rel.doctors.map((x) => (
                    <button key={x.id} type="button" onClick={() => setDoctorView(x)} className="rounded-2xl border border-line bg-white p-4 text-start shadow-card transition hover:border-brand-300">
                      <div className="flex items-center gap-3">
                        <Avatar name={x.name} />
                        <div className="min-w-0"><p className="truncate font-semibold text-ink-900">{x.name}</p><p className="truncate text-xs text-ink-500">{x.title}</p></div>
                      </div>
                      <p className="mt-3 text-[13px] text-ink-700">{x.department} · {x.experience} yrs</p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-500">
                        <span className="inline-flex items-center gap-1"><Star size={12} className="fill-gold-500 text-gold-500" />{x.rating || 'New'}</span>
                        <span>{x.available.join(' · ')}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'treatments' && (
            <TabSection title="Treatments & estimated costs" subtitle="Ranges shared by the hospital. Final cost comes from a patient-specific quotation." action={<Button size="sm" icon={Plus} onClick={() => setCostOpen(true)}>Add treatment</Button>} padded={false}>
              {Object.keys(h.costRanges).length === 0 ? <p className="px-5 pb-5 text-[13px] text-ink-500">No cost ranges yet.</p> : (
                <ul className="divide-y divide-line border-t border-line">
                  {Object.entries(h.costRanges).map(([name, [lo, hi]]) => (
                    <li key={name} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                      <span className="min-w-0 flex-1 text-[13.5px] font-semibold text-ink-900">{name}</span>
                      <span className="text-xs text-ink-500">{DURATION_BY_CATEGORY[h.specialties[0]] ?? ''}</span>
                      <span className="tabular text-sm font-bold text-ink-900">{money(lo)} – {money(hi)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </TabSection>
          )}

          {tab === 'facilities' && (
            <TabSection title="Facilities">
              <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">{h.facilities.map((f) => <li key={f} className="flex items-center gap-2.5 rounded-xl bg-canvas/70 px-3.5 py-3 text-[13px] text-ink-900"><CheckCircle2 size={16} className="text-brand-600" />{f}</li>)}</ul>
            </TabSection>
          )}

          {tab === 'international' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <TabSection title="International patient services">
                <ul className="space-y-2">{h.intlServices.map((f) => <li key={f} className="flex items-center gap-2.5 text-[13px] text-ink-900"><Globe2 size={15} className="text-brand-600" />{f}</li>)}</ul>
              </TabSection>
              <TabSection title="Halal hospitality">
                <KV cols={2} rows={[['Halal meals', h.intlServices.some((s) => /halal/i.test(s)) ? 'On-site' : 'Via partner kitchen'], ['Prayer facilities', h.facilities.some((s) => /prayer|masjid/i.test(s)) ? 'Available' : 'Nearby masjid'], ['Female doctors', rel.doctors.some((x) => x.gender === 'Female') ? 'Available' : 'On request'], ['Interpreters', h.intlServices.find((s) => /interpret/i.test(s)) ?? 'On request']]} />
              </TabSection>
            </div>
          )}

          {tab === 'quotations' && (rel.quotations.length === 0 ? <EmptyTab icon={FileText} title="No quotations from this hospital" description="Quotations requested from case pages show up here." /> : (
            <TabSection padded={false}>
              <ul className="divide-y divide-line">
                {rel.quotations.map((q) => (
                  <li key={q.id}>
                    <Link to={`/admin/cases/${q.patientId}?tab=quotations`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-mint-soft">
                      <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink-900">{q.id} · {q.treatment}</p><p className="text-xs text-ink-500">{patientName(q.patientId)} · {doctorName(q.doctorId)} · {formatDate(q.createdAt)}</p></div>
                      <span className="tabular font-bold text-ink-900">{quoteTotal(q.breakdown) ? money(quoteTotal(q.breakdown)) : '—'}</span>
                      <StatusBadge size="sm" status={q.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </TabSection>
          ))}

          {tab === 'cases' && (rel.patients.length === 0 ? <EmptyTab icon={Users} title="No patient cases yet" description="Patients matched to this hospital appear here." /> : (
            <TabSection padded={false}>
              <ul className="divide-y divide-line">
                {rel.patients.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/cases/${p.id}`} className="flex flex-wrap items-center gap-4 px-5 py-3.5 hover:bg-mint-soft">
                      <Avatar name={p.name} size="sm" />
                      <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink-900">{p.name}</p><p className="text-xs text-ink-500">{p.id} · {countryName(p.country)} · {p.treatment}</p></div>
                      <span className="text-xs text-ink-500">Stage {JOURNEY_STAGES.indexOf(p.stage) + 1}/14</span>
                      <StatusBadge size="sm" status={p.status} />
                      <PriorityBadge priority={p.priority} />
                    </Link>
                  </li>
                ))}
              </ul>
            </TabSection>
          ))}

          {tab === 'appointments' && (rel.appointments.length === 0 ? <EmptyTab icon={Clock} title="No appointments" description="Consultations and hospital visits for this hospital appear here." /> : (
            <TabSection padded={false}>
              <ul className="divide-y divide-line">
                {rel.appointments.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-4 px-5 py-3.5">
                    <div className="w-24 shrink-0"><p className={cn('text-xs font-semibold', diffDays(a.date) < 0 ? 'text-ink-400' : 'text-brand-700')}>{relativeDay(a.date)}</p><p className="text-xs text-ink-500">{formatDateTime(a.date)}</p></div>
                    <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink-900">{a.kind} · {a.mode}</p><p className="text-xs text-ink-500">{patientName(a.patientId)} · {doctorName(a.doctorId)}</p></div>
                    <StatusBadge size="sm" status={a.status} />
                  </li>
                ))}
              </ul>
            </TabSection>
          ))}

          {tab === 'documents' && (
            <TabSection title="Agreements & verification" action={<Button size="sm" variant="secondary" icon={Upload} onClick={() => toast('Upload added', { description: 'Demo — no real file stored' })}>Upload</Button>} padded={false}>
              <ul className="divide-y divide-line border-t border-line">
                {[['Partnership agreement 2026', 'Signed', '320 KB'], ...h.accreditation.map((a) => [`${a} accreditation certificate`, 'Verified', '540 KB']), ['Price list — international patients', 'Current', '210 KB'], ['Infection control & safety audit', h.verification === 'Verified' ? 'Verified' : 'Pending', '1.1 MB']].map(([name, st, size]) => (
                  <li key={name} className="flex items-center gap-3 px-5 py-3">
                    <span className="grid h-9 w-9 place-items-center rounded-lg bg-mint text-brand-700"><FileText size={16} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[13px] font-semibold text-ink-900">{name}</span><span className="text-xs text-ink-500">PDF · {size}</span></span>
                    <StatusBadge size="sm" status={st === 'Current' ? 'Active' : st} />
                    <Button variant="ghost" size="icon-sm" aria-label={`Download ${name}`} onClick={() => toast(`${name}.pdf downloaded`, { description: 'Demo — no real file' })}><Download size={16} /></Button>
                  </li>
                ))}
              </ul>
            </TabSection>
          )}

          {tab === 'reviews' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_2fr]">
              <TabSection title="Patient rating">
                <p className="tabular text-5xl font-bold text-ink-900">{h.rating || '—'}</p>
                <p className="mt-1 flex gap-0.5">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={16} className={i <= Math.round(h.rating) ? 'fill-gold-500 text-gold-500' : 'text-ink-200'} />)}</p>
                <p className="mt-2 text-[13px] text-ink-500">{h.reviews} reviews from international patients</p>
              </TabSection>
              <TabSection title="Recent reviews" padded={false}>
                <ul className="divide-y divide-line border-t border-line">
                  {[...rel.feedback.map((f) => [patientName(f.patientId), d.patients.find((p) => p.id === f.patientId)?.country, f.hospitalRating, f.comment]), ...REVIEW_SAMPLES].slice(0, 6).map(([name, cc, r, text], i) => (
                    <li key={i} className="px-5 py-4">
                      <div className="flex items-center gap-2"><Avatar name={name} size="xs" /><span className="text-[13px] font-semibold text-ink-900">{name}</span><span className="text-xs text-ink-400">{countryName(cc)}</span>
                        <span className="ms-auto flex gap-0.5">{[1, 2, 3, 4, 5].map((s) => <Star key={s} size={12} className={s <= r ? 'fill-gold-500 text-gold-500' : 'text-ink-200'} />)}</span></div>
                      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-700">{text}</p>
                    </li>
                  ))}
                </ul>
              </TabSection>
            </div>
          )}
        </div>
      </div>

      <HospitalForm open={editOpen} hospital={h} onClose={() => setEditOpen(false)} />
      <DoctorFormModal open={doctorForm.open} doctor={doctorForm.doctor} hospitalId={h.id} onClose={() => setDoctorForm({ open: false, doctor: null })} />
      <DoctorDrawer doctor={doctorView} onClose={() => setDoctorView(null)} onEdit={(x) => { setDoctorView(null); setDoctorForm({ open: true, doctor: x }) }} />
      <FormModal open={deptOpen} onClose={() => setDeptOpen(false)} title="Add department" subtitle={h.name} icon={Building2} submitLabel="Add department"
        fields={[{ name: 'name', label: 'Department name', required: true, span: 2 }]}
        onSubmit={(v) => { if (h.departments.includes(v.name.trim())) return 'This department already exists'; actions.update('hospitals', h.id, { departments: [...h.departments, v.name.trim()] }); toast('Department added'); return undefined }} />
      <FormModal open={costOpen} onClose={() => setCostOpen(false)} title="Add treatment cost range" subtitle={h.name} icon={FileText} submitLabel="Add treatment"
        fields={[{ name: 'name', label: 'Treatment', required: true, span: 2 }, { name: 'min', label: 'From (USD)', type: 'number', min: 0, required: true }, { name: 'max', label: 'Up to (USD)', type: 'number', min: 0, required: true }]}
        onSubmit={(v) => { if (Number(v.max) < Number(v.min)) return '"Up to" must be more than "From"'; actions.update('hospitals', h.id, { costRanges: { ...h.costRanges, [v.name.trim()]: [Number(v.min), Number(v.max)] } }); toast('Treatment added'); return undefined }} />
    </div>
  )
}
