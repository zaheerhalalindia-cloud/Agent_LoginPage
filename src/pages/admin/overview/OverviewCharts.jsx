import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { TrendingUp, Filter, Globe2, Stethoscope, PieChart as PieIcon, Building2, UserRoundCheck, Wallet, Star } from 'lucide-react'
import {
  ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell,
} from 'recharts'
import { cn } from '@/lib/cn'
import { useStore } from '@/store/store'
import { useMoney } from '@/i18n'
import { Card, CardHeader, CountryChip, Segmented } from '@/components/ui'
import { AXIS, GRID, SERIES, ChartTooltip, ChartLegend } from '@/components/charts/ChartKit'
import { COUNTRY_TOTALS, CATEGORY_TOTALS, FUNNEL, HOSPITAL_VOLUME, AGENT_VOLUME } from '@/data/analytics'
import { countryName, categoryName } from '@/data/reference'

const PERIODS = [{ value: 3, label: '3M' }, { value: 6, label: '6M' }, { value: 12, label: '12M' }]
const selectTrend = (s) => s.data.monthlyTrend
const selectPatients = (s) => s.data.patients
const selectHospitals = (s) => s.data.hospitals
const selectAgents = (s) => s.data.agents
// "Other" buckets are neutral grey so they never read as a real category.
const sliceColor = (d, i) => (d.name.startsWith('Other') ? '#B6C0BA' : SERIES[i])
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0)

/** Horizontal bar list — single hue for magnitude, value labelled directly. */
function BarList({ rows, max, format = (v) => v }) {
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key} className="group">
          <div className="mb-1 flex items-center justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate">{r.label}</span>
            <span className="tabular shrink-0 font-semibold text-ink-900">{format(r.value)}</span>
          </div>
          <div className="h-2 rounded-full bg-ink-900/[0.05]">
            <div className="h-full rounded-full bg-brand-500 transition-[width] duration-500 group-hover:bg-brand-600" style={{ width: `${(r.value / max) * 100}%` }} title={`${r.labelText ?? r.key}: ${format(r.value)}`} />
          </div>
        </li>
      ))}
    </ul>
  )
}

