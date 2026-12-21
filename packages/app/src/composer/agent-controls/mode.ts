import type { DraftAgentControlsProps } from "@/composer/agent-controls";
import type { AgentMode } from "@getpaseo/protocol/agent-types";
import type { AgentProviderDefinition } from "@getpaseo/protocol/provider-manifest";

const HIDDEN_MODE_IDS_BY_PROVIDER: Record<string, ReadonlySet<string>> = {
  // The local OpenCode config no longer defines the old browser agent; keep
  // already-running sessions from showing its stale mode until they reload.
  opencode: new Set(["browser"]),
};

function withoutHiddenModes(provider: string, modes: readonly AgentMode[]): AgentMode[] {
  const hidden = HIDDEN_MODE_IDS_BY_PROVIDER[provider];
  if (!hidden) {
    return [...modes];
  }
  return modes.filter((mode) => !hidden.has(mode.id));
}

/**
 * Closed/history-only agents carry no live `availableModes` from the daemon.
 * Keep the mode picker available by falling back to the provider definition;
 * the daemon resumes the session before applying `setAgentMode`.
 */
export function resolveAgentModeOptions(input: {
  provider: string;
  availableModes: readonly AgentMode[];
  providerDefinitions: readonly AgentProviderDefinition[];
}): AgentMode[] {
  if (input.availableModes.length > 0) {
    return withoutHiddenModes(input.provider, input.availableModes);
  }
  const definition = input.providerDefinitions.find((entry) => entry.id === input.provider);
  return definition ? withoutHiddenModes(input.provider, definition.modes) : [];
}

export function resolveNextAgentModeId({
  modeOptions,
  selectedMode,
}: {
  modeOptions: readonly AgentMode[];
  selectedMode: string | null | undefined;
}): string | null {
  if (modeOptions.length < 2) return null;

  const selectedIndex = modeOptions.findIndex((mode) => mode.id === selectedMode);
  const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const nextIndex = (currentIndex + 1) % modeOptions.length;
  return modeOptions[nextIndex]?.id ?? null;
}

export function resolveAgentControlsMode(agentControls?: DraftAgentControlsProps) {
  return agentControls ? "draft" : "ready";
}
