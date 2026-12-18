import { useEffect, useState } from 'react'
import { MoreHorizontal, Check } from 'lucide-react'
import { cn } from '@/lib/cn'
import { Button, Card, Dropdown, EmptyState, Input, Modal, Select, Textarea, StatusBadge, useToast } from '@/components/ui'
import { useStore } from '@/store/store'

/** Titled card used for every block inside a case tab. */
export function TabSection({ title, subtitle, action, children, className, padded = true }) {
  return (
    <Card padded={false} className={cn('overflow-hidden', className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pb-3 pt-5">
          <div className="min-w-0">
            {title && <h3 className="text-[15px] font-semibold text-ink-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[13px] text-ink-500">{subtitle}</p>}
          </div>
          {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={cn(padded && 'px-5 pb-5', !title && !action && padded && 'pt-5')}>{children}</div>
    </Card>
  )
}

export const EmptyTab = ({ icon, title, description, action }) => (
  <Card><EmptyState icon={icon} title={title} description={description} action={action} /></Card>
)

/** Compact label/value grid. rows: [[label, value], …] */
export function KV({ rows, cols = 2, className }) {
  return (
    <dl className={cn('grid gap-x-6 gap-y-4', cols === 3 ? 'grid-cols-2 lg:grid-cols-3' : cols === 4 ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2', className)}>
      {rows.filter(Boolean).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-ink-500">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-medium text-ink-900">{v === '' || v == null ? '—' : v}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Status pill that opens a menu to change it. */
export function StatusMenu({ status, options, onChange, size }) {
  return (
    <Dropdown
      width={210}
      trigger={
        <button type="button" className="inline-flex items-center gap-1 rounded-full transition hover:opacity-80" aria-label={`Change status (${status})`}>
          <StatusBadge status={status} size={size} />
        </button>
      }
      items={[{ heading: 'Change status' }, ...options.map((o) => ({ label: o, icon: o === status ? Check : undefined, active: o === status, onClick: () => o !== status && onChange(o) }))]}
    />
  )
}

export const RowMenu = ({ items, label = 'Actions' }) => (
  <Dropdown width={210} trigger={<Button variant="ghost" size="icon-sm" aria-label={label}><MoreHorizontal size={16} /></Button>} items={items} />
)

/**
 * Generic form dialog. fields: [{ name, label, type, options, required, span, placeholder, hint, min, max, step }]
 * onSubmit(values) — return a string to show as an error, or nothing to close.
 */
export function FormModal({ open, onClose, title, subtitle, icon, fields, initial = {}, submitLabel = 'Save', onSubmit, size = 'md' }) {
  const toast = useToast()
  const [values, setValues] = useState({})
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    const v = {}
    fields.forEach((f) => { v[f.name] = initial[f.name] ?? f.default ?? '' })
    setValues(v)
    setErrors({})
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!open) return null
  const submit = () => {
    const e = {}
    fields.forEach((f) => {
      const v = values[f.name]
      if (f.required && (v === '' || v == null)) e[f.name] = `${f.label} is required`
      if (f.type === 'number' && v !== '' && f.min != null && Number(v) < f.min) e[f.name] = `Must be at least ${f.min}`
    })
    setErrors(e)
    if (Object.keys(e).length) return
    const err = onSubmit(values)
    if (typeof err === 'string') { toast(err, { type: 'error' }); return }
    onClose()
  }
  const set = (name, v) => { setValues((x) => ({ ...x, [name]: v })); if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined })) }

  return (
    <Modal open onClose={onClose} title={title} subtitle={subtitle} icon={icon} size={size}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>{submitLabel}</Button></>}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {fields.map((f, i) => {
          const common = { label: f.label, required: f.required, error: errors[f.name], hint: f.hint, wrapperClassName: f.span === 2 || f.type === 'textarea' ? 'sm:col-span-2' : '' }
          const val = values[f.name] ?? ''
          if (f.type === 'heading') return <h4 key={i} className="border-t border-line pt-3 text-sm font-semibold text-ink-900 sm:col-span-2">{f.label}</h4>
          if (f.type === 'select') return <Select key={f.name} {...common} value={val} placeholder={f.placeholder} options={typeof f.options === 'function' ? f.options(values) : f.options} onChange={(e) => set(f.name, e.target.value)} />
          if (f.type === 'textarea') return <Textarea key={f.name} {...common} rows={f.rows ?? 3} value={val} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} />
          return <Input key={f.name} {...common} type={f.type ?? 'text'} value={val} min={f.min} max={f.max} step={f.step} placeholder={f.placeholder} onChange={(e) => set(f.name, e.target.value)} data-autofocus={i === 0 ? true : undefined} />
        })}
      </div>
    </Modal>
  )
}

const selectData = (s) => s.data
/** Every record linked to one patient. */
export function useCaseData(patientId) {
  const d = useStore(selectData)
  const by = (rows) => (rows ?? []).filter((r) => r.patientId === patientId)
  return {
    data: d,
    patient: d.patients.find((p) => p.id === patientId),
    recommendations: by(d.recommendations),
    quotations: by(d.quotations),
    appointments: by(d.appointments),
    travel: d.travel.find((t) => t.patientId === patientId),
    accommodations: by(d.accommodations),
    transports: by(d.transports),
    hospitality: by(d.hospitality),
    admissions: by(d.admissions),
    updates: by(d.treatmentUpdates),
    discharge: d.discharges.find((x) => x.patientId === patientId),
    payments: by(d.payments),
    invoices: by(d.invoices),
    expenses: by(d.expenses),
    commissions: by(d.commissions),
    followUps: by(d.followUps),
    complaints: by(d.complaints),
    feedback: by(d.feedback),
    activities: by(d.activities),
    tasks: by(d.tasks),
    conversation: d.conversations.find((c) => c.kind === 'patient' && c.refId === patientId),
  }
}

export const uid = (prefix) => `${prefix}${Date.now().toString(36).toUpperCase()}`
