import { Show } from "solid-js"
import { Avatar } from "@opencode/ui/avatar"
import { Badge } from "@opencode/ui/badge"
import { TextShimmer } from "@opencode/ui/text-shimmer"
import { useLanguage } from "@/runtime/i18n/language"
import type { OfficeAgentInfo } from "@opencode/client/promise"
import type { FloorSlot } from "./layout"

export function OfficeDesk(props: {
  agent: OfficeAgentInfo
  status: "idle" | "running"
  slot: FloorSlot
  onOpen: () => void
}) {
  const language = useLanguage()
  const awake = () => props.status === "running"
  const statusCopy = () =>
    awake() ? language.t("office.desk.working") : (props.agent.statusMessage ?? language.t("office.desk.sleeping"))

  return (
    <button
      type="button"
      data-component="office-desk"
      data-awake={awake() ? "true" : "false"}
      style={{ left: `${props.slot.x}%`, top: `${props.slot.y}%` }}
      aria-label={language.t("office.desk.open", { name: props.agent.name })}
      onClick={props.onOpen}
    >
      <div data-component="office-desk-avatar" data-awake={awake() ? "true" : "false"}>
        <Avatar
          size="large"
          fallback={props.agent.name}
          src={props.agent.avatar}
          background="color-mix(in srgb, var(--v2-yellow-700) 35%, var(--v2-background-bg-layer-03))"
          foreground="var(--v2-text-text-base)"
        />
        <Show when={!awake()}>
          <span data-component="office-desk-zzz" aria-hidden="true">
            zzz
          </span>
        </Show>
      </div>
      <div class="flex w-full flex-col items-center gap-1.5">
        <span class="truncate text-[13px] tracking-tight text-v2-text-text-base [font-weight:530] [line-height:var(--line-height-compact)]">
          {props.agent.name}
        </span>
        <Badge appearance="compact" variant={awake() ? "accent" : "subtle"}>
          {awake() ? language.t("office.desk.awake") : language.t("office.desk.asleep")}
        </Badge>
        <Show
          when={awake()}
          fallback={
            <p class="line-clamp-2 text-[12px] text-v2-text-text-muted [font-weight:440] [line-height:var(--line-height-compact)]">
              {statusCopy()}
            </p>
          }
        >
          <TextShimmer
            class="line-clamp-2 text-[12px] text-v2-text-text-base [font-weight:440] [line-height:var(--line-height-compact)]"
            text={statusCopy()}
            active
          />
        </Show>
      </div>
    </button>
  )
}
