"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isWorkspaceMode, type WorkspaceMode } from "../lib/work-mode";
import { livePost, liveRequest } from "./live-client";

const key = "jarvis.workspace-mode.v1";
type Selection = { mode: WorkspaceMode; pending: boolean };
type SyncStatus = "local" | "syncing" | "synced" | "unavailable";

function save(selection: Selection) {
  try { localStorage.setItem(key, JSON.stringify(selection)); } catch { /* The in-memory selection remains usable. */ }
}

export function useWorkspaceMode(authenticated: boolean, online: boolean) {
  const [mode, setMode] = useState<WorkspaceMode>("personal");
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<SyncStatus>("local");
  const selection = useRef<Selection>({ mode: "personal", pending: false });
  const connection = useRef<{ controller: AbortController; running: boolean } | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<Selection> | null;
      if (isWorkspaceMode(stored?.mode)) {
        selection.current = { mode: stored.mode, pending: stored.pending === true };
        setMode(stored.mode);
      }
    } catch { /* A missing or invalid preference defaults to Personal. */ }
    setReady(true);
  }, []);

  const sync = useCallback(async () => {
    const active = connection.current;
    if (!active || active.running || active.controller.signal.aborted) return;
    active.running = true;
    const { signal } = active.controller;
    try {
      for (;;) {
        const current = selection.current;
        if (current.pending) setStatus("syncing");
        const result = current.pending
          ? await livePost<{ mode: WorkspaceMode }>("mode", { mode: current.mode }, signal)
          : await liveRequest<{ mode: WorkspaceMode | null }>("mode", { signal });
        if (signal.aborted) return;
        if (current !== selection.current) continue;
        if (isWorkspaceMode(result.mode)) {
          selection.current = { mode: result.mode, pending: false };
          setMode(result.mode);
          save(selection.current);
        }
        setStatus("synced");
        break;
      }
    } catch {
      if (!signal.aborted) setStatus("unavailable");
    } finally {
      active.running = false;
    }
  }, []);

  useEffect(() => {
    if (!ready || !authenticated || !online) { setStatus("local"); return; }
    const active = { controller: new AbortController(), running: false };
    connection.current = active;
    const refresh = () => { if (!document.hidden) void sync(); };
    refresh();
    const timer = setInterval(refresh, 8000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active.controller.abort();
      connection.current = null;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [authenticated, online, ready, sync]);

  function choose(next: WorkspaceMode) {
    if (selection.current.mode === next) return;
    selection.current = { mode: next, pending: true };
    setMode(next);
    save(selection.current);
    void sync();
  }

  return { mode, status, choose };
}
