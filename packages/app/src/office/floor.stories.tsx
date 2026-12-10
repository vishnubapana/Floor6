import type { OfficeAgentInfo } from "@opencode/client/promise"
import { createSignal } from "solid-js"
import { OfficeFloor } from "./floor"

const fixtures: OfficeAgentInfo[] = [
  {
    id: "ofa_librarian",
    agentID: "research-librarian",
    name: "Librarian",
    description: "Prefers primary sources",
    statusMessage: "Dreaming about card catalogs…",
    system: "You are a research librarian.",
    homeSessionID: "ses_librarian",
    directory: "/tmp/floor6",
    time: { created: Date.now(), updated: Date.now() },
  },
  {
    id: "ofa_triage",
    agentID: "ticket-triage",
    name: "Triage",
    statusMessage: "Napping beside the inbox…",
    system: "You triage tickets.",
    homeSessionID: "ses_triage",
    directory: "/tmp/floor6",
    time: { created: Date.now(), updated: Date.now() },
  },
  {
    id: "ofa_scribe",
    agentID: "meeting-scribe",
    name: "Scribe",
    statusMessage: "Counting sheep in bullet points…",
    system: "You take meeting notes.",
    homeSessionID: "ses_scribe",
    directory: "/tmp/floor6",
    time: { created: Date.now(), updated: Date.now() },
  },
  {
    id: "ofa_build",
    agentID: "build",
    name: "Build",
    system: "Coding agent",
    homeSessionID: "ses_build",
    directory: "/tmp/floor6",
    time: { created: Date.now(), updated: Date.now() },
  },
]

export default {
  title: "App/Office/Floor",
  id: "app-office-floor",
  component: OfficeFloor,
}

export const SleepingAndAwake = {
  globals: { theme: "dark" },
  render: () => {
    const [running] = createSignal(new Set(["ses_triage"]))
    const agents = fixtures.filter((agent) => agent.agentID !== "build")

    return (
      <div class="min-h-[560px] bg-v2-background-bg-base p-6">
        <OfficeFloor
          agents={agents}
          statusFor={(sessionID) => (running().has(sessionID) ? "running" : "idle")}
          onOpen={() => undefined}
        />
      </div>
    )
  },
}
