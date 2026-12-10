import { describe, expect } from "bun:test"
import { DateTime, Effect, Layer } from "effect"
import { Agent } from "@opencode/schema/agent"
import { OfficeAgent as OfficeAgentSchema } from "@opencode/schema/office-agent"
import { AppNodeBuilder } from "@opencode/core/effect/app-node-builder"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { Database } from "@opencode/core/database/database"
import { Bus } from "@opencode/core/bus"
import { Location } from "@opencode/core/location"
import { LocationServiceMap } from "@opencode/core/location-service-map"
import { OfficeAgent } from "@opencode/core/office-agent"
import { OfficeAgentTable } from "@opencode/core/office-agent/sql"
import { OfficeInbox } from "@opencode/core/office-inbox"
import { AbsolutePath } from "@opencode/core/schema"
import { Session } from "@opencode/core/session"
import { SessionExecution } from "@opencode/core/session/execution"
import { SessionProjector } from "@opencode/core/session/projector"
import { SessionStore } from "@opencode/core/session/store"
import { promptLocationNode } from "./fixture/prompt-location"
import { testEffect } from "./lib/effect"

const wakeCalls: Session.ID[] = []
const execution = Layer.succeed(
  SessionExecution.Service,
  SessionExecution.Service.of({
    active: Effect.sync(() => new Set<Session.ID>()),
    isActive: () => Effect.succeed(false),
    resume: () => Effect.void,
    interrupt: () => Effect.succeed(false),
    wake: (sessionID) =>
      Effect.sync(() => {
        wakeCalls.push(sessionID)
      }),
    awaitIdle: () => Effect.void,
  }),
)

const it = testEffect(
  AppNodeBuilder.build(
    LayerNode.group([
      Database.node,
      Bus.node,
      SessionProjector.node,
      SessionStore.node,
      Session.node,
      OfficeAgent.node,
      OfficeInbox.node,
    ]),
    [
      Bus.node.replace(Bus.configured({ persist: true })),
      SessionExecution.node.replace(execution),
      LocationServiceMap.node.replace(promptLocationNode),
    ],
  ),
)

const directory = AbsolutePath.make("/office")
const otherDirectory = AbsolutePath.make("/other")

function seedAgent(input: {
  id: OfficeAgentSchema.ID
  agentID: Agent.ID
  name: string
  homeSessionID: Session.ID
  directory: AbsolutePath
  created: number
}) {
  return Database.Service.use(({ db }) =>
    db
      .insert(OfficeAgentTable)
      .values({
        id: input.id,
        agent_id: input.agentID,
        name: input.name,
        description: undefined,
        status_message: "Sleeping at their desk…",
        avatar: undefined,
        system: `You are ${input.name}.`,
        home_session_id: input.homeSessionID,
        directory: input.directory,
        time_created: input.created,
        time_updated: input.created,
      })
      .run()
      .pipe(Effect.orDie),
  )
}

