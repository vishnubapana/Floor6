import { For, Show, createMemo, createResource, createSignal, startTransition } from "solid-js"
import { useLanguage } from "@/runtime/i18n/language"
import { ServerConnection } from "@/runtime/server/registry"
import { useTabs } from "@/shell/tabs/tabs"
import { showToast } from "@/shell/notifications/toast"
import { formatServerError } from "@/runtime/server/errors"
import type { OfficeAgentInfo } from "@opencode/client/promise"
import { createHomeController } from "@/home/model"

export function OfficeRoute() {
  const language = useLanguage()
  const home = createHomeController()
  const tabs = useTabs()
  const [draft, setDraft] = createSignal("")
  const [busy, setBusy] = createSignal(false)
  const [version, setVersion] = createSignal(0)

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
      version: version(),
    }),
    async (input) => {
      if (!input.ctx) return [] as OfficeAgentInfo[]
      return input.ctx.sdk.api.office.list()
    },
  )

  const loaded = () => agents.state === "ready" || agents.state === "refreshing"
  const roster = () => (loaded() ? agents.latest : []) ?? []

  const createAgent = async () => {
    const text = draft().trim()
    const ctx = serverCtx()
    const dir = directory()
    if (!text || !ctx || !dir || busy()) return

    setBusy(true)
    try {
      await ctx.sdk.api.office.create({
        name: nameFromPrompt(text),
        description: text,
        system: text,
        directory: dir,
        statusMessage: language.t("office.desk.sleeping"),
      })
      setDraft("")
      setVersion((value) => value + 1)
    } catch (cause) {
      showToast({
        title: language.t("office.setup.failed"),
        description: formatServerError(cause) || language.t("common.requestFailed"),
      })
    } finally {
      setBusy(false)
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
      <div class="mx-auto flex min-h-0 w-full max-w-[720px] flex-1 flex-col gap-6 px-6 py-10">
        <div class="flex flex-col gap-2">
          <h1 class="text-[28px] tracking-tight text-v2-text-text-base [font-weight:530]">{language.t("office.title")}</h1>
          <p class="text-[14px] text-v2-text-text-muted [font-weight:440]">{language.t("office.subtitle")}</p>
        </div>

        <Show
          when={roster().length > 0}
          fallback={
            <SetupChat
              draft={draft()}
              busy={busy()}
              directory={directory()}
              onDraft={setDraft}
              onSubmit={() => void createAgent()}
            />
          }
        >
          <div class="flex flex-col gap-4">
            <p class="text-[13px] text-v2-text-text-muted [font-weight:440]">{language.t("office.floor.hint")}</p>
            <div class="grid gap-3 sm:grid-cols-2">
              <For each={roster()}>
                {(agent) => (
                  <DeskCard
                    agent={agent}
                    status={serverCtx()?.data.session.status(agent.homeSessionID) ?? "idle"}
                    onOpen={() => openDesk(agent)}
                  />
                )}
              </For>
            </div>
            <SetupChat
              draft={draft()}
              busy={busy()}
              directory={directory()}
              onDraft={setDraft}
              onSubmit={() => void createAgent()}
              compact
            />
          </div>
        </Show>
      </div>
    </div>
  )
}

function DeskCard(props: {
  agent: OfficeAgentInfo
  status: "idle" | "running"
  onOpen: () => void
}) {
  const language = useLanguage()
  const awake = () => props.status === "running"

  return (
    <button
      type="button"
      class={`
        flex flex-col gap-2 rounded-[10px] bg-v2-background-bg-layer-02 px-4 py-4 text-left outline-none transition
        hover:bg-v2-overlay-simple-overlay-hover focus-visible:bg-v2-overlay-simple-overlay-hover
      `}
      onClick={props.onOpen}
    >
      <div class="flex items-center justify-between gap-3">
        <span class="text-[15px] text-v2-text-text-base [font-weight:530]">{props.agent.name}</span>
        <span
          class={`rounded-[6px] px-2 py-0.5 text-[11px] [font-weight:440] ${
            awake() ? "bg-v2-background-bg-layer-04 text-v2-text-text-base" : "text-v2-text-text-muted"
          }`}
        >
          {awake() ? language.t("office.desk.awake") : language.t("office.desk.asleep")}
        </span>
      </div>
      <p class="text-[13px] text-v2-text-text-muted [font-weight:440]">
        {awake() ? language.t("office.desk.working") : (props.agent.statusMessage ?? language.t("office.desk.sleeping"))}
      </p>
    </button>
  )
}

function SetupChat(props: {
  draft: string
  busy: boolean
  directory: string | undefined
  onDraft: (value: string) => void
  onSubmit: () => void
  compact?: boolean
}) {
  const language = useLanguage()

  return (
    <div class={`flex flex-col gap-3 ${props.compact ? "mt-4 border-t border-v2-border-border-weak pt-4" : "flex-1"}`}>
      <Show when={!props.compact}>
        <div class="rounded-[10px] bg-v2-background-bg-layer-02 px-4 py-3 text-[14px] text-v2-text-text-base [font-weight:440]">
          {language.t("office.setup.prompt")}
        </div>
      </Show>
      <Show when={!props.directory}>
        <p class="text-[13px] text-text-danger-base [font-weight:440]">{language.t("office.setup.needProject")}</p>
      </Show>
      <form
        class="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          props.onSubmit()
        }}
      >
        <textarea
          class={`
            min-h-[120px] w-full resize-y rounded-[10px] bg-v2-background-bg-layer-02 px-4 py-3 text-[14px]
            text-v2-text-text-base outline-none [font-weight:440] placeholder:text-v2-text-text-faint
            focus-visible:bg-v2-background-bg-layer-02
          `}
          placeholder={language.t("office.setup.placeholder")}
          value={props.draft}
          disabled={props.busy || !props.directory}
          onInput={(event) => props.onDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              props.onSubmit()
            }
          }}
        />
        <div class="flex items-center justify-between gap-3">
          <span class="text-[12px] text-v2-text-text-muted [font-weight:440]">{language.t("office.setup.hint")}</span>
          <button
            type="submit"
            class="h-10 rounded-[8px] bg-v2-background-bg-layer-04 px-4 text-[13px] text-v2-text-text-base [font-weight:530] disabled:opacity-50"
            disabled={props.busy || !props.draft.trim() || !props.directory}
          >
            {props.busy ? language.t("office.setup.creating") : language.t("office.setup.submit")}
          </button>
        </div>
      </form>
    </div>
  )
}

function nameFromPrompt(text: string) {
  const line = text.split(/\n/)[0]?.trim() ?? text.trim()
  const clipped = line.slice(0, 48).trim()
  if (!clipped) return "Office agent"
  return clipped.replace(/[.!?]+$/, "") || "Office agent"
}
