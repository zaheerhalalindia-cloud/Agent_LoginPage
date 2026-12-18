import { useMemo } from 'react'
import { useStore } from '@/store/store'
import { diffDays, toDate, dayOffset } from '@/lib/dates'
import { JOURNEY_STAGES } from '@/data/reference'

const selectData = (s) => s.data
const stageIdx = (s) => JOURNEY_STAGES.indexOf(s)

const TREATMENT_KINDS = ['Chemotherapy', 'Physiotherapy', 'Post-op review', 'Procedure', 'Surgery']

/** Outstanding amount per invoice = total − payments received against it. */
export function invoiceBalances(invoices, payments) {
  return invoices.map((inv) => {
    const paid = payments.filter((p) => p.invoiceId === inv.id && p.status === 'Received').reduce((s, p) => s + p.amount, 0)
    return { ...inv, paid, balance: Math.max(0, inv.total - paid) }
  })
}

const atTime = (isoDate, hhmm) => (isoDate.length === 10 ? `${isoDate}T${hhmm}:00` : isoDate)

/** Everything the Overview screen shows, derived live from the demo store. */
export function useOverviewData() {
  const d = useStore(selectData)

  return useMemo(() => {
    const today = (v) => v && diffDays(v) === 0
    const within = (v, days) => v && diffDays(v) >= 0 && diffDays(v) <= days
    const patient = (id) => d.patients.find((p) => p.id === id)
    const hospital = (id) => d.hospitals.find((h) => h.id === id)

    /* ---------------- KPIs ---------------- */
    const balances = invoiceBalances(d.invoices, d.payments)
    const thisMonth = d.monthlyTrend[d.monthlyTrend.length - 1]
    const lastMonth = d.monthlyTrend[d.monthlyTrend.length - 2]
    const openFollowUps = d.followUps.filter((f) => f.stage !== 'Completed')

    const kpis = {
      totalPatients: d.patients.length,
      newEnquiries: d.patients.filter((p) => p.stage === 'Enquiry').length,
      activePatients: d.patients.filter((p) => p.stage !== 'Completed' && p.status !== 'Not Qualified').length,
      activeTreatment: d.patients.filter((p) => stageIdx(p.stage) >= stageIdx('Approval') && stageIdx(p.stage) <= stageIdx('Discharge')).length,
      awaitingRecommendation: d.patients.filter((p) => p.stage === 'Hospital Matching').length,
      pendingQuotations: d.quotations.filter((q) => ['Requested', 'Received', 'Draft', 'Sent to Patient'].includes(q.status)).length,
      confirmedAdmissions: d.admissions.filter((a) => a.status === 'Confirmed').length,
      inHospital: d.admissions.filter((a) => a.status === 'Admitted').length,
      inAccommodation: d.accommodations.filter((a) => !['Cancelled', 'Completed', 'Pending'].includes(a.status) && diffDays(a.checkIn) <= 0 && diffDays(a.checkOut) >= 0).length,
      upcomingArrivals: d.travel.filter((t) => t.inbound && within(t.inbound.arrive, 7) && !t.arrived).length,
      upcomingAppointments: d.appointments.filter((a) => ['Scheduled', 'Requested'].includes(a.status) && within(a.date, 7)).length,
      followUpsToday: openFollowUps.filter((f) => today(f.date) || today(f.nextDate)).length,
      overdueFollowUps: openFollowUps.filter((f) => f.nextDate && diffDays(f.nextDate) < 0).length,
      pendingPayments: balances.reduce((s, i) => s + i.balance, 0),
      monthlyRevenue: thisMonth.revenue,
      revenueTrend: Math.round(((thisMonth.revenue - lastMonth.revenue) / lastMonth.revenue) * 1000) / 10,
      enquiryTrend: Math.round(((thisMonth.enquiries - lastMonth.enquiries) / lastMonth.enquiries) * 1000) / 10,
    }

    /* ---------------- Today's operations ---------------- */
    const events = []
    d.travel.forEach((t) => {
      if (t.inbound && today(t.inbound.arrive)) {
        const p = patient(t.patientId)
        events.push({
          id: `arr-${t.id}`, category: 'arrivals', time: t.inbound.arrive, patientId: t.patientId,
          title: `${p?.name} arrives`, detail: `${t.inbound.airline} ${t.inbound.flightNo} · ${t.inbound.to} · ${t.inbound.terminal}`,
          status: t.arrived ? 'Completed' : 'Scheduled', ref: { collection: 'travel', id: t.id, kind: 'arrival' },
        })
      }
      if (t.outbound && today(t.outbound.depart)) {
        const p = patient(t.patientId)
        events.push({
          id: `dep-${t.id}`, category: 'arrivals', time: t.outbound.depart, patientId: t.patientId,
          title: `${p?.name} departs`, detail: `${t.outbound.airline} ${t.outbound.flightNo} · ${t.outbound.from}`,
          status: t.departed ? 'Completed' : 'Scheduled', ref: { collection: 'travel', id: t.id, kind: 'departure' },
        })
      }
    })
    d.transports.filter((t) => today(t.date)).forEach((t) => {
      const p = patient(t.patientId)
      events.push({
        id: `trn-${t.id}`, category: 'pickups', time: t.date, patientId: t.patientId,
        title: `${t.type} — ${p?.name}`, detail: `${t.pickup} → ${t.destination}`,
        status: t.status, driverId: t.driverId, ref: { collection: 'transports', id: t.id, kind: 'transport' },
      })
    })
    d.appointments.filter((a) => today(a.date) && a.status !== 'Requested').forEach((a) => {
      const p = patient(a.patientId)
      const isTreatment = TREATMENT_KINDS.includes(a.kind)
      events.push({
        id: `apt-${a.id}`, category: isTreatment ? 'treatment' : 'appointments', time: a.date, patientId: a.patientId,
        title: `${a.kind} — ${p?.name}`, detail: `${hospital(a.hospitalId)?.name} · ${a.mode}`,
        status: a.status, ref: { collection: 'appointments', id: a.id, kind: 'appointment' },
      })
    })
    d.admissions.filter((a) => today(a.admitDate)).forEach((a) => {
      const p = patient(a.patientId)
      events.push({
        id: `adm-${a.id}`, category: 'admissions', time: atTime(a.admitDate, '15:00'), patientId: a.patientId,
        title: `Admission — ${p?.name}`, detail: `${hospital(a.hospitalId)?.name} · ${a.ward}, ${a.room}`,
        status: a.status, ref: { collection: 'admissions', id: a.id, kind: 'admission' },
      })
    })
    d.discharges.filter((x) => today(x.date)).forEach((x) => {
      const p = patient(x.patientId)
      events.push({
        id: `dis-${x.id}`, category: 'discharges', time: atTime(x.date, '12:30'), patientId: x.patientId,
        title: `Discharge — ${p?.name}`, detail: `${hospital(x.hospitalId)?.name} · fitness to travel: ${x.fitToTravel}`,
        status: x.status, ref: { collection: 'discharges', id: x.id, kind: 'discharge' },
      })
    })
    openFollowUps.filter((f) => today(f.date)).forEach((f) => {
      const p = patient(f.patientId)
      events.push({
        id: `fu-${f.id}`, category: 'followups', time: f.date, patientId: f.patientId,
        title: `${f.method} — ${p?.name}`, detail: f.purpose, status: 'Scheduled', priority: f.priority,
        ref: { collection: 'followUps', id: f.id, kind: 'followup' },
      })
    })
    d.tasks.filter((t) => t.status !== 'Done' && diffDays(t.due) <= 0).forEach((t) => {
      const p = patient(t.patientId)
      events.push({
        id: `tsk-${t.id}`, category: 'tasks', time: null, patientId: t.patientId,
        title: t.title, detail: `${t.category}${p ? ` · ${p.name}` : ''}${diffDays(t.due) < 0 ? ' · overdue' : ''}`,
        status: t.status, priority: t.priority, ref: { collection: 'tasks', id: t.id, kind: 'task' },
      })
    })
    events.sort((a, b) => (a.time ? toDate(a.time).getTime() : Infinity) - (b.time ? toDate(b.time).getTime() : Infinity))

    /* ---------------- Needs attention ---------------- */
    const alerts = []
    const push = (a) => { if (!d.dismissedAlerts?.includes(a.id)) alerts.push(a) }
    d.patients.filter((p) => p.stage === 'Enquiry' && ['Urgent', 'High'].includes(p.priority)).forEach((p) =>
      push({ id: `enq-${p.id}`, severity: p.priority, title: `${p.priority} enquiry — ${p.name}`, meta: p.condition, link: `/admin/cases/${p.id}` }))
    d.patients.filter((p) => ['Documents Received', 'Medical Review Pending'].includes(p.status)).forEach((p) =>
      push({ id: `rev-${p.id}`, severity: 'High', title: `Medical documents to review — ${p.name}`, meta: p.status, link: `/admin/cases/${p.id}` }))
    d.quotations.filter((q) => q.status === 'Requested').forEach((q) =>
      push({ id: `qt-${q.id}`, severity: 'Medium', title: `Waiting for ${hospital(q.hospitalId)?.name}`, meta: `Quotation for ${patient(q.patientId)?.name} · requested ${Math.abs(diffDays(q.createdAt))} days ago`, link: '/admin/quotations' }))
    d.admissions.filter((a) => a.status === 'Requested').forEach((a) =>
      push({ id: `adm-${a.id}`, severity: 'Medium', title: `Admission not confirmed — ${patient(a.patientId)?.name}`, meta: `${hospital(a.hospitalId)?.name} · planned ${dayLabel(a.admitDate)}`, link: '/admin/admissions' }))
    d.transports.filter((t) => !t.driverId && t.status === 'Pending' && within(t.date, 3)).forEach((t) =>
      push({ id: `drv-${t.id}`, severity: 'High', title: `No driver for ${t.type.toLowerCase()} — ${patient(t.patientId)?.name}`, meta: `${t.pickup} · ${dayLabel(t.date)}`, link: '/admin/transportation' }))
    openFollowUps.filter((f) => f.nextDate && diffDays(f.nextDate) < 0).forEach((f) =>
      push({ id: `fuo-${f.id}`, severity: 'High', title: `Follow-up overdue — ${patient(f.patientId)?.name}`, meta: f.purpose, link: '/admin/follow-ups' }))
    d.complaints.filter((c) => c.status !== 'Resolved').forEach((c) =>
      push({ id: `cmp-${c.id}`, severity: c.priority === 'High' ? 'High' : 'Medium', title: `Complaint — ${c.subject}`, meta: `${patient(c.patientId)?.name} · ${c.status}`, link: '/admin/complaints' }))
    d.travel.filter((t) => t.outbound && within(t.outbound.depart, 1) && !t.departed).forEach((t) =>
      push({ id: `ret-${t.id}`, severity: 'Medium', title: `Return journey ${dayLabel(t.outbound.depart).toLowerCase()} — ${patient(t.patientId)?.name}`, meta: `${t.outbound.airline} ${t.outbound.flightNo}`, link: '/admin/travel' }))
    balances.filter((i) => i.status === 'Overdue' && i.balance > 0).forEach((i) =>
      push({ id: `inv-${i.id}`, severity: 'Medium', title: `Payment overdue — ${patient(i.patientId)?.name}`, meta: `${i.id}`, amount: i.balance, link: '/admin/payments' }))
    const order = { Urgent: 0, High: 1, Medium: 2, Low: 3 }
    alerts.sort((a, b) => order[a.severity] - order[b.severity])

    return { kpis, events, alerts, balances, thisMonth }
  }, [d])
}

export function dayLabel(v) {
  const n = diffDays(v)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  return n > 0 ? `in ${n} days` : `${-n} days ago`
}

export const todayIso = () => dayOffset(0)
