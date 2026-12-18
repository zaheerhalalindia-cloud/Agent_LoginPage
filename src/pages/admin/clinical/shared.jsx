import { Link } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { useStore } from '@/store/store'
import { countryName } from '@/data/reference'
import { Avatar } from '@/components/ui'

const selectData = (s) => s.data
export const useData = () => useStore(selectData)

/** Row of compact figures at the top of a workflow screen. Each can act as a filter. */
export function StatStrip({ items, active, onPick, className }) {
  return (
    <div className={cn('mb-5 grid grid-cols-2 gap-3', items.length === 5 ? 'sm:grid-cols-3 lg:grid-cols-5' : 'sm:grid-cols-4', className)}>
      {items.map((s) => {
        const on = active != null && active === s.key
        const Tag = onPick ? 'button' : 'div'
        return (
          <Tag key={s.label} type={onPick ? 'button' : undefined} onClick={onPick ? () => onPick(on ? 'all' : s.key) : undefined}
            className={cn('flex flex-col items-start justify-start rounded-2xl border bg-white px-4 py-3.5 text-start shadow-card transition', on ? 'border-brand-500 ring-2 ring-brand-100' : 'border-line/80', onPick && 'hover:border-brand-300')}>
            <p className="flex items-center gap-1.5 text-xs font-medium text-ink-500">
              {s.dot && <span className={cn('h-2 w-2 rounded-full', s.dot)} />}{s.label}
            </p>
            <p className={cn('tabular mt-1 text-2xl font-bold', s.tone === 'rose' ? 'text-rose-700' : s.tone === 'gold' ? 'text-gold-700' : 'text-ink-900')}>{s.value}</p>
            {s.hint && <p className="mt-0.5 max-w-full truncate text-2xs text-ink-400">{s.hint}</p>}
          </Tag>
        )
      })}
    </div>
  )
}

/** Patient name + id/country, linking to the case (optionally a specific tab). */
export function PatientCell({ patient, tab, sub }) {
  if (!patient) return <span className="text-ink-400">Unknown patient</span>
  return (
    <Link to={`/admin/cases/${patient.id}${tab ? `?tab=${tab}` : ''}`} onClick={(e) => e.stopPropagation()} className="group flex min-w-0 items-center gap-3">
      <Avatar name={patient.name} size="sm" />
      <span className="min-w-0">
        <span className="block truncate font-semibold text-ink-900 group-hover:text-brand-700">{patient.name}</span>
        <span className="block truncate text-xs text-ink-500">{sub ?? `${patient.id} · ${countryName(patient.country)}`}</span>
      </span>
    </Link>
  )
}

/** Options list for a patient picker inside FormModal. */
export const patientOptions = (patients, filter = () => true) =>
  patients.filter(filter).map((p) => ({ value: p.id, label: `${p.name} — ${p.id} · ${p.stage}` }))
