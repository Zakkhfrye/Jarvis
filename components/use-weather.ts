"use client";

import { useCallback, useEffect, useState } from "react";

type Day = { date: string; high: number | null; low: number | null; rain: number | null; conditions: string };
type Weather = { location: string; asOf: string; temperature: number; feelsLike: number | null; humidity: number | null; wind: number | null; conditions: string; forecast: Day[] };
const temp = (n: number | null | undefined) => typeof n === "number" ? Math.round(n) + "°F" : "Unavailable";
const number = (n: number | null | undefined, suffix: string) => typeof n === "number" ? Math.round(n) + suffix : "Unavailable";
const dayName = (day: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"));

export function useWeather(enabled: boolean) {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [refresh, setRefresh] = useState(0);
  const retry = useCallback(() => setRefresh(n => n + 1), []);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || controller.signal.aborted) return;
      running = true;
      try {
        const response = await fetch("/api/weather", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Weather unavailable");
        const value = await response.json() as Weather;
        if (!Number.isFinite(value.temperature) || !Array.isArray(value.forecast) || typeof value.asOf !== "string") throw new Error("Invalid weather data");
        if (!controller.signal.aborted) { setWeather(value); setStatus("ready"); }
      } catch {
        if (!controller.signal.aborted) setStatus("unavailable");
      } finally { running = false; }
    }
    void load();
    const onVisible = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(onVisible, 600000);
    window.addEventListener("focus", onVisible);
    document.addEventListener("visibilitychange", onVisible);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener("focus", onVisible); document.removeEventListener("visibilitychange", onVisible); };
  }, [enabled, refresh]);

  const summary = weather ? temp(weather.temperature) + " · " + weather.conditions : status === "loading" ? "Loading weather…" : "Weather unavailable";
  const today = weather?.forecast[0];
  const detail = weather
    ? (status === "unavailable" ? "Last available · " : "Kent, WA · ") + (today ? "H " + temp(today.high) + " / L " + temp(today.low) : weather.asOf.replace("T", " ") + " PT")
    : "Kent, WA · Live forecast";
  const lines = weather ? [
    (status === "unavailable" ? "Last available data (refresh failed) · " : "Current model conditions · ") + weather.location + " · " + summary,
    "Feels like " + temp(weather.feelsLike) + " · Humidity " + number(weather.humidity, "%") + " · Wind " + number(weather.wind, " mph"),
    ...weather.forecast.map(d => dayName(d.date) + " · " + d.conditions + " · H " + temp(d.high) + " / L " + temp(d.low) + " · Precipitation chance " + number(d.rain, "%")),
    "Data as of " + weather.asOf.replace("T", " ") + " PT · Open-Meteo",
  ] : [status === "loading" ? "Loading current weather for Kent, WA." : "Live weather unavailable for Kent, WA. Try refreshing."];
  return { summary, detail, lines, retry, status };
}
