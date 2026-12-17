import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, Check, UserPlus, ArrowRight, Clock } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useMoney } from '@/i18n'
import { COUNTRIES, COORDINATORS, LANGUAGES, TREATMENT_CATEGORIES, SPECIAL_REQUIREMENTS, countryName } from '@/data/reference'
import { CURRENCIES, convert } from '@/lib/currency'
import { dayOffset } from '@/lib/dates'
import { Button, Card, Checkbox, FileUpload, Input, Segmented, Select, Textarea, useToast } from '@/components/ui'
import { useAgentScope } from './scope'

const blank = (currency) => ({
  name: '', gender: '', age: '', country: '', city: '', language: 'ar', phone: '', email: '',
  category: '', treatment: '', condition: '', diagnosis: '', budgetCurrency: currency, budgetMax: '', travelDate: '', companions: '1',
  special: ['Halal meals'], notes: '', documents: [], consent: false,
})

const Section = ({ n, title, children }) => (
  <section className="border-t border-line pt-6 first:border-0 first:pt-0">
    <h2 className="mb-4 flex items-center gap-2.5 text-[15px] font-semibold text-ink-900">
      <span className="grid h-6 w-6 place-items-center rounded-full bg-forest-900 text-2xs font-bold text-gold-300">{n}</span>{title}
    </h2>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">{children}</div>
  </section>
)

