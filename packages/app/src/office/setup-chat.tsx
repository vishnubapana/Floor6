import { Show } from "solid-js"
import { Button } from "@opencode/ui/button"
import { useLanguage } from "@/runtime/i18n/language"
import "./office.css"

export function SetupChat(props: {
  draft: string
  busy: boolean
  directory: string | undefined
  onDraft: (value: string) => void
  onSubmit: () => void
  compact?: boolean
}) {
  const language = useLanguage()

  return (
    <div class={`flex flex-col gap-3 ${props.compact ? "border-t border-v2-border-border-weak pt-4" : "flex-1"}`}>
      <Show when={!props.compact}>
        <div class="rounded-[12px] border border-white/[0.08] bg-v2-background-bg-layer-02/80 px-4 py-3 text-[14px] text-v2-text-text-base [font-weight:440] backdrop-blur-[8px]">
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
          data-component="office-setup-input"
          class={`
            min-h-[120px] w-full resize-y rounded-[12px] border border-white/[0.08] bg-v2-background-bg-layer-02/70 px-4 py-3 text-[14px]
            text-v2-text-text-base outline-none [font-weight:440] placeholder:text-v2-text-text-faint backdrop-blur-[8px]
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
          <Button
            type="submit"
            variant="warning"
            size="normal"
            disabled={props.busy || !props.draft.trim() || !props.directory}
          >
            {props.busy ? language.t("office.setup.creating") : language.t("office.setup.submit")}
          </Button>
        </div>
      </form>
    </div>
  )
}
