import { useMemo } from 'react'
import { useStore } from '@/store/store'
import { agentMetrics } from '@/lib/agents'

const selectData = (s) => s.data
const selectSession = (s) => s.session

// What an agent may see: only their own patients, and only what has been shared with the patient.
export const AGENT_QUOTE_STATUSES = ['Sent to Patient', 'Approved', 'Rejected']
export const AGENT_REC_STATUSES = ['Sent', 'Accepted', 'Declined']

export function useAgentScope() {
  const d = useStore(selectData)
  const session = useStore(selectSession)
  return useMemo(() => {
    const agent = d.agents.find((a) => a.id === session?.refId)
    if (!agent) return { d, agent: null, patients: [], mine: () => [] }
    const patients = d.patients.filter((p) => p.agentId === agent.id)
    const ids = new Set(patients.map((p) => p.id))
    const mine = (rows) => (rows ?? []).filter((r) => ids.has(r.patientId))
    return {
      d,
      agent,
      patients,
      ids,
      mine,
      metrics: agentMetrics(agent, d),
      recommendations: mine(d.recommendations).filter((r) => AGENT_REC_STATUSES.includes(r.status)),
      quotations: mine(d.quotations).filter((q) => AGENT_QUOTE_STATUSES.includes(q.status)),
      appointments: mine(d.appointments),
      admissions: mine(d.admissions),
      updates: mine(d.treatmentUpdates),
      followUps: d.followUps.filter((f) => f.agentId === agent.id || ids.has(f.patientId)),
      commissions: d.commissions.filter((c) => c.agentId === agent.id),
      conversation: d.conversations.find((c) => c.kind === 'agent' && c.refId === agent.id),
      P: (id) => d.patients.find((p) => p.id === id),
      H: (id) => d.hospitals.find((h) => h.id === id),
      D: (id) => d.doctors.find((x) => x.id === id),
    }
  }, [d, session])
}
