import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// City-center coordinates, not a device location or home address.
const location = "Kent, WA";
const url = "https://api.open-meteo.com/v1/forecast?" + new URLSearchParams({
  latitude: "47.38", longitude: "-122.23", timezone: "America/Los_Angeles",
  temperature_unit: "fahrenheit", wind_speed_unit: "mph", forecast_days: "5",
  current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
  daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
});

function numeric(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}
function conditions(code: number | null): string {
  if (code === null) return "Conditions unavailable";
  if (code === 0) return "Clear";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code === 66 || code === 67) return "Freezing rain";
  if (code >= 61 && code <= 65) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95 && code <= 99) return "Thunderstorms";
  return "Conditions unavailable";
}

export async function GET() {
  try {
    const response = await fetch(url, { next: { revalidate: 600 }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error("Weather provider unavailable");
    const data = await response.json();
    const current = data.current;
    const daily = data.daily;
    if (!current || numeric(current.temperature_2m) === null || typeof current.time !== "string" ||
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(current.time) || !Array.isArray(daily?.time)) throw new Error("Weather data incomplete");
    const forecast = daily.time.slice(0, 5).map((date: unknown, i: number) => ({
      date: typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
      high: numeric(daily.temperature_2m_max?.[i]), low: numeric(daily.temperature_2m_min?.[i]),
      rain: numeric(daily.precipitation_probability_max?.[i]), conditions: conditions(numeric(daily.weather_code?.[i])),
    })).filter((day: { date: string | null }) => day.date !== null);
    return NextResponse.json({
      location, asOf: current.time, temperature: numeric(current.temperature_2m),
      feelsLike: numeric(current.apparent_temperature), humidity: numeric(current.relative_humidity_2m),
      wind: numeric(current.wind_speed_10m), conditions: conditions(numeric(current.weather_code)), forecast,
    }, { headers: { "Cache-Control": "public, s-maxage=300" } });
  } catch {
    return NextResponse.json({ error: "Live weather is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