describe("OfficeInbox", () => {
  it.effect("routes main-chat prompts to the earliest office agent as receptionist", () =>
    Effect.gen(function* () {
      wakeCalls.length = 0
      const sessions = yield* Session.Service
      const inbox = yield* OfficeInbox.Service
      const location = Location.Ref.make({ directory })

      const first = yield* sessions.create({
        agent: Agent.ID.make("office-receptionist"),
        location,
        title: "Receptionist",
      })
      const second = yield* sessions.create({
        agent: Agent.ID.make("office-researcher"),
        location,
        title: "Researcher",
      })

      const receptionistID = OfficeAgentSchema.ID.make("ofa_receptionist")
      const researcherID = OfficeAgentSchema.ID.make("ofa_researcher")
      yield* seedAgent({
        id: receptionistID,
        agentID: Agent.ID.make("office-receptionist"),
        name: "Receptionist",
        homeSessionID: first.id,
        directory,
        created: 1_000,
      })
      yield* seedAgent({
        id: researcherID,
        agentID: Agent.ID.make("office-researcher"),
        name: "Researcher",
        homeSessionID: second.id,
        directory,
        created: 2_000,
      })

      const decision = yield* inbox.decide({ directory })
      expect(decision).toEqual({
        officeAgentID: receptionistID,
        agentID: Agent.ID.make("office-receptionist"),
        sessionID: first.id,
        route: "receptionist",
      })

      const result = yield* inbox.prompt({
        directory,
        text: "Who should handle this ticket?",
      })
      expect(result.route).toBe("receptionist")
      expect(result.sessionID).toBe(first.id)
      expect(result.officeAgentID).toBe(receptionistID)
      expect(result.inbox.type).toBe("user")
      expect(result.inbox.payload.text).toBe("Who should handle this ticket?")
      expect(wakeCalls).toEqual([first.id])

      const pending = yield* sessions.inbox(first.id)
      expect(pending.map((item) => item.id)).toEqual([result.inbox.id])
      expect((yield* sessions.inbox(second.id)).length).toBe(0)
    }),
  )

  it.effect("routes explicit officeAgentID to that desk", () =>
    Effect.gen(function* () {
      wakeCalls.length = 0
      const sessions = yield* Session.Service
      const inbox = yield* OfficeInbox.Service
      const location = Location.Ref.make({ directory })

      const first = yield* sessions.create({
        agent: Agent.ID.make("office-front"),
        location,
        title: "Front desk",
      })
      const specialist = yield* sessions.create({
        agent: Agent.ID.make("office-specialist"),
        location,
        title: "Specialist",
      })

      const frontID = OfficeAgentSchema.ID.make("ofa_front")
      const specialistID = OfficeAgentSchema.ID.make("ofa_specialist")
      yield* seedAgent({
        id: frontID,
        agentID: Agent.ID.make("office-front"),
        name: "Front desk",
        homeSessionID: first.id,
        directory,
        created: DateTime.toEpochMillis(DateTime.makeUnsafe(1)),
      })
      yield* seedAgent({
        id: specialistID,
        agentID: Agent.ID.make("office-specialist"),
        name: "Specialist",
        homeSessionID: specialist.id,
        directory,
        created: DateTime.toEpochMillis(DateTime.makeUnsafe(2)),
      })

      const result = yield* inbox.prompt({
        directory,
        officeAgentID: specialistID,
        text: "Ask the specialist",
        resume: false,
      })
      expect(result.route).toBe("explicit")
      expect(result.sessionID).toBe(specialist.id)
      expect(result.officeAgentID).toBe(specialistID)
      expect(wakeCalls).toEqual([])
      expect((yield* sessions.inbox(specialist.id)).map((item) => item.id)).toEqual([result.inbox.id])
    }),
  )

  it.effect("fails when the office roster is empty for the directory", () =>
    Effect.gen(function* () {
      const inbox = yield* OfficeInbox.Service
      const error = yield* inbox.decide({ directory: otherDirectory }).pipe(Effect.flip)
      expect(error._tag).toBe("OfficeInbox.EmptyError")
    }),
  )

  it.effect("fails when an explicit office agent is missing from the directory roster", () =>
    Effect.gen(function* () {
      const sessions = yield* Session.Service
      const inbox = yield* OfficeInbox.Service
      const location = Location.Ref.make({ directory })
      const home = yield* sessions.create({
        agent: Agent.ID.make("office-only"),
        location,
        title: "Only",
      })
      yield* seedAgent({
        id: OfficeAgentSchema.ID.make("ofa_only"),
        agentID: Agent.ID.make("office-only"),
        name: "Only",
        homeSessionID: home.id,
        directory,
        created: 10,
      })

      const error = yield* inbox
        .decide({
          directory,
          officeAgentID: OfficeAgentSchema.ID.make("ofa_missing"),
        })
        .pipe(Effect.flip)
      expect(error._tag).toBe("OfficeInbox.AgentNotFoundError")
    }),
  )
})
