import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Plus, KanbanSquare, List, CalendarDays, Phone, MessageCircle, Mail, Video, Bell, ArrowRightLeft, CheckCircle2, FolderHeart, PhoneCall, Activity, Pencil,
} from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { STAFF, COORDINATORS, PRIORITIES } from '@/data/reference'
import { FOLLOWUP_STAGES, CONTACT_METHODS } from '@/data'
import { diffDays, formatDate, formatDateTime, formatTime, relativeDay, dayOffset } from '@/lib/dates'
import {
  Avatar, Badge, Button, Calendar, DataTable, Drawer, Dropdown, EmptyState, Kanban, PageHeader, PriorityBadge, SearchInput, Segmented, Select, StatusBadge, Timeline, useToast,
} from '@/components/ui'
import { FormModal } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from '../clinical/shared'

const METHOD_ICON = { 'Phone call': Phone, WhatsApp: MessageCircle, Email: Mail, 'Video call': Video, 'Platform message': MessageCircle }
const STAGE_DOT = ['bg-gold-500', 'bg-amber-500', 'bg-sky-500', 'bg-violet-500', 'bg-rose-400', 'bg-brand-400', 'bg-brand-600']
const isOverdue = (f) => f.stage !== 'Completed' && f.nextDate && diffDays(f.nextDate) < 0
const isToday = (f) => f.stage !== 'Completed' && (diffDays(f.date) === 0 || (f.nextDate && diffDays(f.nextDate) === 0))
const REMINDERS = [{ value: '15', label: '15 minutes before' }, { value: '60', label: '1 hour before' }, { value: '1440', label: '1 day before' }, { value: '0', label: 'No reminder' }]

