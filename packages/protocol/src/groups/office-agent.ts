import { OfficeAgent } from "@opencode/schema/office-agent"
import { OfficeInbox } from "@opencode/schema/office-inbox"
import { Agent } from "@opencode/schema/agent"
import { AbsolutePath } from "@opencode/schema/schema"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"
import { ConflictError, InvalidRequestError, LocationNotFoundError, SessionNotFoundError } from "../errors.js"

export class OfficeAgentConflictError extends Schema.TaggedError<OfficeAgentConflictError>()(
  "OfficeAgentConflictError",
  {
    agentID: Agent.ID,
    message: Schema.String,
  },
  { httpApiStatus: 409 },
) {}

export class OfficeInboxEmptyError extends Schema.TaggedError<OfficeInboxEmptyError>()(
  "OfficeInboxEmptyError",
  {
    directory: AbsolutePath,
    message: Schema.String,
  },
  { httpApiStatus: 404 },
) {}

export class OfficeInboxAgentNotFoundError extends Schema.TaggedError<OfficeInboxAgentNotFoundError>()(
  "OfficeInboxAgentNotFoundError",
  {
    officeAgentID: OfficeAgent.ID,
    directory: AbsolutePath,
    message: Schema.String,
  },
  { httpApiStatus: 404 },
) {}

const root = "/api/office/agent"
const inbox = "/api/office/inbox"

export const OfficeAgentGroup = HttpApiGroup.make("server.office")
  .add(
    HttpApiEndpoint.get("office.list", root, {
      success: Schema.Array(OfficeAgent.Info),
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "office.list",
        summary: "List office agents",
        description: "Return the Floor6 office roster persisted in the server database.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("office.create", root, {
      payload: OfficeAgent.CreateInput,
      success: OfficeAgent.Info,
      error: OfficeAgentConflictError,
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "office.create",
        summary: "Create office agent",
        description:
          "Create a Floor6 office personality, register it as a runtime agent at the given directory, and open its home desk session.",
      }),
    ),
  )
  .add(
    HttpApiEndpoint.post("office.inbox.prompt", inbox, {
      payload: OfficeInbox.Prompt,
      success: OfficeInbox.Result,
      error: [
        OfficeInboxEmptyError,
        OfficeInboxAgentNotFoundError,
        SessionNotFoundError,
        ConflictError,
        InvalidRequestError,
        LocationNotFoundError,
      ],
    }).annotateMerge(
      OpenApi.annotations({
        identifier: "office.inbox.prompt",
        summary: "Triage office inbox prompt",
        description:
          "Route a main-chat prompt to the receptionist desk (or an explicit office agent), then admit it through Session.prompt without a second session_inbox.",
      }),
    ),
  )
  .annotateMerge(
    OpenApi.annotations({
      title: "office",
      description: "Floor6 office agent roster and inbox triage routes.",
    }),
  )
