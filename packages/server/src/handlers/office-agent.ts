import { OfficeAgent } from "@opencode/core/office-agent"
import { OfficeAgentConflictError } from "@opencode/protocol/groups/office-agent"
import { Effect } from "effect"
import { HttpApiBuilder } from "effect/http-api"
import { Api } from "../api"

export const OfficeAgentHandler = HttpApiBuilder.group(Api, "server.office", (handlers) =>
  Effect.gen(function* () {
    const office = yield* OfficeAgent.Service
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
  }),
)
