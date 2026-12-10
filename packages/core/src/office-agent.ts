export * as OfficeAgent from "./office-agent.js"

import { Context, DateTime, Effect, Layer, Schema, Types } from "effect"
import { Agent as AgentSchema } from "@opencode/schema/agent"
import { OfficeAgent } from "@opencode/schema/office-agent"
import { Node } from "@opencode/util/effect/app-node"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { eq } from "drizzle-orm"
import { Agent } from "./agent.js"
import { Bus } from "./bus.js"
import { Database } from "./database/database.js"
import { Location } from "./location.js"
import { LocationServiceMap } from "./location-service-map.js"
import { OfficeAgentTable } from "./office-agent/sql.js"
import { AbsolutePath } from "./schema.js"
import { Session } from "./session.js"

export const ID = OfficeAgent.ID
export type ID = typeof ID.Type

export const Info = OfficeAgent.Info
export type Info = typeof Info.Type

export const CreateInput = OfficeAgent.CreateInput
export type CreateInput = typeof CreateInput.Type

export const Event = OfficeAgent.Event

export class ConflictError extends Schema.TaggedError<ConflictError>()("OfficeAgent.ConflictError", {
  agentID: AgentSchema.ID,
  message: Schema.String,
}) {}

export type Error = ConflictError

export interface Interface {
  readonly list: () => Effect.Effect<ReadonlyArray<Info>>
  readonly create: (input: CreateInput) => Effect.Effect<Info, Error>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/OfficeAgent") {}

const DefaultStatusMessage = "Sleeping at their desk…"

const DefaultSystem = (name: string, description?: string) =>
  [
    `You are ${name}, an agent in the Floor6 virtual office.`,
    description ? `Role: ${description}` : undefined,
    "Be helpful, concise, and stay in character.",
    "Ask before taking destructive actions.",
  ]
    .filter((line): line is string => line !== undefined)
    .join("\n")

const OfficePermissions: AgentSchema.Info["permissions"] = [
  { action: "*", resource: "*", effect: "deny" },
  { action: "question", resource: "*", effect: "allow" },
  { action: "read", resource: "*", effect: "allow" },
  { action: "grep", resource: "*", effect: "allow" },
  { action: "glob", resource: "*", effect: "allow" },
  { action: "webfetch", resource: "*", effect: "allow" },
  { action: "websearch", resource: "*", effect: "allow" },
  { action: "skill", resource: "*", effect: "allow" },
  { action: "read", resource: "*.env", effect: "ask" },
  { action: "read", resource: "*.env.*", effect: "ask" },
  { action: "read", resource: "*.env.example", effect: "allow" },
  { action: "subagent", resource: "*", effect: "deny" },
  { action: "external_directory", resource: "*", effect: "allow" },
]

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const db = (yield* Database.Service).db
    const bus = yield* Bus.Service
    const sessions = yield* Session.Service
    const locations = yield* LocationServiceMap.Service

    const list = Effect.fn("OfficeAgent.list")(function* () {
      const rows = yield* db.select().from(OfficeAgentTable).all().pipe(Effect.orDie)
      return rows.map(fromRow)
    })

    const create = Effect.fn("OfficeAgent.create")(function* (input: CreateInput) {
      const agentID = AgentSchema.ID.make(agentSlug(input.name))
      const existing = yield* db
        .select({ id: OfficeAgentTable.id })
        .from(OfficeAgentTable)
        .where(eq(OfficeAgentTable.agent_id, agentID))
        .get()
        .pipe(Effect.orDie)
      if (existing)
        return yield* new ConflictError({
          agentID,
          message: `Office agent already exists: ${agentID}`,
        })

      const id = ID.create()
      const name = input.name.trim()
      const description = input.description?.trim() || undefined
      const system = input.system?.trim() || DefaultSystem(name, description)
      const statusMessage = input.statusMessage?.trim() || DefaultStatusMessage
      const avatar = input.avatar?.trim() || undefined
      const directory = AbsolutePath.make(input.directory)
      const location = Location.Ref.make({ directory })

      const { Plugin } = yield* Effect.promise(() => import("./plugin.js"))
      const context = yield* locations.contextEffect(location)
      yield* Context.get(context, Plugin.Service).awaitActivation
      const agents = Context.get(context, Agent.Service)

      yield* agents.transform((editor) => {
        materialize(editor.update, { agentID, name, description, system })
      })

      const session = yield* sessions.create({
        agent: agentID,
        location,
        title: name,
        metadata: {
          floor6: {
            officeAgentID: id,
            kind: "desk",
          },
        },
      })

      const now = Date.now()
      yield* db
        .insert(OfficeAgentTable)
        .values({
          id,
          agent_id: agentID,
          name,
          description,
          status_message: statusMessage,
          avatar,
          system,
          home_session_id: session.id,
          directory,
          time_created: now,
          time_updated: now,
        })
        .run()
        .pipe(Effect.orDie)

      yield* bus.publish(Event.Updated, {})
      return {
        id,
        agentID,
        name,
        description,
        statusMessage,
        avatar,
        system,
        homeSessionID: session.id,
        directory,
        time: {
          created: DateTime.makeUnsafe(now),
          updated: DateTime.makeUnsafe(now),
        },
      } satisfies Info
    })

    return Service.of({
      list,
      create: create as Interface["create"],
    })
  }),
)

export const node: LayerNode.Provider<Service, never, typeof Node.tags.values.global> = Node.makeGlobalNode({
  service: Service,
  layer,
  deps: [Database.node, Bus.node, Session.node, LocationServiceMap.node],
})

export function materialize(
  update: (id: AgentSchema.ID, fn: (agent: Types.DeepMutable<AgentSchema.Info>) => void) => void,
  row: {
    agentID: AgentSchema.ID
    name: string
    description?: string
    system: string
  },
) {
  update(row.agentID, (agent) => {
    agent.name = AgentSchema.Name.make(row.name)
    agent.description = row.description
    agent.system = row.system
    agent.mode = "primary"
    agent.hidden = false
    agent.permissions = [...OfficePermissions]
  })
}

function fromRow(row: typeof OfficeAgentTable.$inferSelect): Info {
  return {
    id: row.id,
    agentID: row.agent_id,
    name: row.name,
    description: row.description ?? undefined,
    statusMessage: row.status_message ?? undefined,
    avatar: row.avatar ?? undefined,
    system: row.system,
    homeSessionID: row.home_session_id,
    directory: AbsolutePath.make(row.directory),
    time: {
      created: DateTime.makeUnsafe(row.time_created),
      updated: DateTime.makeUnsafe(row.time_updated),
    },
  }
}

function agentSlug(name: string) {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
  return `office-${slug || "agent"}`
}
