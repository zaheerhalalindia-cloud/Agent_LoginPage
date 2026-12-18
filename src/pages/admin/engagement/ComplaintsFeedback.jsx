import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, MessageSquareWarning, Star, Send, ThumbsUp, FolderHeart, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/cn'
import { actions, nextId } from '@/store/store'
import { useT } from '@/i18n'
import { STAFF, PRIORITIES, JOURNEY_STAGES } from '@/data/reference'
import { diffDays, formatDate, timeAgo, dayOffset } from '@/lib/dates'
import { Avatar, Badge, Button, Card, DataTable, Drawer, EmptyState, PageHeader, PillTabs, PriorityBadge, SearchInput, Select, StatusBadge, Textarea, useToast } from '@/components/ui'
import { FormModal, StatusMenu } from '../case/kit'
import { StatStrip, PatientCell, useData, patientOptions } from '../clinical/shared'

const CATEGORIES = ['Hospitality', 'Accommodation', 'Transport', 'Hospital care', 'Billing', 'Coordinator', 'Other']

/* ============================== Complaints ============================== */
export function Complaints() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [tab, setTab] = useState('open')
  const [q, setQ] = useState('')
  const [openId, setOpenId] = useState(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [resolution, setResolution] = useState('')
  const P = (id) => d.patients.find((p) => p.id === id)
  const rows = d.complaints.filter((c) => (tab === 'all' || (tab === 'open' ? c.status !== 'Resolved' : c.status === tab)) && (!q || [c.subject, c.description, P(c.patientId)?.name].some((v) => v?.toLowerCase().includes(q.toLowerCase()))))
    .sort((a, b) => PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) || new Date(b.createdAt) - new Date(a.createdAt))
  const open = d.complaints.find((c) => c.id === openId)

  const setStatus = (c, status, note) => {
    actions.update('complaints', c.id, { status, ...(status === 'Resolved' ? { resolution: note || c.resolution || 'Resolved', resolvedOn: dayOffset(0) } : {}) })
    actions.logActivity(c.patientId, `Complaint ${status.toLowerCase()}`, `${c.subject}${note ? ` — ${note}` : ''}`)
    toast(`Complaint ${status.toLowerCase()}`, { type: status === 'Resolved' ? 'success' : 'info' })
  }
  const create = (v) => {
    actions.add('complaints', { id: nextId('complaints', 'CMP-'), patientId: v.patientId, category: v.category, subject: v.subject, description: v.description, status: 'Open', priority: v.priority, assignedTo: v.assignedTo, createdAt: dayOffset(0), resolution: '' })
    actions.logActivity(v.patientId, 'Complaint logged', v.subject)
    toast('Complaint logged', { type: 'warning', description: STAFF.find((s) => s.id === v.assignedTo)?.name })
    return undefined
  }
  const columns = [
    { key: 'subject', header: 'Complaint', minWidth: 240, render: (c) => <div className="max-w-[300px]"><p className="truncate font-semibold text-ink-900">{c.subject}</p><p className="truncate text-xs text-ink-500">{c.category} · {c.description}</p></div> },
    { key: 'patient', header: 'Patient', sortable: true, sortValue: (c) => P(c.patientId)?.name, render: (c) => <PatientCell patient={P(c.patientId)} tab="feedback" /> },
    { key: 'priority', header: 'Priority', sortable: true, sortValue: (c) => PRIORITIES.indexOf(c.priority), render: (c) => <PriorityBadge priority={c.priority} /> },
    { key: 'assignedTo', header: 'Owner', render: (c) => <span className="whitespace-nowrap text-[13px]">{STAFF.find((s) => s.id === c.assignedTo)?.name}</span> },
    { key: 'createdAt', header: 'Raised', sortable: true, render: (c) => <span className={cn('whitespace-nowrap text-xs', c.status !== 'Resolved' && diffDays(c.createdAt) <= -2 ? 'font-semibold text-rose-700' : 'text-ink-500')}>{timeAgo(`${c.createdAt}T09:00:00`)}</span> },
    { key: 'status', header: 'Status', render: (c) => <span onClick={(e) => e.stopPropagation()}><StatusMenu size="sm" status={c.status} options={['Open', 'In Progress', 'Resolved']} onChange={(s) => setStatus(c, s)} /></span> },
  ]
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.complaints')} description="Every concern raised by a patient or family — owned, tracked and resolved." actions={<Button icon={Plus} onClick={() => setCreateOpen(true)}>Log complaint</Button>} />
      <StatStrip items={[
        { label: 'Open', value: d.complaints.filter((c) => c.status === 'Open').length, dot: 'bg-rose-500', tone: 'rose', hint: 'not yet picked up' },
        { label: 'In progress', value: d.complaints.filter((c) => c.status === 'In Progress').length, dot: 'bg-amber-500' },
        { label: 'Resolved', value: d.complaints.filter((c) => c.status === 'Resolved').length, dot: 'bg-brand-500' },
        { label: 'Older than 48 h', value: d.complaints.filter((c) => c.status !== 'Resolved' && diffDays(c.createdAt) <= -2).length, dot: 'bg-gold-500', tone: 'gold', hint: 'needs escalation' },
      ]} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <PillTabs value={tab} onChange={setTab} tabs={[{ value: 'open', label: 'Open & in progress' }, { value: 'Resolved', label: 'Resolved' }, { value: 'all', label: 'All' }]} />
        <SearchInput value={q} onChange={setQ} placeholder="Search complaints…" className="w-full sm:ms-auto sm:w-64" />
      </div>
      <DataTable rows={rows} columns={columns} pageSize={10} dense onRowClick={(c) => { setOpenId(c.id); setResolution(c.resolution ?? '') }} empty={<EmptyState icon={CheckCircle2} title="No complaints here" description="Nothing waiting — great work." />} />
      <Drawer open={!!open} onClose={() => setOpenId(null)} title={open?.subject} subtitle={open && `${open.id} · ${P(open.patientId)?.name}`} width="md"
        footer={open && open.status !== 'Resolved' && <><Link to={`/admin/cases/${open.patientId}?tab=feedback`}><Button variant="ghost" icon={FolderHeart}>Case</Button></Link><Button onClick={() => { if (resolution.trim().length < 5) { toast('Describe how it was resolved', { type: 'error' }); return } setStatus(open, 'Resolved', resolution.trim()); setOpenId(null) }}>Mark resolved</Button></>}>
        {open && (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-2"><StatusBadge status={open.status} /><PriorityBadge priority={open.priority} /><Badge>{open.category}</Badge></div>
            <p className="text-[14px] leading-relaxed text-ink-700">{open.description}</p>
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div><dt className="text-xs text-ink-500">Raised</dt><dd className="font-medium text-ink-900">{formatDate(open.createdAt)}</dd></div>
              <div><dt className="text-xs text-ink-500">Patient stage</dt><dd className="font-medium text-ink-900">{P(open.patientId)?.stage}</dd></div>
            </dl>
            <Select label="Owner" value={open.assignedTo} onChange={(e) => { actions.update('complaints', open.id, { assignedTo: e.target.value }); toast(`Assigned to ${STAFF.find((s) => s.id === e.target.value)?.name}`) }} options={STAFF.map((s) => ({ value: s.id, label: `${s.name} — ${s.role}` }))} />
            {open.status === 'Resolved' ? <p className="rounded-xl bg-mint-soft p-3 text-[13px] text-brand-800">Resolution: {open.resolution}</p>
              : <Textarea label="Resolution" rows={4} value={resolution} onChange={(e) => setResolution(e.target.value)} placeholder="What was done, and has the patient confirmed they are satisfied?" />}
          </div>
        )}
      </Drawer>
      <FormModal open={createOpen} onClose={() => setCreateOpen(false)} title="Log complaint" icon={MessageSquareWarning} submitLabel="Log complaint"
        initial={{ category: 'Hospitality', priority: 'Medium', assignedTo: 'ST-06' }}
        fields={[
          { name: 'patientId', label: 'Patient', type: 'select', required: true, span: 2, placeholder: 'Select patient', options: patientOptions(d.patients) },
          { name: 'subject', label: 'Subject', required: true, span: 2 },
          { name: 'category', label: 'Category', type: 'select', options: CATEGORIES }, { name: 'priority', label: 'Priority', type: 'select', options: PRIORITIES },
          { name: 'assignedTo', label: 'Owner', type: 'select', span: 2, options: STAFF.map((s) => ({ value: s.id, label: s.name })) },
          { name: 'description', label: 'What happened', type: 'textarea', required: true },
        ]}
        onSubmit={create} />
    </div>
  )
}

