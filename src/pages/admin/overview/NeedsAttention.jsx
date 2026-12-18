import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, ShieldCheck, ChevronRight, RotateCcw } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, getState } from '@/store/store'
import { useMoney } from '@/i18n'
import { Badge, Card, EmptyState, useToast } from '@/components/ui'

const SEVERITY = {
  Urgent: { bar: 'bg-rose-500', text: 'text-rose-700' },
  High: { bar: 'bg-amber-500', text: 'text-amber-700' },
  Medium: { bar: 'bg-sky-500', text: 'text-sky-700' },
  Low: { bar: 'bg-ink-300', text: 'text-ink-500' },
}

/** Urgent items across the business. "Done" hides an item for this demo session's data. */
export function NeedsAttention({ alerts }) {
  const toast = useToast()
  const money = useMoney()
  const [showAll, setShowAll] = useState(false)
  const shown = showAll ? alerts : alerts.slice(0, 7)
  const urgent = alerts.filter((a) => a.severity === 'Urgent' || a.severity === 'High').length

  const dismiss = (a) => {
    const current = getState().data.dismissedAlerts ?? []
    actions.replace('dismissedAlerts', [...current, a.id])
    toast('Marked as handled', { description: a.title })
  }

  return (
    <Card className="flex flex-col !p-0">
      <div className="flex items-start justify-between gap-3 px-5 pb-4 pt-5">
        <div>
          <h3 className="text-[15px] font-semibold text-ink-900">Needs attention</h3>
          <p className="text-[13px] text-ink-500">{alerts.length ? `${urgent} high priority of ${alerts.length}` : 'All clear'}</p>
        </div>
        {alerts.length > 0 && <Badge tone="danger">{alerts.length}</Badge>}
      </div>

      {alerts.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="Nothing needs attention"
          description="Urgent enquiries, overdue follow-ups and pending confirmations show up here."
          action={
            (getState().data.dismissedAlerts ?? []).length > 0 && (
              <button className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand-700 hover:underline" onClick={() => actions.replace('dismissedAlerts', [])}>
                <RotateCcw size={14} /> Show handled items again
              </button>
            )
          }
        />
      ) : (
        <ul className="flex-1 border-t border-line">
          {shown.map((a) => {
            const s = SEVERITY[a.severity]
            return (
              <li key={a.id} className="group relative flex items-start gap-3 border-b border-line/70 py-3 pe-3 ps-5 last:border-0">
                <span className={cn('absolute inset-y-3 start-0 w-[3px] rounded-e-full', s.bar)} aria-hidden />
                <Link to={a.link} className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-snug text-ink-900 group-hover:text-brand-700">{a.title}</p>
                  <p className="mt-0.5 truncate text-xs text-ink-500">
                    <span className={cn('font-medium', s.text)}>{a.severity}</span> · {a.meta}
                    {a.amount != null && ` · ${money(a.amount)}`}
                  </p>
                </Link>
                <div className="flex shrink-0 items-center">
                  <button
                    onClick={() => dismiss(a)}
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 hover:bg-mint hover:text-brand-700"
                    aria-label={`Mark handled: ${a.title}`}
                    title="Mark as handled"
                  >
                    <Check size={16} />
                  </button>
                  <Link to={a.link} className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 hover:bg-canvas hover:text-ink-900" aria-label="Open">
                    <ChevronRight size={16} className="rtl:rotate-180" />
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {alerts.length > 7 && (
        <button onClick={() => setShowAll((s) => !s)} className="border-t border-line py-3 text-[13px] font-semibold text-brand-700 hover:bg-mint-soft">
          {showAll ? 'Show fewer' : `Show all ${alerts.length}`}
        </button>
      )}
    </Card>
  )
}
