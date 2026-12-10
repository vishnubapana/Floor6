import { For } from "solid-js"
import type { OfficeAgentInfo } from "@opencode/client/promise"
import { OfficeDesk } from "./desk"
import { floorSlot } from "./layout"
import "./office.css"

export function OfficeFloor(props: {
  agents: ReadonlyArray<OfficeAgentInfo>
  statusFor: (sessionID: string) => "idle" | "running"
  onOpen: (agent: OfficeAgentInfo) => void
}) {
  return (
    <div data-component="office-floor" data-slot="office-floor" class="relative min-h-[min(62vh,560px)] w-full flex-1">
      <div data-component="office-floor-orb" />
      <For each={props.agents}>
        {(agent, index) => (
          <OfficeDesk
            agent={agent}
            status={props.statusFor(agent.homeSessionID)}
            slot={floorSlot(agent.id, index(), props.agents.length)}
            onOpen={() => props.onOpen(agent)}
          />
        )}
      </For>
    </div>
  )
}
