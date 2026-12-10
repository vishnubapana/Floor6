export * as OfficeInbox from "./office-inbox.js"

import { Schema } from "effect"
import { Agent } from "./agent.js"
import { OfficeAgent } from "./office-agent.js"
import { PromptInput } from "./prompt-input.js"
import { AbsolutePath, optional } from "./schema.js"
import { SessionID } from "./session-id.js"
import { SessionInbox } from "./session-inbox.js"
import { SessionMessage } from "./session-message.js"

export const Route = Schema.Literals(["receptionist", "explicit"]).annotate({
  identifier: "OfficeInbox.Route",
})
export type Route = typeof Route.Type

export interface Decision extends Schema.Schema.Type<typeof Decision> {}
export const Decision = Schema.Struct({
  officeAgentID: OfficeAgent.ID,
  agentID: Agent.ID,
  sessionID: SessionID,
  route: Route,
}).annotate({ identifier: "OfficeInbox.Decision" })

export interface Prompt extends Schema.Schema.Type<typeof Prompt> {}
export const Prompt = Schema.Struct({
  directory: AbsolutePath,
  officeAgentID: OfficeAgent.ID.pipe(optional),
  id: SessionMessage.ID.pipe(optional),
  ...PromptInput.Prompt.fields,
  metadata: SessionInbox.UserPayload.fields.metadata,
  delivery: SessionInbox.Delivery.pipe(optional),
  resume: Schema.Boolean.pipe(optional),
}).annotate({ identifier: "OfficeInbox.Prompt" })

export interface Result extends Schema.Schema.Type<typeof Result> {}
export const Result = Schema.Struct({
  ...Decision.fields,
  inbox: SessionInbox.User,
}).annotate({ identifier: "OfficeInbox.Result" })