/* 1 — Enquiries by month */
export function EnquiriesChart() {
  const trend = useStore(selectTrend)
  const [period, setPeriod] = useState(12)
  const data = trend.slice(-period)
  const total = data.reduce((s, m) => s + m.enquiries, 0)
  const conv = data.reduce((s, m) => s + m.converted, 0)
  return (
    <Card>
      <CardHeader icon={TrendingUp} title="Patient enquiries by month" subtitle={`${total} enquiries · ${pct(conv, total)}% converted to treatment`} action={<Segmented size="sm" value={period} onChange={setPeriod} options={PERIODS} />} />
      <ChartLegend className="mb-3" items={[{ label: 'Enquiries', color: SERIES[0], line: true }, { label: 'Converted to treatment', color: SERIES[1], line: true }]} />
      <div className="h-[260px]">
        <ResponsiveContainer>
          <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="month" {...AXIS} />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#B6C0BA', strokeDasharray: '3 3' }} />
            <Line isAnimationActive={false} type="monotone" dataKey="enquiries" name="Enquiries" stroke={SERIES[0]} strokeWidth={2} dot={period <= 6 ? { r: 3, fill: SERIES[0], strokeWidth: 0 } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="converted" name="Converted" stroke={SERIES[1]} strokeWidth={2} dot={period <= 6 ? { r: 3, fill: SERIES[1], strokeWidth: 0 } : false} activeDot={{ r: 5, stroke: '#fff', strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

/* 2 — Conversion funnel */
export function FunnelChart() {
  const top = FUNNEL[0].value
  return (
    <Card>
      <CardHeader icon={Filter} title="Patient conversion funnel" subtitle={`Last 12 months · ${pct(FUNNEL[FUNNEL.length - 1].value, top)}% of enquiries completed treatment`} />
      <ol className="space-y-2.5">
        {FUNNEL.map((s, i) => {
          const prev = i ? FUNNEL[i - 1].value : null
          return (
            <li key={s.stage}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[13px]">
                <span className="text-ink-700">{s.stage}</span>
                <span className="tabular shrink-0">
                  <b className="font-semibold text-ink-900">{s.value}</b>
                  {prev && <span className="ms-1.5 text-2xs text-ink-400">{pct(s.value, prev)}% of previous</span>}
                </span>
              </div>
              <div className="h-6 rounded-md bg-ink-900/[0.04]">
                <div
                  className="flex h-full items-center rounded-md ps-2 text-2xs font-semibold text-white"
                  style={{ width: `${pct(s.value, top)}%`, background: ['#0A4B39', '#0F7556', '#23896A', '#4BA883', '#7FC6A7', '#B0DEC8'][i] }}
                >
                  {i < 4 && `${pct(s.value, top)}%`}
                </div>
              </div>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

/* 3 — Patients by country */
export function CountryChart() {
  const top = COUNTRY_TOTALS.slice(0, 7)
  const other = COUNTRY_TOTALS.slice(7).reduce((s, c) => s + c.patients, 0)
  const total = COUNTRY_TOTALS.reduce((s, c) => s + c.patients, 0)
  const rows = [
    ...top.map((c) => ({ key: c.code, value: c.patients, labelText: countryName(c.code), label: <CountryChip code={c.code} name={countryName(c.code)} /> })),
    { key: 'other', value: other, labelText: 'Other countries', label: <span className="text-sm text-ink-700">Other countries</span> },
  ]
  return (
    <Card>
      <CardHeader icon={Globe2} title="Patients by country" subtitle={`${total} patients · last 12 months`} />
      <BarList rows={rows} max={top[0].patients} />
    </Card>
  )
}

/* 4 — Patients by treatment category (donut, 6 slices + other) */
export function CategoryChart() {
  const top = CATEGORY_TOTALS.slice(0, 6)
  const other = CATEGORY_TOTALS.slice(6).reduce((s, c) => s + c.patients, 0)
  const data = [...top.map((c) => ({ name: categoryName(c.id), value: c.patients })), { name: 'Other specialties', value: other }]
  const total = data.reduce((s, d) => s + d.value, 0)
  return <DonutCard icon={Stethoscope} title="Patients by treatment" subtitle="Last 12 months" data={data} total={total} centerLabel="patients" />
}

/* 8 — Case status distribution (live) */
const PHASES = [
  ['Enquiry & review', ['Enquiry', 'Medical Review']],
  ['Planning', ['Hospital Matching', 'Consultation', 'Quotation', 'Approval']],
  ['Travel & arrival', ['Travel', 'Arrival']],
  ['In hospital', ['Admission', 'Treatment', 'Discharge']],
  ['After care', ['Return', 'Follow-up']],
  ['Closed', ['Completed']],
]
export function CaseStatusChart() {
  const patients = useStore(selectPatients)
  const data = useMemo(() => PHASES.map(([name, stages]) => ({ name, value: patients.filter((p) => stages.includes(p.stage)).length })), [patients])
  return (
    <DonutCard icon={PieIcon} title="Case status distribution" subtitle="All open and closed cases, live" data={data} total={patients.length} centerLabel="cases" link="/admin/cases" />
  )
}

function DonutCard({ icon, title, subtitle, data, total, centerLabel, link }) {
  const [hover, setHover] = useState(null)
  const active = hover != null ? data[hover] : null
  return (
    <Card>
      <CardHeader icon={icon} title={title} subtitle={subtitle} action={link && <Link to={link} className="text-[13px] font-semibold text-brand-700 hover:underline">View cases</Link>} />
      <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col 2xl:flex-row">
        <div className="relative h-[180px] w-[180px] shrink-0">
          <ResponsiveContainer>
            <PieChart>
              <Pie isAnimationActive={false} data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={0} stroke="#fff" strokeWidth={2} startAngle={90} endAngle={-270}
                onMouseEnter={(_, i) => setHover(i)} onMouseLeave={() => setHover(null)}>
                {data.map((d, i) => <Cell key={d.name} fill={sliceColor(d, i)} opacity={hover == null || hover === i ? 1 : 0.35} />)}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <p className="tabular text-2xl font-bold text-ink-900">{active ? active.value : total}</p>
              <p className="max-w-[90px] text-2xs leading-tight text-ink-500">{active ? active.name : centerLabel}</p>
            </div>
          </div>
        </div>
        <ul className="w-full min-w-0 flex-1 space-y-1.5">
          {data.map((d, i) => (
            <li
              key={d.name}
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
              className={cn('flex items-center gap-2 rounded-lg px-2 py-1 text-[13px] transition-colors', hover === i && 'bg-canvas')}
            >
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: sliceColor(d, i) }} />
              <span className="min-w-0 flex-1 truncate text-ink-700">{d.name}</span>
              <span className="tabular font-semibold text-ink-900">{d.value}</span>
              <span className="tabular w-9 text-end text-2xs text-ink-400">{pct(d.value, total)}%</span>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}

/* 7 — Revenue vs expenses */
export function RevenueChart() {
  const trend = useStore(selectTrend)
  const money = useMoney()
  const [period, setPeriod] = useState(6)
  const data = trend.slice(-period)
  const revenue = data.reduce((s, m) => s + m.revenue, 0)
  const expenses = data.reduce((s, m) => s + m.expenses, 0)
  return (
    <Card>
      <CardHeader
        icon={Wallet}
        title="Revenue"
        subtitle={`${money(revenue, { compact: true })} revenue · ${money(revenue - expenses, { compact: true })} net (${pct(revenue - expenses, revenue)}% margin)`}
        action={<Segmented size="sm" value={period} onChange={setPeriod} options={PERIODS} />}
      />
      <ChartLegend className="mb-3" items={[{ label: 'Revenue', color: SERIES[0] }, { label: 'Expenses', color: SERIES[2] }]} />
      <div className="h-[260px]">
        <ResponsiveContainer>
          <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
            <CartesianGrid {...GRID} />
            <XAxis dataKey="month" {...AXIS} />
            <YAxis {...AXIS} width={58} tickFormatter={(v) => money(v, { compact: true })} />
            <Tooltip content={<ChartTooltip format={(v) => money(v)} />} cursor={{ fill: 'rgba(15,117,86,0.06)' }} />
            <Bar isAnimationActive={false} dataKey="revenue" name="Revenue" fill={SERIES[0]} radius={[4, 4, 0, 0]} maxBarSize={22} />
            <Bar isAnimationActive={false} dataKey="expenses" name="Expenses" fill={SERIES[2]} radius={[4, 4, 0, 0]} maxBarSize={22} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

/* 6 — Agent performance */
export function AgentChart() {
  const agents = useStore(selectAgents)
  const data = useMemo(
    () => agents
      .map((a) => ({ id: a.id, name: a.name.split(' ')[0], full: a.name, ...(AGENT_VOLUME[a.id] ?? { referred: 0, converted: 0 }) }))
      .filter((a) => a.referred > 5)
      .sort((a, b) => b.referred - a.referred)
      .slice(0, 7),
    [agents],
  )
  return (
    <Card>
      <CardHeader icon={UserRoundCheck} title="Agent performance" subtitle="Referred vs converted · last 12 months" action={<Link to="/admin/agents" className="text-[13px] font-semibold text-brand-700 hover:underline">All agents</Link>} />
      <ChartLegend className="mb-3" items={[{ label: 'Referred', color: SERIES[1] }, { label: 'Converted', color: SERIES[0] }]} />
      <div className="h-[300px]">
        <ResponsiveContainer>
          <BarChart data={data} layout="vertical" margin={{ top: 0, right: 12, left: 0, bottom: 0 }} barGap={2} barCategoryGap="22%">
            <CartesianGrid {...GRID} vertical horizontal={false} />
            <XAxis type="number" {...AXIS} allowDecimals={false} />
            <YAxis type="category" dataKey="name" {...AXIS} width={64} interval={0} />
            <Tooltip content={<ChartTooltip labelFormat={(l) => data.find((d) => d.name === l)?.full ?? l} />} cursor={{ fill: 'rgba(15,117,86,0.06)' }} />
            <Bar isAnimationActive={false} dataKey="referred" name="Referred" fill={SERIES[1]} radius={[0, 4, 4, 0]} maxBarSize={10} />
            <Bar isAnimationActive={false} dataKey="converted" name="Converted" fill={SERIES[0]} radius={[0, 4, 4, 0]} maxBarSize={10} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}

/* 5 — Hospital performance */
export function HospitalPerformance() {
  const hospitals = useStore(selectHospitals)
  const rows = useMemo(
    () => hospitals.map((h) => ({ ...h, volume: HOSPITAL_VOLUME[h.id] ?? 0 })).sort((a, b) => b.volume - a.volume).slice(0, 8),
    [hospitals],
  )
  const max = Math.max(...rows.map((r) => r.volume))
  return (
    <Card className="!p-0">
      <div className="px-5 pt-5">
        <CardHeader icon={Building2} title="Hospital performance" subtitle="Patients treated in the last 12 months, rating and response time" action={<Link to="/admin/hospitals" className="text-[13px] font-semibold text-brand-700 hover:underline">All hospitals</Link>} />
      </div>
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-y border-line bg-canvas/70 text-start text-xs text-ink-500">
              <th className="px-5 py-2.5 text-start font-semibold">Hospital</th>
              <th className="px-4 py-2.5 text-start font-semibold">Patients treated</th>
              <th className="px-4 py-2.5 text-start font-semibold">Rating</th>
              <th className="px-4 py-2.5 text-start font-semibold">Avg. response</th>
              <th className="px-5 py-2.5 text-end font-semibold">Performance score</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.id} className="border-b border-line/70 last:border-0 hover:bg-mint-soft">
                <td className="px-5 py-3">
                  <Link to={`/admin/hospitals/${h.id}`} className="block">
                    <span className="block font-semibold text-ink-900 hover:text-brand-700">{h.name}</span>
                    <span className="text-xs text-ink-500">{h.city} · {h.specialties.map(categoryName).slice(0, 2).join(', ')}</span>
                  </Link>
                </td>
                <td className="w-[30%] px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-2 flex-1 rounded-full bg-ink-900/[0.05]">
                      <div className="h-full rounded-full bg-brand-500" style={{ width: `${(h.volume / max) * 100}%` }} />
                    </div>
                    <span className="tabular w-7 text-end font-semibold text-ink-900">{h.volume}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 font-medium text-ink-900"><Star size={13} className="fill-gold-500 text-gold-500" />{h.rating}</span>
                </td>
                <td className="tabular px-4 py-3 text-ink-700">{h.responseHours} h</td>
                <td className="px-5 py-3 text-end">
                  <span className={cn('tabular inline-block rounded-lg px-2 py-0.5 text-[13px] font-bold', h.performance >= 90 ? 'bg-brand-50 text-brand-700' : h.performance >= 82 ? 'bg-sky-50 text-sky-800' : 'bg-amber-50 text-amber-800')}>
                    {h.performance}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

