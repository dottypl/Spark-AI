// FILE: ComposerEffortSliderCard.tsx
// Purpose: Slider-style effort control for the composer model picker's footer (fast toggle,
//   effort label, reset, and a stepped slider).
// Layer: Chat composer presentation
// Depends on: shared trait resolution + effort-change planning, the trait commit hook,
//   the shared effort wheel hook, and the shared Slider primitive.

import type {
  ProviderInstanceId,
  ProviderKind,
  ProviderModelDescriptor,
  ThreadId,
} from "@synara/contracts";

import { ResetIcon, TriangleAlertIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { ProviderOptions } from "../../providerModelOptions";
import type { FastModeNotice } from "~/lib/fastModeState";
import { Tooltip, TooltipPopup, TooltipTrigger } from "../ui/tooltip";
import {
  getComposerTraitSelection,
  planComposerEffortChange,
  resolveComposerEffortLadderIndex,
  resolveComposerTraitStatusLabel,
  supportsComposerFastModeControl,
} from "./composerTraits";
import { FastModeToggle } from "./TraitsPicker";
import { ComposerUltrafastMenu } from "./ComposerUltrafastMenu";
import { stepEffortLadderIndex } from "./ComposerEffortBars.logic";
import { useComposerTraitCommit } from "./useComposerTraitCommit";
import { useEffortWheelStep } from "./useEffortWheelStep";
import { useTranslation } from "~/i18n";

type ComposerEffortSliderCardProps = {
  provider: ProviderKind;
  providerInstanceId?: ProviderInstanceId | null | undefined;
  threadId: ThreadId;
  model: string | null | undefined;
  runtimeModel?: ProviderModelDescriptor | undefined;
  modelOptions: ProviderOptions | null | undefined;
  prompt: string;
  onPromptChange: (prompt: string) => void;
  fastModeNotice?: FastModeNotice | null | undefined;
};

const CARD_ICON_BUTTON_CLASS_NAME =
  "flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg transition-colors hover:bg-[color-mix(in_srgb,var(--foreground)_6%,transparent)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[color:var(--color-border-focus)]/60 disabled:pointer-events-none disabled:opacity-35";

type EffortVisualTier = "muted" | "high" | "max";

function resolveEffortVisualTier(value: string | undefined): EffortVisualTier {
  if (value === "max" || value === "ultra" || value === "ultrathink") return "max";
  if (value === "high" || value === "xhigh") return "high";
  return "muted";
}

// Effort ladder as a stepped slider. Every level the model exposes is one stop
// (including prompt-injected ones such as Ultrathink), so the ladder matches the
// radio menu exactly; changes commit immediately and keep the menu open so the label
// and thumb update in place. The wheel over the slider steps one level per notch.
export function ComposerEffortSliderCard(props: ComposerEffortSliderCardProps) {
  const { t } = useTranslation();

  const { provider, threadId, model, modelOptions, prompt, onPromptChange } = props;
  const selection = getComposerTraitSelection(
    provider,
    model,
    prompt,
    modelOptions,
    props.runtimeModel,
    t,
  );
  const { effortLevels, defaultEffort, effort, fastModeEnabled, ultrathinkPromptControlled } =
    selection;
  const supportsFastMode = supportsComposerFastModeControl(selection);
  const commitTrait = useComposerTraitCommit({
    threadId,
    provider,
    providerInstanceId: props.providerInstanceId,
    model,
    modelOptions,
  });

  const ladderIndex = resolveComposerEffortLadderIndex(selection);
  const activeLevel = effortLevels[ladderIndex];
  const statusLabel =
    resolveComposerTraitStatusLabel(selection, t) ??
    activeLevel?.label ??
    t("chat:traitsPicker_effort");
  const effortIsDefault = ultrathinkPromptControlled || effort === defaultEffort;
  const speedIsDefault = !fastModeEnabled && !selection.ultrafastModeEnabled;
  const canReset = !speedIsDefault || !effortIsDefault;

  const lastIndex = Math.max(effortLevels.length - 1, 0);
  const activeTier = resolveEffortVisualTier(
    ultrathinkPromptControlled ? "ultrathink" : activeLevel?.value,
  );
  const showEffortWarning = activeTier === "max" || activeLevel?.value === "xhigh";

  const handleSliderChange = (nextIndex: number) => {
    if (nextIndex === ladderIndex) return;
    const nextLevel = effortLevels[nextIndex];
    if (!nextLevel) return;
    const plan = planComposerEffortChange({ provider, selection, prompt, value: nextLevel.value });
    if (!plan) return;
    if (plan.kind === "prompt") {
      onPromptChange(plan.prompt);
      return;
    }
    commitTrait(plan.patch);
  };

  // Same commit path as dragging, so prompt-injected levels (Ultrathink) behave alike.
  const sliderWheelRef = useEffortWheelStep<HTMLDivElement>({
    disabled: ultrathinkPromptControlled,
    onStep: (direction) => {
      const nextIndex = stepEffortLadderIndex(ladderIndex, direction, effortLevels.length);
      if (nextIndex !== null) handleSliderChange(nextIndex);
    },
  });

  const handleReset = () => {
    const effortPlan =
      defaultEffort && !effortIsDefault
        ? planComposerEffortChange({ provider, selection, prompt, value: defaultEffort })
        : null;
    commitTrait({
      ...(effortPlan?.kind === "options" ? effortPlan.patch : {}),
      ...(!speedIsDefault ? { fastMode: false } : {}),
    });
  };

  return (
    <div className="px-1 pt-0.5 pb-1" data-slot="effort-slider-card">
      <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_1.5rem] items-center gap-1">
        {selection.supportsUltrafastMode ? (
          <ComposerUltrafastMenu
            compact
            selection={selection}
            runtimeModel={props.runtimeModel}
            onChange={commitTrait}
          />
        ) : supportsFastMode ? (
          <FastModeToggle
            tone="accent"
            enabled={fastModeEnabled}
            notice={props.fastModeNotice}
            onToggle={() => commitTrait({ fastMode: !fastModeEnabled })}
          />
        ) : (
          <span aria-hidden="true" className="size-6" />
        )}
        <span className="truncate text-center font-medium text-ui text-[var(--color-text-accent)]">
          {statusLabel}
        </span>
        <Tooltip>
          <TooltipTrigger
            render={
              <button
                type="button"
                aria-label={t("chat:resetEffortAndSpeed")}
                disabled={!canReset}
                className={cn(
                  CARD_ICON_BUTTON_CLASS_NAME,
                  "text-muted-foreground/70 hover:text-[var(--color-text-foreground)]",
                )}
                onClick={handleReset}
              />
            }
          >
            <ResetIcon aria-hidden="true" className="size-3.5" />
          </TooltipTrigger>
          <TooltipPopup side="top" variant="picker">
            {t("chat:resetToDefaults")}
          </TooltipPopup>
        </Tooltip>
      </div>
      <div ref={sliderWheelRef} className="mt-1.5 px-0.5">
        <div
          className={cn(
            "effort-pill-track relative grid items-center rounded-lg p-0.5 focus-within:ring-1 focus-within:ring-[color:var(--color-border-focus)]/60",
            ultrathinkPromptControlled && "opacity-65",
          )}
          style={{
            gridTemplateColumns: `repeat(${Math.max(effortLevels.length, 1)}, minmax(0, 1fr))`,
          }}
        >
          <input
            type="range"
            min={0}
            max={lastIndex}
            step={1}
            value={ladderIndex}
            disabled={ultrathinkPromptControlled}
            aria-label={t("chat:reasoningEffort")}
            aria-valuetext={activeLevel?.label ?? String(ladderIndex)}
            onChange={(event) => handleSliderChange(Number(event.target.value))}
            className="sr-only"
          />
          {effortLevels.length > 0 ? (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0.5">
              <div
                data-slot="effort-active-pill"
                data-effort-tier={activeTier}
                className="effort-pill-active relative h-full rounded-[calc(var(--radius)-2px)]"
                style={{
                  width: `calc(100% / ${effortLevels.length})`,
                  transform: `translateX(${ladderIndex * 100}%)`,
                }}
              >
                {activeTier === "max" ? (
                  <span className="effort-pill-max-sweep pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]" />
                ) : null}
                {showEffortWarning ? (
                  <span className="effort-pill-warning-sign pointer-events-none absolute inset-0 flex items-center justify-center">
                    <TriangleAlertIcon className="size-3.5" aria-hidden="true" />
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
          {effortLevels.map((level, index) => {
            const isActive = index === ladderIndex;
            const isMaxActive = isActive && activeTier === "max";
            return (
              <button
                key={level.value}
                type="button"
                tabIndex={-1}
                disabled={ultrathinkPromptControlled}
                aria-pressed={isActive}
                onClick={() => handleSliderChange(index)}
                className={cn(
                  "relative z-10 flex h-6 min-w-0 cursor-pointer items-center justify-center rounded-[calc(var(--radius)-2px)] px-1.5 font-medium text-ui-xs leading-none transition-colors duration-150 motion-reduce:transition-none disabled:pointer-events-none disabled:opacity-45",
                  isMaxActive
                    ? "text-neutral-100"
                    : isActive
                      ? activeTier === "high"
                        ? "text-[var(--warning-foreground)]"
                        : "text-[var(--color-text-foreground)]"
                      : "text-muted-foreground hover:text-[var(--color-text-foreground)]",
                )}
              >
                <span className="truncate">{level.label}</span>
              </button>
            );
          })}
        </div>
      </div>
      {ultrathinkPromptControlled ? (
        <div className="px-1 pt-1 text-muted-foreground/80 text-ui leading-snug">
          {t("chat:traitsPicker_removeUltrathink")}
        </div>
      ) : null}
    </div>
  );
}
