"use client";

import { useCallback, useEffect, useState } from "react";

type Day = { date: string; high: number | null; low: number | null; rain: number | null; conditions: string };
type Weather = { location: string; timezone?: string; asOf: string; temperature: number; feelsLike: number | null; humidity: number | null; wind: number | null; conditions: string; forecast: Day[] };
type LocationMode = "home" | "gps";
const preferenceKey = "jarvis.weather.location.v1";
const temp = (n: number | null | undefined) => typeof n === "number" ? Math.round(n) + "°F" : "Unavailable";
const number = (n: number | null | undefined, suffix: string) => typeof n === "number" ? Math.round(n) + suffix : "Unavailable";
const dayName = (day: string) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(new Date(day + "T12:00:00Z"));

function devicePosition(): Promise<{ latitude: number; longitude: number }> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error("Location unavailable")); return; }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({
        latitude: Math.round(coords.latitude * 100) / 100,
        longitude: Math.round(coords.longitude * 100) / 100,
      }),
      reject,
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 120000 },
    );
  });
}

export function useWeather(enabled: boolean) {
  const [weather, setWeather] = useState<Weather | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [locationMode, setLocationMode] = useState<LocationMode>("home");
  const [initialized, setInitialized] = useState(false);
  const [locationNotice, setLocationNotice] = useState("");
  const [refresh, setRefresh] = useState(0);
  const retry = useCallback(() => setRefresh(n => n + 1), []);

  useEffect(() => {
    try { if (localStorage.getItem(preferenceKey) === "gps") setLocationMode("gps"); } catch {}
    setInitialized(true);
  }, []);

  const chooseLocation = useCallback((mode: LocationMode) => {
    setLocationMode(mode);
    setWeather(null);
    setStatus("loading");
    setLocationNotice("");
    try { localStorage.setItem(preferenceKey, mode); } catch {}
    retry();
  }, [retry]);

  useEffect(() => {
    if (!enabled || !initialized) return;
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || controller.signal.aborted || document.hidden) return;
      running = true;
      let coordinates: { latitude: number; longitude: number } | null = null;
      let notice = "";
      try {
        if (locationMode === "gps") {
          try { coordinates = await devicePosition(); }
          catch { notice = "Device location unavailable or denied. Showing Kent, WA instead. Enable location access and refresh to try again."; }
        }
        if (controller.signal.aborted) return;
        setLocationNotice(notice);
        const response = await fetch("/api/weather", {
          signal: controller.signal, cache: "no-store",
          ...(coordinates ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(coordinates) } : {}),
        });
        if (!response.ok) throw new Error("Weather unavailable");
        const value = await response.json() as Weather;
        if (!Number.isFinite(value.temperature) || !Array.isArray(value.forecast) || typeof value.asOf !== "string" || typeof value.location !== "string") throw new Error("Invalid weather data");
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
  }, [enabled, initialized, refresh, locationMode]);

  const summary = weather ? temp(weather.temperature) + " · " + weather.conditions : status === "loading" ? "Loading weather…" : "Weather unavailable";
  const today = weather?.forecast[0];
  const location = weather?.location ?? (locationMode === "gps" ? "Current location" : "Kent, WA");
  const zone = weather?.timezone === "America/Los_Angeles" || !weather?.timezone ? "PT" : weather.timezone;
  const detail = weather
    ? (status === "unavailable" ? "Last available · " : "") + location + " · " + (today ? "H " + temp(today.high) + " / L " + temp(today.low) : weather.asOf.replace("T", " ") + " " + zone)
    : location + " · Live forecast";
  const lines = weather ? [
    ...(locationNotice ? [locationNotice] : []),
    (status === "unavailable" ? "Last available data (refresh failed) · " : "Current model conditions · ") + weather.location + " · " + summary,
    "Feels like " + temp(weather.feelsLike) + " · Humidity " + number(weather.humidity, "%") + " · Wind " + number(weather.wind, " mph"),
    ...weather.forecast.map(d => dayName(d.date) + " · " + d.conditions + " · H " + temp(d.high) + " / L " + temp(d.low) + " · Precipitation chance " + number(d.rain, "%")),
    "Data as of " + weather.asOf.replace("T", " ") + " " + zone + " · Open-Meteo",
  ] : [...(locationNotice ? [locationNotice] : []), status === "loading" ? "Loading current weather for " + location + "." : "Live weather unavailable for " + location + ". Try refreshing."];
  return { summary, detail, lines, retry, status, locationMode, chooseLocation, locationNotice, location };
}
