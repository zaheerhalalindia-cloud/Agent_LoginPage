import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Building2, Stethoscope, Users, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/cn'
import { useStore, actions } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { TREATMENT_CATEGORIES } from '@/data/reference'
import { CATEGORY_TOTALS } from '@/data/analytics'
import { DURATION_BY_CATEGORY, coverStyle, hospitalInitials } from '@/lib/hospitals'
import { Badge, Button, Card, PageHeader, SearchInput, useToast } from '@/components/ui'
import { FormModal } from '../case/kit'

const selectData = (s) => s.data

/** Treatment categories with the hospitals, departments and doctors behind each one. */
export default function Departments() {
  const t = useT()
  const money = useMoney()
  const toast = useToast()
  const d = useStore(selectData)
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(TREATMENT_CATEGORIES[0].id)
  const [addFor, setAddFor] = useState(null)

  const cats = useMemo(() => TREATMENT_CATEGORIES.map((c) => {
    const hospitals = d.hospitals.filter((h) => h.specialties.includes(c.id))
    const doctors = d.doctors.filter((x) => x.specialty === c.id)
    const ranges = hospitals.flatMap((h) => Object.values(h.costRanges ?? {}))
    return {
      ...c, hospitals, doctors,
      active: d.patients.filter((p) => p.category === c.id && p.stage !== 'Completed').length,
      volume: CATEGORY_TOTALS.find((x) => x.id === c.id)?.patients ?? 0,
      from: ranges.length ? Math.min(...ranges.map((r) => r[0])) : null,
    }
  }).filter((c) => !q || c.name.toLowerCase().includes(q.toLowerCase()) || c.hospitals.some((h) => h.departments.some((dep) => dep.toLowerCase().includes(q.toLowerCase())))), [d, q])

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.departments')} description={`${TREATMENT_CATEGORIES.length} treatment categories · ${d.hospitals.reduce((s, h) => s + h.departments.length, 0)} departments across partner hospitals`} />
      <SearchInput value={q} onChange={setQ} placeholder="Search category or department…" className="mb-4 w-full sm:w-80" />
      <div className="space-y-3">
        {cats.map((c) => {
          const isOpen = open === c.id
          return (
            <Card key={c.id} padded={false} className="overflow-hidden">
              <button type="button" onClick={() => setOpen(isOpen ? null : c.id)} className="flex w-full flex-wrap items-center gap-4 px-5 py-4 text-start hover:bg-canvas/50" aria-expanded={isOpen}>
                <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ background: c.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink-900">{c.name}</span>
                  <span className="block text-xs text-ink-500">{c.hospitals.length} hospitals · {c.doctors.length} doctors · typical stay {DURATION_BY_CATEGORY[c.id]}</span>
                </span>
                <span className="hidden text-end sm:block"><span className="tabular block text-sm font-bold text-ink-900">{c.volume}</span><span className="text-2xs text-ink-500">patients, 12 mo</span></span>
                <span className="hidden text-end sm:block"><span className="tabular block text-sm font-bold text-ink-900">{c.active}</span><span className="text-2xs text-ink-500">open cases</span></span>
                <span className="hidden text-end md:block"><span className="tabular block text-sm font-bold text-ink-900">{c.from ? money(c.from, { compact: true }) : '—'}</span><span className="text-2xs text-ink-500">from</span></span>
                <ChevronDown size={18} className={cn('text-ink-400 transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="border-t border-line bg-canvas/40 p-5">
                  {c.hospitals.length === 0 ? <p className="text-[13px] text-ink-500">No partner hospital offers this yet.</p> : (
                    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                      {c.hospitals.map((h) => {
                        const docs = c.doctors.filter((x) => x.hospitalId === h.id)
                        return (
                          <div key={h.id} className="rounded-2xl border border-line bg-white p-4">
                            <div className="flex items-center gap-3">
                              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-xs font-bold text-white" style={coverStyle(h.hue)}>{hospitalInitials(h.name)}</span>
                              <Link to={`/admin/hospitals/${h.id}?tab=departments`} className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-ink-900 hover:text-brand-700">{h.name}</Link>
                              <Button size="xs" variant="ghost" icon={Plus} onClick={() => setAddFor(h)}>Department</Button>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-1.5">{h.departments.map((dep) => <Badge key={dep} size="sm">{dep}</Badge>)}</div>
                            <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-xs text-ink-500">
                              <span className="inline-flex items-center gap-1"><Stethoscope size={12} />{docs.map((x) => x.name.replace('Dr. ', '')).join(', ') || 'No doctor listed'}</span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                  <p className="mt-4 flex items-center gap-4 text-xs text-ink-500">
                    <span className="inline-flex items-center gap-1"><Building2 size={13} />{c.hospitals.filter((h) => h.status === 'Active').length} active hospitals</span>
                    <span className="inline-flex items-center gap-1"><Users size={13} />{c.active} patients in progress</span>
                  </p>
                </div>
              )}
            </Card>
          )
        })}
      </div>
      <FormModal open={!!addFor} onClose={() => setAddFor(null)} title="Add department" subtitle={addFor?.name} icon={Building2} submitLabel="Add department"
        fields={[{ name: 'name', label: 'Department name', required: true, span: 2 }]}
        onSubmit={(v) => {
          if (addFor.departments.includes(v.name.trim())) return 'This department already exists'
          actions.update('hospitals', addFor.id, { departments: [...addFor.departments, v.name.trim()] })
          toast('Department added', { description: `${v.name.trim()} · ${addFor.name}` })
          return undefined
        }} />
    </div>
  )
}