/* ============================== Feedback ============================== */
const Stars = ({ value, size = 14 }) => <span className="inline-flex gap-0.5" aria-label={`${value} of 5`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={size} className={i <= Math.floor(value + 0.25) ? 'fill-gold-500 text-gold-500' : 'text-ink-200'} />)}</span>

export function Feedback() {
  const t = useT()
  const d = useData()
  const toast = useToast()
  const [rating, setRating] = useState('all')
  const P = (id) => d.patients.find((p) => p.id === id)
  const avg = (k) => (d.feedback.length ? d.feedback.reduce((s, f) => s + f[k], 0) / d.feedback.length : 0)
  const list = d.feedback.filter((f) => rating === 'all' || (rating === 'low' ? f.rating <= 3 : f.rating === Number(rating))).sort((a, b) => new Date(b.date) - new Date(a.date))
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: d.feedback.filter((f) => f.rating === n).length }))
  const awaiting = useMemo(() => d.patients.filter((p) => JOURNEY_STAGES.indexOf(p.stage) >= JOURNEY_STAGES.indexOf('Discharge') && !d.feedback.some((f) => f.patientId === p.id)), [d])
  const request = (p) => {
    actions.update('patients', p.id, { feedbackRequested: dayOffset(0) })
    actions.logActivity(p.id, 'Feedback survey sent', 'WhatsApp + patient portal')
    toast(`Survey sent to ${p.name}`, { description: 'Demo — no real message sent' })
  }
  return (
    <div className="animate-fade-in">
      <PageHeader title={t('nav.feedback')} description="How patients rate their hospital, coordinator and halal hospitality after treatment." />
      <div className="mb-5 grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Card>
          <div className="flex items-end gap-4"><p className="tabular text-5xl font-bold text-ink-900">{avg('rating').toFixed(1)}</p><div className="pb-1"><Stars value={avg('rating')} size={18} /><p className="mt-1 text-xs text-ink-500">{d.feedback.length} reviews · {Math.round((d.feedback.filter((f) => f.wouldRecommend).length / Math.max(d.feedback.length, 1)) * 100)}% would recommend us</p></div></div>
          <ul className="mt-5 space-y-1.5">{dist.map(({ n, count }) => (
            <li key={n}><button type="button" onClick={() => setRating(rating === String(n) ? 'all' : String(n))} className={cn('flex w-full items-center gap-2 rounded-lg px-1.5 py-1 text-xs', rating === String(n) && 'bg-mint')}>
              <span className="w-3 text-ink-700">{n}</span><Star size={11} className="fill-gold-500 text-gold-500" />
              <span className="h-2 flex-1 rounded-full bg-ink-900/[0.05]"><span className="block h-full rounded-full bg-gold-500" style={{ width: `${(count / Math.max(d.feedback.length, 1)) * 100}%` }} /></span>
              <span className="tabular w-4 text-end text-ink-500">{count}</span>
            </button></li>
          ))}</ul>
        </Card>
        <Card>
          <h2 className="mb-4 text-[15px] font-semibold text-ink-900">Scores by area</h2>
          <div className="grid grid-cols-3 gap-3">
            {[['Hospital', 'hospitalRating'], ['Coordinator', 'coordinatorRating'], ['Halal hospitality', 'hospitalityRating']].map(([label, k]) => (
              <div key={k} className="rounded-2xl bg-canvas/70 p-4 text-center"><p className="tabular text-2xl font-bold text-ink-900">{avg(k).toFixed(1)}</p><Stars value={avg(k)} size={12} /><p className="mt-1 text-xs text-ink-500">{label}</p></div>
            ))}
          </div>
          {awaiting.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="mb-2 text-[13px] font-semibold text-ink-900">Waiting for feedback</p>
              <ul className="space-y-2">{awaiting.map((p) => (
                <li key={p.id} className="flex items-center gap-3"><Avatar name={p.name} size="sm" /><span className="min-w-0 flex-1 truncate text-[13px] text-ink-700">{p.name} · {p.stage}</span>
                  {p.feedbackRequested ? <Badge size="sm">Sent {formatDate(p.feedbackRequested, 'en-GB', { year: undefined })}</Badge> : <Button size="xs" variant="soft" icon={Send} onClick={() => request(p)}>Send survey</Button>}</li>
              ))}</ul>
            </div>
          )}
        </Card>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2"><PillTabs value={rating} onChange={setRating} tabs={[{ value: 'all', label: 'All', count: d.feedback.length }, { value: 'low', label: '3 stars or less', count: d.feedback.filter((f) => f.rating <= 3).length }]} /></div>
      {list.length === 0 ? <Card><EmptyState icon={Star} title="No feedback here" /></Card> : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">{list.map((f) => {
          const p = P(f.patientId)
          return (
            <Card key={f.id}>
              <div className="flex items-start justify-between gap-3"><PatientCell patient={p} tab="feedback" sub={`${d.hospitals.find((h) => h.id === p?.hospitalId)?.name ?? ''} · ${formatDate(f.date)}`} /><Stars value={f.rating} /></div>
              <p className="mt-3 text-[14px] leading-relaxed text-ink-700">“{f.comment}”</p>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-500">
                <span>Hospital {f.hospitalRating}/5</span><span>Coordinator {f.coordinatorRating}/5</span><span>Hospitality {f.hospitalityRating}/5</span>
                {f.wouldRecommend && <span className="inline-flex items-center gap-1 font-medium text-brand-700"><ThumbsUp size={12} />Would recommend</span>}
              </div>
            </Card>
          )
        })}</div>
      )}
    </div>
  )
}
