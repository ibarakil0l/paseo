import { describe, expect, it } from "vitest";
import type { AgentMode } from "@getpaseo/protocol/agent-types";
import { resolveAgentControlsMode, resolveAgentModeOptions, resolveNextAgentModeId } from "./mode";

const PLAN_MODE = { id: "plan", label: "Plan" } satisfies AgentMode;

const MODES = [
  PLAN_MODE,
  { id: "build", label: "Build" },
  { id: "full-access", label: "Full Access" },
] satisfies AgentMode[];

const OPENCODE_DEFINITION = {
  id: "opencode",
  label: "OpenCode",
  description: "OpenCode",
  defaultModeId: "build",
  modes: [
    {
      id: "build",
      label: "Build",
      description: "Build mode",
      icon: "Shield",
      colorTier: "moderate" as const,
    },
    {
      id: "plan",
      label: "Plan",
      description: "Plan mode",
      icon: "ShieldEllipsis",
      colorTier: "planning" as const,
    },
    {
      id: "browser",
      label: "browser",
      icon: "ShieldCheck",
      colorTier: "moderate" as const,
    },
  ],
};

describe("resolveAgentControlsMode", () => {
  it("uses ready mode when no controlled agent controls are provided", () => {
    expect(resolveAgentControlsMode(undefined)).toBe("ready");
  });

  it("uses draft mode when controlled agent controls are provided", () => {
    expect(
      resolveAgentControlsMode({
        providerDefinitions: [],
        selectedProvider: "codex",
        modeOptions: [],
        selectedMode: "",
        onSelectMode: () => undefined,
        models: [],
        selectedModel: "",
        onSelectModel: () => undefined,
        isModelLoading: false,
        modelSelectorProviders: [],
        isAllModelsLoading: false,
        onSelectProviderAndModel: () => undefined,
        thinkingOptions: [],
        selectedThinkingOptionId: "",
        onSelectThinkingOption: () => undefined,
        onApplyAgentProfile: () => undefined,
      }),
    ).toBe("draft");
  });
});

describe("resolveAgentModeOptions", () => {
  it("uses live modes when the daemon reports them", () => {
    const liveModes = [{ id: "build", label: "Build (live)" }];

    expect(
      resolveAgentModeOptions({
        provider: "opencode",
        availableModes: liveModes,
        providerDefinitions: [OPENCODE_DEFINITION],
      }),
    ).toEqual(liveModes);
  });

  it("hides the removed OpenCode browser mode from stale live sessions", () => {
    expect(
      resolveAgentModeOptions({
        provider: "opencode",
        availableModes: OPENCODE_DEFINITION.modes,
        providerDefinitions: [OPENCODE_DEFINITION],
      }),
    ).toEqual(OPENCODE_DEFINITION.modes.filter((mode) => mode.id !== "browser"));
  });

  it("falls back to provider modes for closed/history-only agents", () => {
    expect(
      resolveAgentModeOptions({
        provider: "opencode",
        availableModes: [],
        providerDefinitions: [OPENCODE_DEFINITION],
      }),
    ).toEqual(OPENCODE_DEFINITION.modes.filter((mode) => mode.id !== "browser"));
  });

  it("returns no modes when the provider definition is unavailable", () => {
    expect(
      resolveAgentModeOptions({
        provider: "unknown",
        availableModes: [],
        providerDefinitions: [OPENCODE_DEFINITION],
      }),
    ).toEqual([]);
  });
});

describe("resolveNextAgentModeId", () => {
  it("cycles from the selected mode to the next mode", () => {
    expect(resolveNextAgentModeId({ modeOptions: MODES, selectedMode: "build" })).toBe(
      "full-access",
    );
  });

  it("wraps from the last mode to the first mode", () => {
    expect(resolveNextAgentModeId({ modeOptions: MODES, selectedMode: "full-access" })).toBe(
      "plan",
    );
  });

  it("treats an empty selection as the visible first mode", () => {
    expect(resolveNextAgentModeId({ modeOptions: MODES, selectedMode: "" })).toBe("build");
  });

  it("treats a stale selection as the visible first mode", () => {
    expect(resolveNextAgentModeId({ modeOptions: MODES, selectedMode: "deleted-mode" })).toBe(
      "build",
    );
  });

  it("returns null when there are fewer than two modes", () => {
    expect(resolveNextAgentModeId({ modeOptions: [], selectedMode: "" })).toBeNull();
    expect(resolveNextAgentModeId({ modeOptions: [PLAN_MODE], selectedMode: "plan" })).toBeNull();
  });
});
