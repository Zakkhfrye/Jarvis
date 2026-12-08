"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { appearanceTokens, defaultAppearance, parseAppearance } from "../lib/appearance";
import { useSyncedPreference } from "./use-synced-preference";

const appearancePreference = {
  key: "jarvis.appearance.v1", field: "appearance", initial: defaultAppearance, parse: parseAppearance, debounce: 350,
};

type Context = ReturnType<typeof useSyncedPreference<typeof defaultAppearance>> & {
  setConnected: (connected: boolean) => void;
  playSound: () => void;
};
const AppearanceContext = createContext<Context | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const preference = useSyncedPreference(appearancePreference, connected);
  const { value } = preference;
  const audio = useRef<AudioContext | null>(null);

  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const [name, token] of Object.entries(appearanceTokens(value))) root.style.setProperty(name, token);
    root.dataset.motionPaused = String(value.speed === 0);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", value.background);
  }, [value]);

  const playSound = useCallback(() => {
    const browser = window as Window & { webkitAudioContext?: typeof AudioContext };
    const Audio = typeof AudioContext === "function" ? AudioContext : browser.webkitAudioContext;
    if (!Audio) return;
    try {
      const context = audio.current ?? (audio.current = new Audio());
      const beep = () => {
        const start = context.currentTime;
        const tone = context.createOscillator();
        const envelope = context.createGain();
        tone.type = "sine";
        tone.frequency.setValueAtTime(520, start);
        tone.frequency.exponentialRampToValueAtTime(760, start + 0.045);
        envelope.gain.setValueAtTime(0.001, start);
        envelope.gain.linearRampToValueAtTime(0.055, start + 0.012);
        envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.09);
        tone.connect(envelope);
        envelope.connect(context.destination);
        tone.start(start);
        tone.stop(start + 0.095);
      };
      if (context.state === "running") beep();
      else void context.resume().then(beep).catch(() => {});
    } catch { /* Audio feedback is optional on this device. */ }
  }, []);

  useEffect(() => {
    if (!value.sound) return;
    const click = (event: MouseEvent) => {
      const target = event.target;
      if (event.isTrusted && target instanceof Element && target.closest(".app-shell button:not(:disabled)") && !target.closest("[data-silent]")) playSound();
    };
    document.addEventListener("click", click, true);
    return () => document.removeEventListener("click", click, true);
  }, [playSound, value.sound]);

  return <AppearanceContext.Provider value={{ ...preference, setConnected, playSound }}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error("AppearanceProvider is required.");
  return context;
}
