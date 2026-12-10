export * as OfficeInbox from "./office-inbox.js"

import { Context, DateTime, Effect, Layer, Schema } from "effect"
import { OfficeInbox } from "@opencode/schema/office-inbox"
import { Node } from "@opencode/util/effect/app-node"
import { LayerNode } from "@opencode/util/effect/layer-node"
import { FileSystem } from "./filesystem.js"
import { OfficeAgent } from "./office-agent.js"
import { AbsolutePath } from "./schema.js"
import { Session } from "./session.js"
import {
  AttachmentError,
  NotFoundError as SessionNotFoundError,
  PromptConflictError,
  SkillNotFoundError,
} from "./session/error.js"

export const Route = OfficeInbox.Route
export type Route = typeof Route.Type

export const Decision = OfficeInbox.Decision
export type Decision = typeof Decision.Type

export const Prompt = OfficeInbox.Prompt
export type Prompt = typeof Prompt.Type

export const Result = OfficeInbox.Result
export type Result = typeof Result.Type

export class EmptyError extends Schema.TaggedError<EmptyError>()("OfficeInbox.EmptyError", {
  directory: AbsolutePath,
  message: Schema.String,
}) {}

export class AgentNotFoundError extends Schema.TaggedError<AgentNotFoundError>()("OfficeInbox.AgentNotFoundError", {
  officeAgentID: OfficeAgent.ID,
  directory: AbsolutePath,
  message: Schema.String,
}) {}

export type Error =
  | EmptyError
  | AgentNotFoundError
  | SessionNotFoundError
  | PromptConflictError
  | AttachmentError
  | SkillNotFoundError
  | FileSystem.DirectoryNotFoundError

export interface Interface {
  readonly decide: (
    input: Pick<Prompt, "directory" | "officeAgentID">,
  ) => Effect.Effect<Decision, EmptyError | AgentNotFoundError>
  readonly prompt: (input: Prompt) => Effect.Effect<Result, Error>
}

export class Service extends Context.Service<Service, Interface>()("@opencode/OfficeInbox") {}

const layer = Layer.effect(
  Service,
  Effect.gen(function* () {
    const office = yield* OfficeAgent.Service
    const sessions = yield* Session.Service

    const decide = Effect.fn("OfficeInbox.decide")(function* (input: Pick<Prompt, "directory" | "officeAgentID">) {
      const directory = AbsolutePath.make(input.directory)
      const roster = (yield* office.list()).filter((row) => row.directory === directory)
      if (roster.length === 0)
        return yield* new EmptyError({
          directory,
          message: `No office agents in directory: ${directory}`,
        })

      if (input.officeAgentID) {
        const match = roster.find((row) => row.id === input.officeAgentID)
        if (!match)
          return yield* new AgentNotFoundError({
            officeAgentID: input.officeAgentID,
            directory,
            message: `Office agent not found in directory: ${input.officeAgentID}`,
          })
        return {
          officeAgentID: match.id,
          agentID: match.agentID,
          sessionID: match.homeSessionID,
          route: "explicit",
        } satisfies Decision
      }

      const receptionist = roster.reduce((earliest, row) =>
        DateTime.toEpochMillis(row.time.created) < DateTime.toEpochMillis(earliest.time.created) ? row : earliest,
      )
      return {
        officeAgentID: receptionist.id,
        agentID: receptionist.agentID,
        sessionID: receptionist.homeSessionID,
        route: "receptionist",
      } satisfies Decision
    })

    const prompt = Effect.fn("OfficeInbox.prompt")(function* (input: Prompt) {
      const decision = yield* decide(input)
      const inbox = yield* sessions.prompt({
        sessionID: decision.sessionID,
        id: input.id,
        text: input.text,
        files: input.files,
        agents: input.agents,
        skills: input.skills,
        metadata: input.metadata,
        delivery: input.delivery,
        resume: input.resume,
      })
      return {
        ...decision,
        inbox,
      } satisfies Result
    })

    return Service.of({
      decide,
      prompt,
    })
  }),
)

export const node: LayerNode.Provider<Service, never, typeof Node.tags.values.global> = Node.makeGlobalNode({
  service: Service,
  layer,
  deps: [OfficeAgent.node, Session.node],
})
