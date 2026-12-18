import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { UserPlus, Download } from 'lucide-react'
import { useStore } from '@/store/store'
import { useT, useMoney } from '@/i18n'
import { downloadCSV } from '@/lib/export'
import { Button, PageHeader, useToast } from '@/components/ui'
import { QuickEnquiryModal } from '@/components/patients/PatientModals'
import { useOverviewData } from './overview/useOverviewData'
import { KpiSection } from './overview/KpiSection'
import { TodayOperations } from './overview/TodayOperations'
import { NeedsAttention } from './overview/NeedsAttention'
import { EnquiriesChart, FunnelChart, RevenueChart, CaseStatusChart, CountryChart, CategoryChart, AgentChart, HospitalPerformance } from './overview/OverviewCharts'
import { RecentPatients } from './overview/RecentPatients'

const selectSession = (s) => s.session

const gregorian = () => new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const hijri = () => {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  } catch {
    return ''
  }
}

export default function Overview() {
  const t = useT()
  const toast = useToast()
  const money = useMoney()
  const navigate = useNavigate()
  const session = useStore(selectSession)
  const { kpis, events, alerts } = useOverviewData()
  const [enquiryOpen, setEnquiryOpen] = useState(false)

  const exportSummary = () => {
    const rows = [
      ['Total patients', kpis.totalPatients], ['New enquiries', kpis.newEnquiries], ['Active patients', kpis.activePatients],
      ['Active treatment cases', kpis.activeTreatment], ['Awaiting hospital recommendation', kpis.awaitingRecommendation],
      ['Pending quotations', kpis.pendingQuotations], ['Confirmed admissions', kpis.confirmedAdmissions], ['Patients in hospital', kpis.inHospital],
      ['Staying in accommodation', kpis.inAccommodation], ['Upcoming arrivals (7 days)', kpis.upcomingArrivals],
      ['Upcoming appointments (7 days)', kpis.upcomingAppointments], ['Follow-ups due today', kpis.followUpsToday],
      ['Overdue follow-ups', kpis.overdueFollowUps], [`Pending payments (${money.currency})`, money(kpis.pendingPayments)],
      [`Revenue this month (${money.currency})`, money(kpis.monthlyRevenue)],
    ].map(([metric, value]) => ({ metric, value }))
    downloadCSV(`overview-${new Date().toISOString().slice(0, 10)}.csv`, rows, [{ key: 'metric', header: 'Metric' }, { key: 'value', header: 'Value' }])
    toast('Summary exported', { description: '15 metrics downloaded as CSV' })
  }

  const firstName = session?.name?.split(' ')[0] ?? ''

  return (
    <div className="animate-fade-in space-y-8">
      <PageHeader
        className="!mb-0"
        title={t('portal.welcome', { name: firstName })}
        description={`${gregorian()}${hijri() ? ` · ${hijri()}` : ''} — ${events.length} operations today, ${alerts.length} items need attention.`}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportSummary}>Export summary</Button>
            <Button icon={UserPlus} onClick={() => setEnquiryOpen(true)}>New enquiry</Button>
          </>
        }
      />

      <KpiSection kpis={kpis} />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[1.65fr_1fr]">
        <TodayOperations events={events} />
        <NeedsAttention alerts={alerts} />
      </div>

      <section aria-label="Analytics" className="space-y-5">
        <div className="flex items-end justify-between">
          <h2 className="text-lg font-bold text-ink-900">Performance</h2>
          <button onClick={() => navigate('/admin/reports')} className="text-[13px] font-semibold text-brand-700 hover:underline">Open Reports & Analytics</button>
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2"><EnquiriesChart /></div>
          <FunnelChart />
          <div className="lg:col-span-2"><RevenueChart /></div>
          <CaseStatusChart />
          <CountryChart />
          <CategoryChart />
          <AgentChart />
        </div>
        <HospitalPerformance />
      </section>

      <RecentPatients />

      <QuickEnquiryModal open={enquiryOpen} onClose={() => setEnquiryOpen(false)} onCreated={(p) => navigate(`/admin/cases/${p.id}`)} />
    </div>
  )
}
