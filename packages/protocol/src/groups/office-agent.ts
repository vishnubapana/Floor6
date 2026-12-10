import { OfficeAgent } from "@opencode/schema/office-agent"
import { Agent } from "@opencode/schema/agent"
import { Schema } from "effect"
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api"

export class OfficeAgentConflictError extends Schema.TaggedError<OfficeAgentConflictError>()(
  "OfficeAgentConflictError",
  {
    agentID: Agent.ID,
    message: Schema.String,
  },
  { httpApiStatus: 409 },
) {}

const root = "/api/office/agent"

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
  .annotateMerge(
    OpenApi.annotations({
      title: "office",
      description: "Floor6 office agent roster routes.",
    }),
  )
