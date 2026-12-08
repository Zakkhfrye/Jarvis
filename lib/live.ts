import { defaults, type Settings } from "./demo.ts";

export const liveVoices = ["marin", "shimmer", "coral", "sage", "verse"] as const;
export const liveTextModel = "gpt-5-mini";
export const liveVoiceModel = "gpt-realtime-2.1";
export const maximumAttachment = 3 * 1024 * 1024;
export const voiceDurationMs = 90_000;
export const voiceReserveMicros = 50_000;

export type LivePreferences = Pick<Settings, "personality" | "humor" | "flirtation" | "formality" | "length"> & {
  voice: typeof liveVoices[number];
  speed: number;
  instructions: string;
};
export type Limits = { daily_text: number; daily_voice: number; daily_budget_micros: number; voice_enabled: boolean };
export type LiveSettings = Limits & { preferences: LivePreferences };
export type Citation = { title: string; url: string };
export type LiveMessage = {
  id: string; thread_id: string; role: "user" | "assistant"; text: string; source: "text" | "voice"; citations: Citation[]; created_at: string;
};
export type Thread = { id: string; title: string; updated_at: string };
export type LiveMemory = { id: string; title: string; category: string; detail: string; updated_at: string };
export type Usage = { text: number; voice: number; estimated_micros: number; input_tokens: number; output_tokens: number };
export type LiveWorkspace = { threads: Thread[]; memories: LiveMemory[]; settings: LiveSettings; usage: Usage };
export const preferenceChoices = {
  personality: ["Confident", "Warm", "Direct"],
  humor: ["Witty", "Dry", "Off"],
  flirtation: ["Subtle", "Playful", "Off"],
  formality: ["Adaptive", "Casual", "Formal"],
  length: ["Concise", "Standard", "Detailed"],
} as const;
export const liveDefaults: LiveSettings = {
  preferences: {
    personality: defaults.personality, humor: defaults.humor, flirtation: defaults.flirtation,
    formality: defaults.formality, length: defaults.length, voice: "marin", speed: 1, instructions: "",
  },
  daily_text: 40, daily_voice: 12, daily_budget_micros: 500_000, voice_enabled: true,
};

export function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function normalizeSettings(value: unknown): LiveSettings {
  const input = record(value);
  const prefs = record(input.preferences);
  const choose = <T extends string>(value: unknown, choices: readonly T[], fallback: T): T => choices.find((item) => item === value) ?? fallback;
  const integer = (value: unknown, max: number, fallback: number) => Number.isInteger(value) ? Math.min(max, Math.max(0, value as number)) : fallback;
  return {
    preferences: {
      personality: choose(prefs.personality, preferenceChoices.personality, "Confident"),
      humor: choose(prefs.humor, preferenceChoices.humor, "Witty"),
      flirtation: choose(prefs.flirtation, preferenceChoices.flirtation, "Subtle"),
      formality: choose(prefs.formality, preferenceChoices.formality, "Adaptive"),
      length: choose(prefs.length, preferenceChoices.length, "Standard"),
      voice: choose(prefs.voice, liveVoices, liveDefaults.preferences.voice),
      speed: typeof prefs.speed === "number" && Number.isFinite(prefs.speed) ? Math.min(1.25, Math.max(0.75, prefs.speed)) : 1,
      instructions: typeof prefs.instructions === "string" ? prefs.instructions.trim().slice(0, 1000) : "",
    },
    daily_text: integer(input.daily_text, 200, liveDefaults.daily_text),
    daily_voice: integer(input.daily_voice, 30, liveDefaults.daily_voice),
    daily_budget_micros: integer(input.daily_budget_micros, 5_000_000, liveDefaults.daily_budget_micros),
    voice_enabled: typeof input.voice_enabled === "boolean" ? input.voice_enabled : liveDefaults.voice_enabled,
  };
}

export function safeCitation(value: unknown): Citation | null {
  const item = record(value);
  if (typeof item.url !== "string" || item.url.length > 3000) return null;
  try {
    const url = new URL(item.url);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return null;
    return { url: url.href, title: typeof item.title === "string" ? item.title.slice(0, 240) : url.hostname };
  } catch {
    return null;
  }
}

export function estimatedTextMicros(input: number, output: number, searches: number, cached = 0) {
  // GPT-5 mini Standard rates in USD per million tokens. Web search is $10 per 1,000 calls.
  const cachedTokens = Math.min(input, cached);
  return Math.ceil((input - cachedTokens) * 0.25 + cachedTokens * 0.025 + output * 2 + searches * 10_000);
}
