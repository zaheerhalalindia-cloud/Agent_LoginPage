import { useEffect, useMemo, useState } from 'react'
import { Navigate, useParams, useSearchParams } from 'react-router-dom'
import { Tabs, Select } from '@/components/ui'
import { PatientWizard } from '@/components/patients/PatientWizard'
import { AssignTeamModal, ScheduleFollowUpModal } from '@/components/patients/PatientModals'
import { useCaseData } from './kit'
import { CaseHeader } from './CaseHeader'
import { JourneySection, UpdateStatusModal } from './StagePanel'
import {
  OverviewTab, MedicalTab, DocumentsTab, RecommendationsTab, ConsultationsTab, TreatmentPlanTab, QuotationsTab, AdmissionTab, TreatmentProgressTab, DischargeTab,
} from './tabs/ClinicalTabs'
import { TravelTab, VisaTab, AccommodationTab, TransportationTab, HospitalityTab } from './tabs/ConciergeTabs'
import { CommunicationTab, FollowUpsTab, PaymentsTab, ExpensesTab, FeedbackTab, ActivityTab } from './tabs/EngagementTabs'

/** The 21 case tabs, in the order the operations team works through a case. */
const TABS = [
  ['overview', 'Overview', OverviewTab],
  ['medical', 'Medical Profile', MedicalTab],
  ['documents', 'Documents', DocumentsTab, (c) => c.patient.documents?.length],
  ['recommendations', 'Hospital Recommendations', RecommendationsTab, (c) => c.recommendations.length],
  ['consultations', 'Consultations', ConsultationsTab, (c) => c.appointments.length],
  ['treatment-plan', 'Treatment Plan', TreatmentPlanTab],
  ['quotations', 'Quotations', QuotationsTab, (c) => c.quotations.length],
  ['travel', 'Travel', TravelTab],
  ['visa', 'Visa', VisaTab],
  ['accommodation', 'Accommodation', AccommodationTab, (c) => c.accommodations.length],
  ['transportation', 'Transportation', TransportationTab, (c) => c.transports.length],
  ['hospitality', 'Hospitality', HospitalityTab, (c) => c.hospitality.length],
  ['admission', 'Admission', AdmissionTab],
  ['treatment', 'Treatment Progress', TreatmentProgressTab, (c) => c.updates.length],
  ['communication', 'Communication', CommunicationTab],
  ['follow-ups', 'Follow-ups', FollowUpsTab, (c) => c.followUps.filter((f) => f.stage !== 'Completed').length],
  ['payments', 'Payments', PaymentsTab, (c) => c.payments.length],
  ['expenses', 'Expenses', ExpensesTab, (c) => c.expenses.length],
  ['discharge', 'Discharge', DischargeTab],
  ['feedback', 'Feedback', FeedbackTab, (c) => c.feedback.length + c.complaints.length],
  ['activity', 'Activity Timeline', ActivityTab],
]

export default function CaseWorkspace() {
  const { id } = useParams()
  const [params, setParams] = useSearchParams()
  const c = useCaseData(id)
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : 'overview'
  const [wizard, setWizard] = useState(null) // step to open the wizard at
  const [assign, setAssign] = useState(false)
  const [follow, setFollow] = useState(false)
  const [statusOpen, setStatusOpen] = useState(false)

  useEffect(() => { if (c.patient) document.title = `${c.patient.name} · Case · Halal Medical Tourism` }, [c.patient?.name]) // eslint-disable-line react-hooks/exhaustive-deps

  const tabs = useMemo(() => TABS.map(([value, label, , count]) => ({ value, label, count: count ? count(c) || undefined : undefined })), [c])

  if (!c.patient) return <Navigate to="/admin/cases" replace />

  const goTab = (value) => {
    const next = new URLSearchParams(params)
    if (value === 'overview') next.delete('tab'); else next.set('tab', value)
    setParams(next, { replace: true })
  }
  const Active = TABS.find(([k]) => k === tab)[2]

  return (
    <div className="animate-fade-in space-y-6">
      <CaseHeader
        patient={c.patient}
        onEdit={() => setWizard(0)}
        onAssign={() => setAssign(true)}
        onFollowUp={() => setFollow(true)}
        onStatus={() => setStatusOpen(true)}
      />
      <JourneySection patient={c.patient} />

      <div>
        <div className="sticky top-16 z-20 -mx-4 bg-canvas/95 px-4 pt-1 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="hidden md:block"><Tabs tabs={tabs} value={tab} onChange={goTab} /></div>
          <div className="pb-3 md:hidden">
            <Select value={tab} onChange={(e) => goTab(e.target.value)} options={tabs.map((t) => ({ value: t.value, label: t.count ? `${t.label} (${t.count})` : t.label }))} />
          </div>
        </div>
        <div className="pt-5" key={tab}>
          <Active c={c} goTab={goTab} onEdit={(step) => setWizard(step ?? 0)} />
        </div>
      </div>

      <PatientWizard open={wizard != null} initialStep={wizard ?? 0} patient={c.patient} onClose={() => setWizard(null)} />
      <AssignTeamModal patient={assign ? c.patient : null} onClose={() => setAssign(false)} />
      <ScheduleFollowUpModal patient={follow ? c.patient : null} onClose={() => setFollow(false)} />
      <UpdateStatusModal patient={c.patient} open={statusOpen} onClose={() => setStatusOpen(false)} />
    </div>
  )
}