export default function FollowUps() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [view, setView] = useState('board')
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [coordinator, setCoordinator] = useState('')
  const [priority, setPriority] = useState('')
  const [method, setMethod] = useState('')
  const [openId, setOpenId] = useState(null)
  const [form, setForm] = useState({ open: false, record: null })
  const [outcomeFor, setOutcomeFor] = useState(null)
  const P = (id) => d.patients.find((p) => p.id === id)

  const rows = useMemo(() => d.followUps.filter((f) => {
    const p = P(f.patientId)
    return (filter === 'all' || (filter === 'today' && isToday(f)) || (filter === 'overdue' && isOverdue(f)) || (filter === 'upcoming' && f.stage !== 'Completed' && diffDays(f.date) > 0) || (filter === 'completed' && f.stage === 'Completed') || (filter === 'high' && f.stage !== 'Completed' && ['High', 'Urgent'].includes(f.priority))) &&
      (!coordinator || f.coordinatorId === coordinator) && (!priority || f.priority === priority) && (!method || f.method === method) &&
      (!q || [p?.name, f.purpose, f.notes].some((v) => v?.toLowerCase().includes(q.toLowerCase())))
  }), [d, filter, coordinator, priority, method, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const move = (id, stage) => {
    const f = d.followUps.find((x) => x.id === id)
    actions.update('followUps', id, { stage, ...(stage === 'Completed' && !f.outcome ? { outcome: 'Completed' } : {}) })
    actions.logActivity(f.patientId, 'Follow-up moved', `${f.purpose} → ${stage}`)
    toast(`Moved to ${stage}`)
  }

  const save = (v) => {
    const p = P(v.patientId)
    const record = {
      patientId: v.patientId, agentId: p?.agentId ?? null, coordinatorId: v.coordinatorId, date: `${v.date}T${v.time}:00`, method: v.method, purpose: v.purpose.trim(),
      notes: v.notes, priority: v.priority, nextDate: v.nextDate || v.date, reminderMinutes: Number(v.reminder), reminderSent: v.reminder === '0',
    }
    if (form.record) {
      actions.update('followUps', form.record.id, { ...record, overdueAlerted: false, reminderSent: v.reminder === '0' ? true : form.record.date !== record.date ? false : form.record.reminderSent })
      toast('Follow-up updated')
    } else {
      actions.add('followUps', { id: nextId('followUps', 'FU-'), ...record, outcome: '', stage: 'Follow-up Scheduled' })
      actions.logActivity(v.patientId, 'Follow-up scheduled', `${v.method} · ${v.date} ${v.time} — ${record.purpose}`)
      toast('Follow-up scheduled', { description: Number(v.reminder) ? `Reminder ${REMINDERS.find((r) => r.value === v.reminder)?.label}` : undefined })
    }
    return undefined
  }

  const logOutcome = (v) => {
    const f = outcomeFor
    const done = v.result === 'complete'
    actions.update('followUps', f.id, {
      outcome: v.outcome, notes: [f.notes, v.notes].filter(Boolean).join(' · '), stage: done ? 'Completed' : v.stage,
      ...(done ? {} : { date: `${v.nextDate}T${v.time}:00`, nextDate: v.nextDate, reminderSent: false, overdueAlerted: false }),
    })
    actions.logActivity(f.patientId, 'Follow-up logged', `${f.method} — ${v.outcome}${v.notes ? `: ${v.notes}` : ''}`)
    toast(done ? 'Follow-up completed' : `Next follow-up ${formatDate(v.nextDate)}`, { type: done ? 'success' : 'info' })
    return undefined
  }

  const card = (f) => {
    const p = P(f.patientId)
    const Icon = METHOD_ICON[f.method] ?? Phone
    return (
      <div role="button" tabIndex={0} onClick={() => setOpenId(f.id)} onKeyDown={(e) => e.key === 'Enter' && setOpenId(f.id)}
        className={cn('rounded-xl border bg-white p-3 shadow-card transition hover:border-brand-300', isOverdue(f) ? 'border-rose-200' : 'border-line')}>
        <div className="flex items-center justify-between gap-2">
          <PriorityBadge priority={f.priority} />
          <span className={cn('text-2xs font-semibold', isOverdue(f) ? 'text-rose-700' : 'text-ink-500')}>{isOverdue(f) ? 'Overdue' : relativeDay(f.date)}</span>
        </div>
        <p className="mt-2 text-[13px] font-semibold leading-snug text-ink-900">{f.purpose}</p>
        <div className="mt-2.5 flex items-center gap-2">
          <Avatar name={p?.name} size="xs" /><span className="min-w-0 flex-1 truncate text-xs text-ink-700">{p?.name}</span>
          <Icon size={13} className="shrink-0 text-ink-400" />
          <span onClick={(e) => e.stopPropagation()}>
            <Dropdown width={210} trigger={<button type="button" className="grid h-6 w-6 place-items-center rounded-md text-ink-400 hover:bg-canvas hover:text-ink-700" aria-label="Move card"><ArrowRightLeft size={13} /></button>}
              items={[{ heading: 'Move to' }, ...FOLLOWUP_STAGES.filter((s) => s !== f.stage).map((s) => ({ label: s, onClick: () => move(f.id, s) }))]} />
          </span>
        </div>
      </div>
    )
  }

  const columns = [
    { key: 'date', header: 'When', sortable: true, render: (f) => <div className="whitespace-nowrap"><p className={cn('text-[13px] font-semibold', isOverdue(f) ? 'text-rose-700' : 'text-ink-900')}>{isOverdue(f) ? 'Overdue' : relativeDay(f.date)}</p><p className="text-2xs text-ink-500">{formatDateTime(f.date)}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (f) => P(f.patientId)?.name, minWidth: 190, render: (f) => <PatientCell patient={P(f.patientId)} tab="follow-ups" /> },
    { key: 'purpose', header: 'Purpose', render: (f) => <div className="max-w-[260px]"><p className="truncate font-medium text-ink-900" title={f.purpose}>{f.purpose}</p><p className="truncate text-xs text-ink-500">{f.method}{f.outcome ? ` · ${f.outcome}` : ''}</p></div> },
    { key: 'team', header: 'Coordinator / agent', render: (f) => <div className="whitespace-nowrap text-[13px]"><p className="text-ink-900">{STAFF.find((s) => s.id === f.coordinatorId)?.name}</p><p className="text-2xs text-ink-500">{d.agents.find((a) => a.id === f.agentId)?.name ?? 'Direct'}</p></div> },
    { key: 'priority', header: 'Priority', sortable: true, sortValue: (f) => PRIORITIES.indexOf(f.priority), render: (f) => <PriorityBadge priority={f.priority} /> },
    { key: 'stage', header: 'Stage', sortable: true, render: (f) => <StatusBadge size="sm" status={f.stage} /> },
  ]

  const stats = [
    { key: 'today', label: 'Due today', value: d.followUps.filter(isToday).length, dot: 'bg-gold-500' },
    { key: 'overdue', label: 'Overdue', value: d.followUps.filter(isOverdue).length, dot: 'bg-rose-500', tone: 'rose' },
    { key: 'upcoming', label: 'Upcoming', value: d.followUps.filter((f) => f.stage !== 'Completed' && diffDays(f.date) > 0).length, dot: 'bg-sky-500' },
    { key: 'completed', label: 'Completed', value: d.followUps.filter((f) => f.stage === 'Completed').length, dot: 'bg-brand-500' },
    { key: 'high', label: 'High priority', value: d.followUps.filter((f) => f.stage !== 'Completed' && ['High', 'Urgent'].includes(f.priority)).length, dot: 'bg-amber-500', tone: 'gold' },
  ]

  const open = d.followUps.find((f) => f.id === openId)
  const history = open ? [
    ...d.followUps.filter((f) => f.patientId === open.patientId).map((f) => ({ id: f.id, title: `${f.method} — ${f.purpose}`, description: [f.outcome && `Outcome: ${f.outcome}`, f.notes].filter(Boolean).join(' · '), time: f.date, by: STAFF.find((s) => s.id === f.coordinatorId)?.name, icon: METHOD_ICON[f.method] ?? Phone, tone: f.stage === 'Completed' ? 'brand' : 'gold' })),
    ...d.activities.filter((a) => a.patientId === open.patientId && !/Follow-up/.test(a.action)).slice(0, 6).map((a) => ({ id: a.id, title: a.action, description: a.detail, time: a.time, by: a.by, icon: Activity, tone: 'neutral' })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time)) : []

  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.followUps')} description="Every call and message to patients, with outcomes and the next step. Reminders pop up while you work." actions={<Button icon={Plus} onClick={() => setForm({ open: true, record: null })}>New follow-up</Button>} />
      <StatStrip items={stats} active={filter} onPick={setFilter} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SearchInput value={q} onChange={setQ} placeholder="Search patient, purpose…" className="w-full sm:w-64" />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-44" value={coordinator} onChange={(e) => setCoordinator(e.target.value)} placeholder="All coordinators" options={COORDINATORS.map((c) => ({ value: c.id, label: c.name }))} />
        <Select size="sm" wrapperClassName="w-[calc(50%-4px)] sm:w-36" value={priority} onChange={(e) => setPriority(e.target.value)} placeholder="Any priority" options={PRIORITIES} />
        <Select size="sm" wrapperClassName="w-full sm:w-40" value={method} onChange={(e) => setMethod(e.target.value)} placeholder="Any channel" options={CONTACT_METHODS} />
        {filter !== 'all' && <Button size="sm" variant="ghost" onClick={() => setFilter('all')}>Show all</Button>}
        <Segmented className="ms-auto" value={view} onChange={setView} options={[{ value: 'board', label: 'Board', icon: KanbanSquare }, { value: 'list', label: 'List', icon: List }, { value: 'calendar', label: 'Calendar', icon: CalendarDays }]} />
      </div>

      {view === 'board' && (
        <Kanban className="-mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8" columns={FOLLOWUP_STAGES.map((s, i) => ({ id: s, title: s, dot: STAGE_DOT[i] }))} items={rows} onMove={move} renderCard={card} />
      )}
      {view === 'list' && <DataTable rows={rows} columns={columns} pageSize={10} dense initialSort={{ key: 'date', dir: 'asc' }} onRowClick={(f) => setOpenId(f.id)} empty={<EmptyState icon={PhoneCall} title="No follow-ups here" />} />}
      {view === 'calendar' && (
        <Calendar events={rows.map((f) => ({ id: f.id, date: f.date, title: `${formatTime(f.date)} ${P(f.patientId)?.name.split(' ')[0]} · ${f.method}`, tone: f.stage === 'Completed' ? 'neutral' : isOverdue(f) ? 'rose' : ['High', 'Urgent'].includes(f.priority) ? 'gold' : 'brand' }))} onEventClick={(e) => setOpenId(e.id)} />
      )}

      {/* Record drawer */}
      <Drawer open={!!open} onClose={() => setOpenId(null)} width="lg" title={open?.purpose} subtitle={open && `${P(open.patientId)?.name} · ${open.id}`}
        footer={open && (
          <div className="flex w-full flex-wrap gap-2">
            <Link to={`/admin/cases/${open.patientId}?tab=follow-ups`}><Button variant="ghost" icon={FolderHeart}>Open case</Button></Link>
            <span className="flex-1" />
            <Button variant="secondary" icon={Pencil} onClick={() => { setForm({ open: true, record: open }); setOpenId(null) }}>Edit</Button>
            {open.stage !== 'Completed' && <Button icon={CheckCircle2} onClick={() => { setOutcomeFor(open); setOpenId(null) }}>Log outcome</Button>}
          </div>
        )}>
        {open && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={open.stage} /><PriorityBadge priority={open.priority} />{isOverdue(open) && <Badge tone="danger">Overdue</Badge>}{open.reminderMinutes > 0 && <Badge><Bell size={11} className="me-1 inline" />{REMINDERS.find((r) => Number(r.value) === open.reminderMinutes)?.label}</Badge>}</div>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              {[['Patient', P(open.patientId)?.name], ['Date', formatDateTime(open.date)], ['Contact method', open.method], ['Next follow-up', open.nextDate ? formatDate(open.nextDate) : '—'], ['Coordinator', STAFF.find((s) => s.id === open.coordinatorId)?.name], ['Agent', d.agents.find((a) => a.id === open.agentId)?.name ?? 'Direct patient'], ['Outcome', open.outcome || 'Not logged yet'], ['Phone', P(open.patientId)?.phone]].map(([k, v]) => (
                <div key={k}><dt className="text-xs text-ink-500">{k}</dt><dd className="font-medium text-ink-900">{v}</dd></div>
              ))}
            </dl>
            {open.notes && <p className="rounded-xl bg-canvas p-3 text-[13px] text-ink-700">{open.notes}</p>}
            <div className="flex gap-2">
              <a href={`tel:${P(open.patientId)?.phone}`}><Button size="sm" variant="secondary" icon={Phone}>Call</Button></a>
              <a href={`https://wa.me/${P(open.patientId)?.phone.replace(/\D/g, '')}`} target="_blank" rel="noreferrer"><Button size="sm" variant="soft" icon={MessageCircle}>WhatsApp</Button></a>
            </div>
            <div><h3 className="mb-3 text-sm font-semibold text-ink-900">Communication history</h3><Timeline items={history} /></div>
          </div>
        )}
      </Drawer>

      <FormModal open={form.open} onClose={() => setForm({ open: false, record: null })} title={form.record ? 'Edit follow-up' : 'New follow-up'} icon={PhoneCall} submitLabel={form.record ? 'Save changes' : 'Schedule'} size="lg"
        initial={form.record ? { ...form.record, date: form.record.date.slice(0, 10), time: form.record.date.slice(11, 16), reminder: String(form.record.reminderMinutes ?? 30), nextDate: form.record.nextDate ?? '' } : { date: dayOffset(1), time: '11:00', method: 'WhatsApp', priority: 'Medium', coordinatorId: 'ST-01', reminder: '60' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients) },
          { name: 'purpose', label: 'Purpose', required: true, span: 2, placeholder: 'e.g. Confirm passport photo received' },
          { name: 'date', label: 'Date', type: 'date', required: true }, { name: 'time', label: 'Time', type: 'time', required: true },
          { name: 'method', label: 'Contact method', type: 'select', options: CONTACT_METHODS }, { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES },
          { name: 'coordinatorId', label: 'Coordinator', type: 'select', options: COORDINATORS.map((c) => ({ value: c.id, label: c.name })) },
          { name: 'reminder', label: 'Reminder', type: 'select', options: REMINDERS },
          { name: 'nextDate', label: 'Next follow-up date', type: 'date', hint: 'Defaults to the follow-up date' },
          { name: 'notes', label: 'Notes', type: 'textarea' },
        ]}
        onSubmit={save} />

      <FormModal open={!!outcomeFor} onClose={() => setOutcomeFor(null)} title="Log follow-up outcome" subtitle={outcomeFor ? `${P(outcomeFor.patientId)?.name} · ${outcomeFor.purpose}` : ''} icon={CheckCircle2} submitLabel="Save outcome"
        initial={{ result: 'complete', outcome: 'Spoke with patient', stage: 'Follow-up Scheduled', nextDate: dayOffset(2), time: '11:00' }}
        fields={[
          { name: 'outcome', label: 'Outcome', type: 'select', options: ['Spoke with patient', 'Spoke with family', 'No answer', 'Left WhatsApp message', 'Issue escalated', 'Waiting for documents'] },
          { name: 'result', label: 'Next step', type: 'select', options: [{ value: 'complete', label: 'Done — no further follow-up' }, { value: 'again', label: 'Follow up again' }] },
          { name: 'notes', label: 'What was discussed', type: 'textarea' },
          { name: 'stage', label: 'Move card to', type: 'select', options: FOLLOWUP_STAGES.filter((s) => s !== 'Completed'), hint: 'Used when following up again' },
          { name: 'nextDate', label: 'Next follow-up date', type: 'date' }, { name: 'time', label: 'Time', type: 'time' },
        ]}
        onSubmit={logOutcome} />
    </div>
  )
}

