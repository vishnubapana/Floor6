import { Show, createMemo, createResource, startTransition } from "solid-js"
import { createStore } from "solid-js/store"
import { useLanguage } from "@/runtime/i18n/language"
import { ServerConnection } from "@/runtime/server/registry"
import { useTabs } from "@/shell/tabs/tabs"
import { showToast } from "@/shell/notifications/toast"
import { formatServerError } from "@/runtime/server/errors"
import type { OfficeAgentInfo } from "@opencode/client/promise"
import { createHomeController } from "@/home/model"
import { officeRoster } from "./filter"
import { OfficeFloor } from "./floor"
import { SetupChat } from "./setup-chat"

export function OfficeRoute() {
  const language = useLanguage()
  const home = createHomeController()
  const tabs = useTabs()
  const [store, setStore] = createStore({ draft: "", busy: false, version: 0 })

  const serverCtx = () => home.server.focusedContext()
  const directory = createMemo(
    () =>
      home.selection.value().directory ??
      home.project.selected()?.worktree ??
      home.project.newSession()?.worktree,
  )

  const [agents] = createResource(
    () => ({
      ctx: serverCtx(),
      version: store.version,
    }),
    async (input) => {
      if (!input.ctx) return [] as OfficeAgentInfo[]
      return input.ctx.sdk.api.office.list()
    },
  )

  const loaded = () => agents.state === "ready" || agents.state === "refreshing"
  const roster = () => officeRoster((loaded() ? agents.latest : []) ?? [])

  const createAgent = async () => {
    const text = store.draft.trim()
    const ctx = serverCtx()
    const dir = directory()
    if (!text || !ctx || !dir || store.busy) return

    setStore("busy", true)
    try {
      await ctx.sdk.api.office.create({
        name: nameFromPrompt(text),
        description: text,
        system: text,
        directory: dir,
        statusMessage: language.t("office.desk.sleeping"),
      })
      setStore({ draft: "", version: store.version + 1 })
    } catch (cause) {
      showToast({
        title: language.t("office.setup.failed"),
        description: formatServerError(cause) || language.t("common.requestFailed"),
      })
    } finally {
      setStore("busy", false)
    }
  }

  const openDesk = (agent: OfficeAgentInfo) => {
    const conn = home.server.focused()
    const ctx = serverCtx()
    if (!conn || !ctx) return

    void startTransition(() => {
      const tab = tabs.addSessionTab({
        server: ServerConnection.key(conn),
        sessionId: agent.homeSessionID,
      })
      tabs.select(tab)
      ctx.projects.open(agent.directory)
      ctx.projects.touch(agent.directory)
    })
  }

  return (
    <div
      data-slot="office-panel"
      class={`
        mx-[var(--shell-inline-inset,8px)] mb-[var(--shell-bottom-inset,8px)] mt-[var(--shell-top-inset,8px)] flex min-h-0 flex-1 flex-col self-stretch overflow-hidden rounded-[10px]
        bg-v2-background-bg-base shadow-[var(--v2-elevation-raised)]
      `}
    >
      <div class="mx-auto flex min-h-0 w-full max-w-[960px] flex-1 flex-col gap-5 px-6 py-8">
        <div class="flex flex-col gap-2">
          <h1 class="text-[28px] tracking-tight text-v2-text-text-base [font-weight:530]">{language.t("office.title")}</h1>
          <p class="text-[14px] text-v2-text-text-muted [font-weight:440]">{language.t("office.subtitle")}</p>
        </div>

        <Show
          when={roster().length > 0}
          fallback={
            <SetupChat
              draft={store.draft}
              busy={store.busy}
              directory={directory()}
              onDraft={(value) => setStore("draft", value)}
              onSubmit={() => void createAgent()}
            />
          }
        >
          <div class="flex min-h-0 flex-1 flex-col gap-4">
            <p class="text-[13px] text-v2-text-text-muted [font-weight:440] [line-height:var(--line-height-compact)]">
              {language.t("office.floor.hint")}
            </p>
            <OfficeFloor
              agents={roster()}
              statusFor={(sessionID) => serverCtx()?.data.session.status(sessionID) ?? "idle"}
              onOpen={openDesk}
            />
            <SetupChat
              draft={store.draft}
              busy={store.busy}
              directory={directory()}
              onDraft={(value) => setStore("draft", value)}
              onSubmit={() => void createAgent()}
              compact
            />
          </div>
        </Show>
      </div>
    </div>
  )
}

function nameFromPrompt(text: string) {
  const line = text.split(/\n/)[0]?.trim() ?? text.trim()
  const clipped = line.slice(0, 48).trim()
  if (!clipped) return "Office agent"
  return clipped.replace(/[.!?]+$/, "") || "Office agent"
}
