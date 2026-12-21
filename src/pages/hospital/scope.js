import { useMemo } from 'react'
import { useStore, actions, getState } from '@/store/store'

const selectData = (s) => s.data
const selectSession = (s) => s.session

/**
 * A hospital only sees cases shared with it: patients matched to it, or patients it was asked
 * to review (recommendation, quotation or appointment). Contact details are never exposed and
 * medical documents only appear when the patient has given consent.
 */
export function useHospitalScope() {
  const d = useStore(selectData)
  const session = useStore(selectSession)
  return useMemo(() => {
    const hospital = d.hospitals.find((h) => h.id === session?.refId)
    if (!hospital) return { d, hospital: null, cases: [] }
    const hid = hospital.id
    const sharedIds = new Set([
      ...d.patients.filter((p) => p.hospitalId === hid).map((p) => p.id),
      ...d.recommendations.filter((r) => r.hospitalId === hid && r.status !== 'Declined').map((r) => r.patientId),
      ...d.quotations.filter((q) => q.hospitalId === hid).map((q) => q.patientId),
      ...d.appointments.filter((a) => a.hospitalId === hid).map((a) => a.patientId),
    ])
    const cases = d.patients.filter((p) => sharedIds.has(p.id))
    const at = (rows) => (rows ?? []).filter((r) => r.hospitalId === hid)
    return {
      d,
      hospital,
      cases,
      isMatched: (p) => p.hospitalId === hid,
      enquiries: cases.filter((p) => p.hospitalId !== hid && !p.hospitalReview?.[hid]?.decision),
      quotations: at(d.quotations),
      appointments: at(d.appointments).sort((a, b) => new Date(a.date) - new Date(b.date)),
      admissions: at(d.admissions),
      discharges: at(d.discharges),
      doctors: d.doctors.filter((x) => x.hospitalId === hid),
      updates: d.treatmentUpdates.filter((u) => sharedIds.has(u.patientId)),
      P: (id) => d.patients.find((p) => p.id === id),
      D: (id) => d.doctors.find((x) => x.id === id),
    }
  }, [d, session])
}

/** Every document a hospital opens is written to the patient's audit trail. */
export function logDocumentAccess(patientId, docName) {
  const s = getState()
  actions.logActivity(patientId, 'Document viewed by hospital', docName, `${s.session?.name} (${s.session?.title})`)
}
