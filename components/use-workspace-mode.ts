"use client";

import { isWorkspaceMode, type WorkspaceMode } from "../lib/work-mode";
import { useSyncedPreference } from "./use-synced-preference";

const modePreference = {
  key: "jarvis.workspace-mode.v1",
  field: "mode",
  initial: "personal" as WorkspaceMode,
  parse: (value: unknown) => isWorkspaceMode(value) ? value : null,
};

export function useWorkspaceMode(authenticated: boolean, online: boolean) {
  const { value: mode, status, choose } = useSyncedPreference(modePreference, authenticated && online);
  return { mode, status, choose };
}
