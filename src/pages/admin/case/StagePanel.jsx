import { useEffect, useState } from 'react'
import { ArrowRight, Plus, X, Check, Flag } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions } from '@/store/store'
import { useT } from '@/i18n'
import { JOURNEY_STAGES, STAGE_DEFAULT_STATUS, STAGE_STATUSES } from '@/data/reference'
import { formatDate } from '@/lib/dates'
import { Button, Card, JourneyTracker, Modal, Select, StatusBadge, Textarea, useToast } from '@/components/ui'
import { buildJourney } from '@/lib/journey'

const taskObj = (text, i) => ({ id: `t${i}-${text.length}`, text, done: false })

/** Journey tracker + the details of the selected stage (status, date, owner, notes, tasks). */
export function JourneySection({ patient: p }) {
  const t = useT()
  const toast = useToast()
  const meta = p.journeyMeta ?? {}
  const journey = buildJourney(p)
  const [selected, setSelected] = useState(p.stage)
  useEffect(() => { setSelected(p.stage) }, [p.id, p.stage])

  const stage = journey.find((s) => s.name === selected) ?? journey[0]
  const stageMeta = meta[stage.name] ?? {}
  const tasks = stageMeta.tasks ?? stage.pending.map(taskObj)
  const [notes, setNotes] = useState(stageMeta.notes ?? stage.notes)
  const [newTask, setNewTask] = useState('')
  useEffect(() => { setNotes(stageMeta.notes ?? stage.notes); setNewTask('') }, [stage.name, p.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveMeta = (patch) =>
    actions.update('patients', p.id, (x) => ({ journeyMeta: { ...(x.journeyMeta ?? {}), [stage.name]: { ...((x.journeyMeta ?? {})[stage.name] ?? {}), ...patch } } }))

  const toggleTask = (id) => saveMeta({ tasks: tasks.map((tk) => (tk.id === id ? { ...tk, done: !tk.done } : tk)) })
  const addTask = () => {
    if (!newTask.trim()) return
    saveMeta({ tasks: [...tasks, { id: `t${Date.now()}`, text: newTask.trim(), done: false }] })
    setNewTask('')
  }
  const removeTask = (id) => saveMeta({ tasks: tasks.filter((tk) => tk.id !== id) })
  const saveNotes = () => { saveMeta({ notes }); actions.logActivity(p.id, `Stage note — ${stage.name}`, notes); toast('Stage note saved') }

  const idx = JOURNEY_STAGES.indexOf(p.stage)
  const next = JOURNEY_STAGES[idx + 1]
  const advance = () => {
    const status = STAGE_DEFAULT_STATUS[next]
    actions.update('patients', p.id, { stage: next, status, lastActivity: new Date().toISOString() })
    actions.logActivity(p.id, 'Stage advanced', `${p.stage} → ${next} · ${status}`)
    toast(`Moved to ${t(`journey.${next}`)}`, { description: status })
  }
  const openTasks = tasks.filter((tk) => !tk.done).length

  return (
    <Card padded={false}>
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="text-[15px] font-semibold text-ink-900">Patient journey</h2>
          <p className="text-[13px] text-ink-500">Stage {idx + 1} of 14 · click a stage to see its details</p>
        </div>
        {next && (
          <Button size="sm" iconRight={ArrowRight} onClick={advance} disabled={selected !== p.stage}>
            Move to {t(`journey.${next}`)}
          </Button>
        )}
      </div>
      <div className="px-5 py-5">
        <JourneyTracker stages={journey} selected={stage.name} onSelect={setSelected} t={t} />
      </div>
      <div className="grid grid-cols-1 gap-5 border-t border-line bg-canvas/40 p-5 lg:grid-cols-[1fr_1.2fr_1.2fr]">
        <div className="space-y-3">
          <p className="text-sm font-semibold text-ink-900">{t(`journey.${stage.name}`)}</p>
          <dl className="space-y-2.5 text-[13px]">
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Status</dt><dd><StatusBadge size="sm" status={stage.status === 'done' ? 'Completed' : stage.status === 'current' ? p.status : 'Pending'} /></dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Date</dt><dd className="font-medium text-ink-900">{stage.date ? formatDate(stage.date) : 'Not started'}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Assigned to</dt><dd className="text-end font-medium text-ink-900">{stage.owner}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-ink-500">Open tasks</dt><dd className="font-medium text-ink-900">{openTasks}</dd></div>
          </dl>
        </div>
        <div>
          <Textarea label="Stage notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={stage.status === 'upcoming' ? 'Plan ahead for this stage…' : 'What happened at this stage'} />
          {notes !== (stageMeta.notes ?? stage.notes) && (
            <div className="mt-2 flex justify-end gap-2">
              <Button size="xs" variant="ghost" onClick={() => setNotes(stageMeta.notes ?? stage.notes)}>Discard</Button>
              <Button size="xs" onClick={saveNotes}>Save note</Button>
            </div>
          )}
        </div>
        <div>
          <p className="label-base">Pending tasks</p>
          <ul className="space-y-1.5">
            {tasks.length === 0 && <li className="rounded-lg bg-white px-3 py-2 text-[13px] text-ink-500 ring-1 ring-line">No tasks for this stage.</li>}
            {tasks.map((tk) => (
              <li key={tk.id} className="group flex items-center gap-2.5 rounded-lg bg-white px-3 py-2 ring-1 ring-line">
                <button
                  type="button"
                  onClick={() => toggleTask(tk.id)}
                  className={cn('grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[6px] border transition', tk.done ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 hover:border-brand-500')}
                  aria-label={tk.done ? `Mark "${tk.text}" as not done` : `Mark "${tk.text}" as done`}
                >
                  {tk.done && <Check size={12} strokeWidth={3} />}
                </button>
                <span className={cn('flex-1 text-[13px]', tk.done ? 'text-ink-400 line-through' : 'text-ink-900')}>{tk.text}</span>
                <button type="button" onClick={() => removeTask(tk.id)} className="text-ink-300 opacity-0 transition hover:text-rose-600 group-hover:opacity-100" aria-label={`Remove ${tk.text}`}>
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <input
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && addTask()}
              placeholder="Add a task and press Enter"
              className="input-base h-9 py-1.5 text-[13px]"
            />
            <Button size="sm" variant="secondary" icon={Plus} onClick={addTask} aria-label="Add task" />
          </div>
        </div>
      </div>
    </Card>
  )
}

/** Change stage + status with a note (used from the header status badge). */
export function UpdateStatusModal({ patient: p, open, onClose }) {
  const t = useT()
  const toast = useToast()
  const [stage, setStage] = useState(p.stage)
  const [status, setStatus] = useState(p.status)
  const [note, setNote] = useState('')
  useEffect(() => { if (open) { setStage(p.stage); setStatus(p.status); setNote('') } }, [open, p.stage, p.status])
  if (!open) return null
  const options = STAGE_STATUSES[stage] ?? []
  const save = () => {
    actions.update('patients', p.id, { stage, status, lastActivity: new Date().toISOString() })
    actions.logActivity(p.id, 'Status updated', `${p.stage} · ${p.status} → ${stage} · ${status}${note ? ` — ${note}` : ''}`)
    toast('Case status updated', { description: `${t(`journey.${stage}`)} · ${status}` })
    onClose()
  }
  return (
    <Modal open onClose={onClose} title="Update case status" subtitle={`${p.name} · ${p.id}`} icon={Flag}
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save}>Update status</Button></>}>
      <div className="space-y-4">
        <Select label="Journey stage" value={stage} onChange={(e) => { setStage(e.target.value); setStatus(STAGE_DEFAULT_STATUS[e.target.value]) }}
          options={JOURNEY_STAGES.map((s, i) => ({ value: s, label: `${i + 1}. ${t(`journey.${s}`)}` }))} />
        <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)} options={options.includes(status) ? options : [status, ...options]} />
        <Textarea label="Note (optional)" rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why the status changed — appears in the activity timeline" />
      </div>
    </Modal>
  )
}
