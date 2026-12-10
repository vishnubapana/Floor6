export * as OfficeAgent from "./office-agent.js"

import { Schema } from "effect"
import { Agent } from "./agent.js"
import { ephemeral, inventory } from "./event.js"
import { ascending } from "./identifier.js"
import { AbsolutePath, DateTimeUtcFromMillis, optional, statics } from "./schema.js"
import { SessionID } from "./session-id.js"

export const ID = Schema.String.pipe(
  Schema.brand("OfficeAgent.ID"),
  Schema.annotate({ identifier: "OfficeAgent.ID" }),
  statics((schema) => ({ create: () => schema.make("ofa_" + ascending()) })),
)
export type ID = typeof ID.Type

export interface Info extends Schema.Schema.Type<typeof Info> {}
export const Info = Schema.Struct({
  id: ID,
  agentID: Agent.ID,
  name: Schema.String,
  description: Schema.String.pipe(optional),
  statusMessage: Schema.String.pipe(optional),
  avatar: Schema.String.pipe(optional),
  system: Schema.String,
  homeSessionID: SessionID,
  directory: AbsolutePath,
  time: Schema.Struct({
    created: DateTimeUtcFromMillis,
    updated: DateTimeUtcFromMillis,
  }),
}).annotate({ identifier: "OfficeAgent.Info" })

export interface CreateInput extends Schema.Schema.Type<typeof CreateInput> {}
export const CreateInput = Schema.Struct({
  name: Schema.String.pipe(Schema.check(Schema.isNonEmpty())),
  description: Schema.String.pipe(optional),
  statusMessage: Schema.String.pipe(optional),
  avatar: Schema.String.pipe(optional),
  system: Schema.String.pipe(optional),
  directory: AbsolutePath,
}).annotate({ identifier: "OfficeAgent.CreateInput" })

const Updated = ephemeral({ type: "office.agent.updated", schema: {} })

export const Event = {
  Updated,
  Definitions: inventory(Updated),
}