/** Agent registers a new patient enquiry — one page, works well on a phone. */
export default function AgentEnquiry() {
  const s = useAgentScope()
  const money = useMoney()
  const toast = useToast()
  const [f, setF] = useState(() => blank(money.currency))
  const [errors, setErrors] = useState({})
  const [created, setCreated] = useState(null)
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e?.target ? e.target.value : e })); if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined })) }

  const submit = (e) => {
    e.preventDefault()
    const err = {}
    if (f.name.trim().length < 3) err.name = 'Enter the patient’s full name'
    if (!f.gender) err.gender = 'Select gender'
    if (!f.age || Number(f.age) < 0 || Number(f.age) > 120) err.age = 'Enter age'
    if (!f.country) err.country = 'Select country'
    if (f.phone.replace(/\D/g, '').length < 7) err.phone = 'Enter a phone number with country code'
    if (!f.category) err.category = 'Select a treatment category'
    if (f.condition.trim().length < 3) err.condition = 'Describe the condition'
    if (f.documents.length && !f.consent) err.consent = 'Confirm the patient agreed to share these reports'
    setErrors(err)
    if (Object.keys(err).length) { toast('Some details are missing', { type: 'error', description: Object.values(err)[0] }); window.scrollTo({ top: 0, behavior: 'smooth' }); return }

    const cat = TREATMENT_CATEGORIES.find((c) => c.id === f.category)
    const coordinator = COORDINATORS.find((c) => c.languages.includes(LANGUAGES.find((l) => l.code === f.language)?.name)) ?? COORDINATORS[0]
    const now = new Date().toISOString()
    const patient = {
      id: nextId('patients', 'PT-'), name: f.name.trim(), gender: f.gender, age: Number(f.age), country: f.country, nationality: f.country, city: f.city.trim(),
      language: f.language, phone: f.phone.trim(), whatsapp: f.phone.trim(), email: f.email.trim(), bloodGroup: '', condition: f.condition.trim(), diagnosis: f.diagnosis.trim(),
      category: f.category, treatment: f.treatment.trim() || `${cat.name} — to be assessed`, history: '', medications: [], allergies: 'Not recorded',
      budget: { min: 0, max: f.budgetMax ? Math.round(convert(Number(f.budgetMax), f.budgetCurrency, 'USD')) : 0 }, travelDate: f.travelDate || null,
      companions: Number(f.companions) || 0, special: f.special, notes: f.notes.trim(), documents: f.documents, consent: f.consent,
      source: 'Agent', agentId: s.agent.id, coordinatorId: coordinator.id, hospitalId: null, doctorId: null,
      stage: f.documents.length ? 'Medical Review' : 'Enquiry', status: f.documents.length ? 'Documents Received' : 'New Enquiry', priority: 'Medium',
      createdAt: now.slice(0, 10), lastActivity: now, passport: { number: '—', expiry: null, status: 'Not provided' }, emergencyContact: { name: '', relation: '', phone: '' },
    }
    actions.add('patients', patient)
    actions.logActivity(patient.id, 'Enquiry submitted by agent', `${cat.name} · ${countryName(patient.country)} · ${f.documents.length} documents`, s.agent.name)
    actions.notify({ type: 'enquiry', title: 'New enquiry from an agent', body: `${s.agent.name} referred ${patient.name} (${countryName(patient.country)}) — ${patient.condition}.`, link: `/admin/cases/${patient.id}` })
    setCreated({ patient, coordinator })
    window.scrollTo({ top: 0 })
  }

  if (created) {
    return (
      <div className="mx-auto max-w-xl animate-fade-in">
        <Card className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-mint text-brand-600"><CheckCircle2 size={28} /></span>
          <h1 className="mt-4 text-xl font-bold text-ink-900">Enquiry received</h1>
          <p className="mt-1 text-sm text-ink-500">{created.patient.name} is registered as <b className="tabular text-ink-900">{created.patient.id}</b>.</p>
          <ol className="mt-6 space-y-3 text-start">
            {[
              [`${created.coordinator.name} will contact the patient`, 'Usually within 4 working hours, in their language.'],
              ['Our medical team reviews the reports', created.patient.documents.length ? `${created.patient.documents.length} documents received.` : 'Share reports from the patient page when you have them.'],
              ['You receive hospital options to discuss', 'Track everything under My patients.'],
            ].map(([title, sub], i) => (
              <li key={title} className="flex gap-3 rounded-xl bg-canvas/70 px-4 py-3">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-2xs font-bold text-white">{i + 1}</span>
                <span><span className="block text-[13px] font-semibold text-ink-900">{title}</span><span className="block text-xs text-ink-500">{sub}</span></span>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button variant="secondary" icon={UserPlus} onClick={() => { setCreated(null); setF(blank(money.currency)) }}>Add another</Button>
            <Link to={`/agent/patients/${created.patient.id}`}><Button iconRight={ArrowRight}>View patient</Button></Link>
          </div>
        </Card>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-in">
      <div className="mb-5">
        <h1 className="text-[22px] font-bold text-ink-900 sm:text-2xl">Add patient enquiry</h1>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-ink-500"><Clock size={14} />Takes about 3 minutes. Fields marked * are required.</p>
      </div>
      <form onSubmit={submit}>
        <Card className="space-y-6 !p-5 sm:!p-7">
          <Section n={1} title="Patient">
            <Input label="Full name" required wrapperClassName="sm:col-span-2" value={f.name} onChange={set('name')} error={errors.name} placeholder="As written in the passport" />
            <div>
              <p className="label-base">Gender<span className="ms-0.5 text-rose-600">*</span></p>
              <Segmented value={f.gender} onChange={set('gender')} options={['Male', 'Female']} />
              {errors.gender && <p className="mt-1 text-xs text-rose-600">{errors.gender}</p>}
            </div>
            <Input label="Age" required type="number" min={0} max={120} value={f.age} onChange={set('age')} error={errors.age} />
            <Select label="Country" required placeholder="Select country" options={COUNTRIES.map((c) => ({ value: c.code, label: c.name }))} value={f.country} onChange={set('country')} error={errors.country} />
            <Input label="City" value={f.city} onChange={set('city')} />
            <Input label="Phone / WhatsApp" required value={f.phone} onChange={set('phone')} error={errors.phone} placeholder="+966 5x xxx xxxx" />
            <Input label="Email" type="email" value={f.email} onChange={set('email')} placeholder="Optional" />
            <Select label="Preferred language" options={LANGUAGES.map((l) => ({ value: l.code, label: `${l.name} — ${l.native}` }))} value={f.language} onChange={set('language')} hint="We assign a coordinator who speaks it" />
          </Section>

          <Section n={2} title="Medical need">
            <Select label="Treatment category" required placeholder="Select category" options={TREATMENT_CATEGORIES.map((c) => ({ value: c.id, label: c.name }))} value={f.category} onChange={set('category')} error={errors.category} />
            <Input label="Treatment needed" value={f.treatment} onChange={set('treatment')} placeholder="If known, e.g. Knee replacement" />
            <Textarea label="Medical condition" required wrapperClassName="sm:col-span-2" rows={2} value={f.condition} onChange={set('condition')} error={errors.condition} placeholder="What the patient is suffering from, in simple words" />
            <Textarea label="Diagnosis from local doctor" wrapperClassName="sm:col-span-2" rows={2} value={f.diagnosis} onChange={set('diagnosis')} placeholder="Optional" />
          </Section>

          <Section n={3} title="Budget & travel">
            <div className="grid grid-cols-[100px_1fr] gap-3">
              <Select label="Currency" options={CURRENCIES.map((c) => c.code)} value={f.budgetCurrency} onChange={set('budgetCurrency')} />
              <Input label="Budget up to" type="number" min={0} value={f.budgetMax} onChange={set('budgetMax')} />
            </div>
            <Input label="Preferred travel date" type="date" min={dayOffset(0)} value={f.travelDate} onChange={set('travelDate')} />
            <Input label="Accompanying persons" type="number" min={0} max={6} value={f.companions} onChange={set('companions')} />
            {f.budgetMax && f.budgetCurrency !== money.currency && <p className="self-end text-xs text-ink-500">≈ {money(convert(Number(f.budgetMax), f.budgetCurrency, 'USD'))}</p>}
            <div className="sm:col-span-2">
              <p className="label-base">Special requirements</p>
              <div className="flex flex-wrap gap-2">
                {SPECIAL_REQUIREMENTS.slice(0, 11).map((r) => {
                  const on = f.special.includes(r)
                  return (
                    <button key={r} type="button" aria-pressed={on} onClick={() => set('special')(on ? f.special.filter((x) => x !== r) : [...f.special, r])}
                      className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-medium ring-1 transition', on ? 'bg-mint text-brand-800 ring-brand-300' : 'bg-white text-ink-700 ring-line')}>
                      {on && <Check size={13} strokeWidth={3} />}{r}
                    </button>
                  )
                })}
              </div>
            </div>
            <Textarea label="Notes for the coordinator" wrapperClassName="sm:col-span-2" rows={2} value={f.notes} onChange={set('notes')} />
          </Section>

          <Section n={4} title="Medical reports">
            <div className="sm:col-span-2">
              <FileUpload compact onUploaded={(file) => setF((x) => ({ ...x, documents: [...x.documents, { id: file.id, name: file.name, size: file.size, type: 'Medical report', uploadedAt: file.uploadedAt, by: 'Agent' }] }))} />
              <div className={cn('mt-3 rounded-xl border p-3.5', errors.consent ? 'border-rose-300 bg-rose-50/50' : 'border-line bg-canvas/60')}>
                <Checkbox checked={f.consent} onChange={set('consent')} label="The patient agreed to share these reports with our medical team and partner hospitals" />
                {errors.consent && <p className="mt-1.5 text-xs text-rose-600">{errors.consent}</p>}
              </div>
            </div>
          </Section>
        </Card>
        <div className="sticky bottom-16 z-10 mt-4 flex items-center justify-end gap-3 rounded-2xl bg-canvas/90 py-3 backdrop-blur lg:bottom-0">
          <p className="me-auto hidden text-xs text-ink-500 sm:block">Referred by {s.agent?.name} · {s.agent?.referralCode}</p>
          <Link to="/agent"><Button variant="ghost">Cancel</Button></Link>
          <Button type="submit" size="lg" icon={UserPlus}>Submit enquiry</Button>
        </div>
      </form>
    </div>
  )
}
