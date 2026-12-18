import { useNavigate } from 'react-router-dom'
import {
  Users, UserPlus, HeartPulse, Activity, Sparkles, FileText, CalendarCheck, BedDouble, Hotel, PlaneLanding,
  CalendarClock, PhoneCall, AlarmClock, Wallet, Banknote,
} from 'lucide-react'
import { KpiCard } from '@/components/ui'
import { useMoney } from '@/i18n'

/** 15 headline metrics in three labelled rows. Every card opens the screen behind the number. */
export function KpiSection({ kpis }) {
  const navigate = useNavigate()
  const money = useMoney()
  const go = (path) => () => navigate(`/admin/${path}`)

  const rows = [
    {
      title: 'Patient pipeline',
      cards: [
        { label: 'Total patients', value: kpis.totalPatients, icon: Users, trend: 12.4, onClick: go('patients') },
        { label: 'New enquiries', value: kpis.newEnquiries, icon: UserPlus, trend: kpis.enquiryTrend, onClick: go('patients') },
        { label: 'Active patients', value: kpis.activePatients, icon: HeartPulse, trend: 8.3, onClick: go('cases') },
        { label: 'Active treatment cases', value: kpis.activeTreatment, icon: Activity, trend: 5.1, onClick: go('treatment-tracking') },
        { label: 'Awaiting hospital recommendation', value: kpis.awaitingRecommendation, icon: Sparkles, trend: -12, goodWhen: 'down', onClick: go('recommendations') },
      ],
    },
    {
      title: 'In care right now',
      cards: [
        { label: 'Pending quotations', value: kpis.pendingQuotations, icon: FileText, trend: 4, goodWhen: 'down', onClick: go('quotations') },
        { label: 'Confirmed admissions', value: kpis.confirmedAdmissions, icon: CalendarCheck, trend: 20, onClick: go('admissions') },
        { label: 'Patients in hospital', value: kpis.inHospital, icon: BedDouble, hint: 'admitted today', onClick: go('treatment-tracking') },
        { label: 'Staying in accommodation', value: kpis.inAccommodation, icon: Hotel, hint: 'checked in', onClick: go('accommodation') },
        { label: 'Upcoming arrivals', value: kpis.upcomingArrivals, icon: PlaneLanding, hint: 'next 7 days', accent: 'gold', onClick: go('travel') },
      ],
    },
    {
      title: 'Follow-ups and finance',
      cards: [
        { label: 'Upcoming appointments', value: kpis.upcomingAppointments, icon: CalendarClock, hint: 'next 7 days', onClick: go('consultations') },
        { label: 'Follow-ups due today', value: kpis.followUpsToday, icon: PhoneCall, hint: 'calls and messages', onClick: go('follow-ups') },
        { label: 'Overdue follow-ups', value: kpis.overdueFollowUps, icon: AlarmClock, trend: 14, goodWhen: 'down', accent: 'rose', onClick: go('follow-ups') },
        { label: 'Pending payments', value: money(kpis.pendingPayments, { compact: true }), icon: Wallet, trend: -6.2, goodWhen: 'down', accent: 'gold', onClick: go('payments') },
        { label: 'Revenue this month', value: money(kpis.monthlyRevenue, { compact: true }), icon: Banknote, trend: kpis.revenueTrend, onClick: go('reports') },
      ],
    },
  ]

  return (
    <div className="space-y-5">
      {rows.map((row) => (
        <section key={row.title} aria-label={row.title}>
          <h2 className="mb-2.5 text-[13px] font-semibold text-ink-500">{row.title}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 sm:[&>*:last-child]:col-span-1">
            {row.cards.map((c) => <KpiCard key={c.label} {...c} />)}
          </div>
        </section>
      ))}
    </div>
  )
}
