"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { livePost, liveRequest } from "./live-client";

export type PreferenceSyncStatus = "local" | "syncing" | "synced" | "unavailable";
type Preference<T> = { value: T; pending: boolean };
type Options<T> = { key: string; field: string; initial: T; parse: (value: unknown) => T | null; debounce?: number };

function samePreference<T>(first: T, second: T) {
  return Object.is(first, second) || JSON.stringify(first) === JSON.stringify(second);
}

export function useSyncedPreference<T>(options: Options<T>, enabled: boolean) {
  const { key, field, initial, parse, debounce = 0 } = options;
  const [value, setValue] = useState(initial);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<PreferenceSyncStatus>("local");
  const selection = useRef<Preference<T>>({ value: initial, pending: false });
  const connection = useRef<{ controller: AbortController; running: boolean } | null>(null);
  const writeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const save = useCallback((next: Preference<T>) => {
    try { localStorage.setItem(key, JSON.stringify({ [field]: next.value, pending: next.pending })); }
    catch { /* The current selection still works when browser storage is unavailable. */ }
  }, [field, key]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(key) ?? "null");
      const next = parse(stored?.[field]);
      if (next !== null) {
        selection.current = { value: next, pending: stored.pending === true };
        setValue(next);
      }
    } catch { /* Keep the default for invalid storage. */ }
    setReady(true);
  }, [field, key, parse]);

  const sync = useCallback(async () => {
    const active = connection.current;
    if (!active || active.running || active.controller.signal.aborted) return;
    active.running = true;
    const { signal } = active.controller;
    try {
      for (;;) {
        const current = selection.current;
        if (current.pending) setStatus("syncing");
        const response = current.pending
          ? await livePost<Record<string, unknown>>(field, { [field]: current.value }, signal)
          : await liveRequest<Record<string, unknown>>(field, { signal });
        if (signal.aborted) return;
        if (current !== selection.current) continue;
        const incoming = parse(response[field]);
        if (incoming === null && current.pending) throw new Error("The preference was not acknowledged.");
        if (incoming !== null && (current.pending || !samePreference(current.value, incoming))) {
          selection.current = { value: incoming, pending: false };
          setValue(incoming);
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
  }, [field, parse, save]);

  useEffect(() => {
    if (!ready || !enabled) { setStatus("local"); return; }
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
      clearTimeout(writeTimer.current);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [enabled, ready, sync]);

  const choose = useCallback((next: T | ((current: T) => T)) => {
    const current = selection.current.value;
    const updated = typeof next === "function" ? (next as (current: T) => T)(current) : next;
    if (samePreference(current, updated)) return;
    selection.current = { value: updated, pending: true };
    setValue(updated);
    save(selection.current);
    if (!connection.current) return;
    if (debounce > 0) {
      setStatus("syncing");
      clearTimeout(writeTimer.current);
      writeTimer.current = setTimeout(() => { void sync(); }, debounce);
    } else void sync();
  }, [debounce, save, sync]);

  return { value, status, choose };
}
