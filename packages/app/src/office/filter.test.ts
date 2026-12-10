import { describe, expect, test } from "bun:test"
import { isOfficeRosterAgent, officeRoster } from "./filter"

describe("officeRoster", () => {
  test("keeps office personalities and drops coding defaults", () => {
    const agents = [
      { agentID: "research-librarian", name: "Librarian" },
      { agentID: "build", name: "Build" },
      { agentID: "plan", name: "Plan" },
      { agentID: "general", name: "General" },
      { agentID: "explore", name: "Explore" },
      { agentID: "ticket-triage", name: "Triage" },
    ]

    expect(officeRoster(agents).map((agent) => agent.agentID)).toEqual([
      "research-librarian",
      "ticket-triage",
    ])
  })

  test("rejects known coding agent ids", () => {
    expect(isOfficeRosterAgent({ agentID: "build" })).toBe(false)
    expect(isOfficeRosterAgent({ agentID: "compaction" })).toBe(false)
    expect(isOfficeRosterAgent({ agentID: "office-mate" })).toBe(true)
  })
})
