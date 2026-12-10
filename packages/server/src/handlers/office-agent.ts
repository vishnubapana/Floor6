import { OfficeAgent } from "@opencode/core/office-agent"
import { OfficeInbox } from "@opencode/core/office-inbox"
import {
  OfficeAgentConflictError,
  OfficeInboxAgentNotFoundError,
  OfficeInboxEmptyError,
} from "@opencode/protocol/groups/office-agent"
import {
  ConflictError,
  InvalidRequestError,
  LocationNotFoundError,
  SessionNotFoundError,
} from "@opencode/protocol/errors"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"

export const OfficeAgentHandler = HttpApiBuilder.group(Api, "server.office", (handlers) =>
  Effect.gen(function* () {
    const office = yield* OfficeAgent.Service
    const inbox = yield* OfficeInbox.Service
    return handlers
      .handle("office.list", () => office.list())
      .handle("office.create", (ctx) =>
        office.create(ctx.payload).pipe(
          Effect.mapError(
            (error) =>
              new OfficeAgentConflictError({
                agentID: error.agentID,
                message: error.message,
              }),
          ),
        ),
      )
      .handle("office.inbox.prompt", (ctx) =>
        inbox.prompt(ctx.payload).pipe(
          Effect.catchTag("OfficeInbox.EmptyError", (error) =>
            Effect.fail(
              new OfficeInboxEmptyError({
                directory: error.directory,
                message: error.message,
              }),
            ),
          ),
          Effect.catchTag("OfficeInbox.AgentNotFoundError", (error) =>
            Effect.fail(
              new OfficeInboxAgentNotFoundError({
                officeAgentID: error.officeAgentID,
                directory: error.directory,
                message: error.message,
              }),
            ),
          ),
          Effect.catchTag("Session.NotFoundError", (error) =>
            Effect.fail(
              new SessionNotFoundError({
                sessionID: error.sessionID,
                message: `Session not found: ${error.sessionID}`,
              }),
            ),
          ),
          Effect.catchTag("Session.PromptConflictError", (error) =>
            Effect.fail(
              new ConflictError({
                message: `Prompt message ID conflicts with an existing durable record: ${error.messageID}`,
                resource: error.messageID,
              }),
            ),
          ),
          Effect.catchTag("Session.AttachmentError", (error) =>
            Effect.fail(new InvalidRequestError({ message: error.message, field: "files" })),
          ),
          Effect.catchTag("Session.SkillNotFoundError", (error) =>
            Effect.fail(new InvalidRequestError({ message: `Skill not found: ${error.skill}`, field: "skills" })),
          ),
          Effect.catchTag("FileSystem.DirectoryNotFoundError", (error) =>
            Effect.fail(
              new LocationNotFoundError({
                location: { directory: error.directory },
                message: `Location not found: ${error.directory}`,
              }),
            ),
          ),
        ),
      )
  }),
)
