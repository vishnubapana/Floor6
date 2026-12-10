/** Built-in coding agents that must never appear on the Floor6 office floor. */
const CODING_AGENT_IDS = new Set([
  "build",
  "plan",
  "general",
  "explore",
  "compaction",
  "title",
  "summary",
])

export function isOfficeRosterAgent(agent: { agentID: string }) {
  return !CODING_AGENT_IDS.has(agent.agentID)
}

export function officeRoster<T extends { agentID: string }>(agents: ReadonlyArray<T>) {
  return agents.filter(isOfficeRosterAgent)
}
