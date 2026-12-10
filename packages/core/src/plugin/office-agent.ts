export * as OfficeAgentPlugin from "./office-agent.js"

import { define } from "@opencode/plugin/effect/plugin"
import { Effect, Stream } from "effect"
import { OfficeAgent } from "../office-agent.js"

export const Plugin = define({
  id: "opencode.office.agent",
  effect: Effect.fn(function* (ctx) {
    const office = yield* OfficeAgent.Service

    const hydrate = Effect.fn("OfficeAgentPlugin.hydrate")(function* () {
      const rows = yield* office.list()
      yield* ctx.agent.transform((editor) => {
        for (const row of rows) {
          OfficeAgent.materialize((id, fn) => editor.update(id, fn), row)
        }
      })
    })

    yield* hydrate()

    yield* ctx.event.subscribe().pipe(
      Stream.filter((event) => event.type === "office.agent.updated"),
      Stream.runForEach(() => hydrate()),
      Effect.forkScoped({ startImmediately: true }),
    )
  }),
})
