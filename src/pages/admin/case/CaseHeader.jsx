import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Phone, Mail, MessageCircle, Pencil, UserCog, CalendarPlus, Download, Printer, MoreHorizontal, Building2, Stethoscope, UserRoundCheck, HeartHandshake,
} from 'lucide-react'
import { useLookups } from '@/store/lookups'
import { countryName, categoryName, LANGUAGES } from '@/data/reference'
import { formatDate, timeAgo } from '@/lib/dates'
import { downloadCSV } from '@/lib/export'
import { Avatar, Badge, Button, Card, CountryChip, Dropdown, PriorityBadge, StatusBadge, useToast } from '@/components/ui'

export function CaseHeader({ patient: p, onEdit, onAssign, onFollowUp, onStatus }) {
  const L = useLookups()
  const toast = useToast()
  const navigate = useNavigate()
  const agent = L.agent(p.agentId)
  const coordinator = L.staff(p.coordinatorId)
  const hospital = L.hospital(p.hospitalId)
  const doctor = L.doctor(p.doctorId)

  const exportSummary = () => {
    const rows = [
      ['Patient ID', p.id], ['Name', p.name], ['Gender / age', `${p.gender}, ${p.age}`], ['Country', countryName(p.country)], ['Phone', p.phone], ['Email', p.email],
      ['Condition', p.condition], ['Diagnosis', p.diagnosis], ['Treatment', `${categoryName(p.category)} — ${p.treatment}`], ['Stage', p.stage], ['Status', p.status],
      ['Priority', p.priority], ['Hospital', hospital?.name ?? ''], ['Doctor', doctor?.name ?? ''], ['Agent', agent?.name ?? 'Direct'], ['Coordinator', coordinator?.name ?? ''],
    ].map(([field, value]) => ({ field, value }))
    downloadCSV(`${p.id}-case-summary.csv`, rows, [{ key: 'field', header: 'Field' }, { key: 'value', header: 'Value' }])
    toast('Case summary exported', { description: `${p.id}-case-summary.csv` })
  }

  const team = [
    { icon: HeartHandshake, label: 'Coordinator', value: coordinator?.name ?? 'Unassigned', sub: coordinator?.phone },
    { icon: UserRoundCheck, label: 'Agent', value: agent?.name ?? 'Direct patient', sub: agent?.company },
    { icon: Building2, label: 'Hospital', value: hospital?.name ?? 'Not matched yet', sub: hospital?.city, link: hospital && `/admin/hospitals/${hospital.id}` },
    { icon: Stethoscope, label: 'Doctor', value: doctor?.name ?? '—', sub: doctor?.department },
  ]

  return (
    <div>
      <Link to="/admin/cases" className="mb-4 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-500 hover:text-ink-900">
        <ArrowLeft size={15} className="rtl:rotate-180" /> All cases
      </Link>
      <Card padded={false}>
        <div className="flex flex-wrap items-start gap-5 p-5 sm:p-6">
          <Avatar name={p.name} size="xl" className="hidden sm:inline-grid" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <Avatar name={p.name} size="md" className="sm:hidden" />
              <h1 className="text-[22px] font-bold leading-tight text-ink-900 sm:text-2xl">{p.name}</h1>
              <button type="button" onClick={onStatus} title="Change status"><StatusBadge status={p.status} /></button>
              <PriorityBadge priority={p.priority} />
            </div>
            <p className="mt-1.5 text-sm text-ink-500">
              <span className="tabular font-semibold text-ink-700">{p.id}</span> · {p.gender}{p.age != null ? `, ${p.age}` : ''} · {categoryName(p.category)} — {p.treatment}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-ink-700">
              <CountryChip code={p.country} name={`${p.city ? `${p.city}, ` : ''}${countryName(p.country)}`} />
              <a href={`tel:${p.phone}`} className="inline-flex items-center gap-1.5 hover:text-brand-700"><Phone size={14} className="text-ink-400" />{p.phone}</a>
              {p.email && <a href={`mailto:${p.email}`} className="inline-flex items-center gap-1.5 hover:text-brand-700"><Mail size={14} className="text-ink-400" />{p.email}</a>}
              <span className="inline-flex items-center gap-1.5 text-ink-500">Speaks {LANGUAGES.find((l) => l.code === p.language)?.name ?? 'English'}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {p.source === 'Agent' ? <Badge tone="violet" dot>Agent referral</Badge> : <Badge>Direct enquiry</Badge>}
              <Badge>Opened {formatDate(p.createdAt)}</Badge>
              <Badge>Updated {timeAgo(p.lastActivity)}</Badge>
            </div>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button variant="secondary" icon={MessageCircle} onClick={() => navigate('/admin/communication')}>Message</Button>
            <Button variant="secondary" icon={Pencil} onClick={onEdit}>Edit</Button>
            <Dropdown
              width={230}
              trigger={<Button variant="secondary" size="icon" aria-label="More case actions"><MoreHorizontal size={17} /></Button>}
              items={[
                { label: 'Assign team & priority', icon: UserCog, onClick: onAssign },
                { label: 'Schedule follow-up', icon: CalendarPlus, onClick: onFollowUp },
                { divider: true },
                { label: 'Export case summary', icon: Download, onClick: exportSummary },
                { label: 'Print case', icon: Printer, onClick: () => window.print() },
              ]}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 border-t border-line lg:grid-cols-4">
          {team.map((m, i) => {
            const body = (
              <>
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-mint text-brand-700"><m.icon size={16} /></span>
                <span className="min-w-0">
                  <span className="block text-2xs text-ink-500">{m.label}</span>
                  <span className="block truncate text-[13px] font-semibold text-ink-900">{m.value}</span>
                  {m.sub && <span className="block truncate text-2xs text-ink-500">{m.sub}</span>}
                </span>
              </>
            )
            const cls = `flex min-w-0 items-center gap-3 px-5 py-3.5 ${i % 2 ? 'border-s border-line' : ''} ${i > 1 ? 'border-t border-line lg:border-t-0' : ''} ${i === 2 ? 'lg:border-s' : ''}`
            return m.link ? <Link key={m.label} to={m.link} className={`${cls} hover:bg-mint-soft`}>{body}</Link>
              : i < 2 ? <button key={m.label} type="button" onClick={onAssign} className={`${cls} text-start hover:bg-mint-soft`}>{body}</button>
                : <div key={m.label} className={cls}>{body}</div>
          })}
        </div>
      </Card>
    </div>
  )
}
