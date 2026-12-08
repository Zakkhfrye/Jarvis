import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// City-center coordinates, not a device location or home address.
function forecastUrl(latitude: number, longitude: number, gps: boolean) {
  return "https://api.open-meteo.com/v1/forecast?" + new URLSearchParams({
  latitude: latitude.toFixed(2), longitude: longitude.toFixed(2), timezone: gps ? "auto" : "America/Los_Angeles",
  temperature_unit: "fahrenheit", wind_speed_unit: "mph", forecast_days: "5",
  current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m",
  daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
  });
}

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

async function forecast(latitude: number, longitude: number, gps: boolean) {
  try {
    const response = await fetch(forecastUrl(latitude, longitude, gps), {
      ...(gps ? { cache: "no-store" as const } : { next: { revalidate: 600 } }),
      signal: AbortSignal.timeout(10000),
    });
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
      location: gps ? "Current location" : "Kent, WA",
      timezone: typeof data.timezone === "string" ? data.timezone : gps ? "Local time" : "America/Los_Angeles",
      asOf: current.time, temperature: numeric(current.temperature_2m),
      feelsLike: numeric(current.apparent_temperature), humidity: numeric(current.relative_humidity_2m),
      wind: numeric(current.wind_speed_10m), conditions: conditions(numeric(current.weather_code)), forecast,
    }, { headers: { "Cache-Control": gps ? "private, no-store" : "public, s-maxage=300" } });
  } catch {
    return NextResponse.json({ error: "Live weather is temporarily unavailable." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

export async function GET() {
  return forecast(47.38, -122.23, false);
}

export async function POST(request: Request) {
  // GPS uses a body, not a URL; do not persist or explicitly log device coordinates.
  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== new URL(request.url).origin) {
      return NextResponse.json({ error: "Invalid origin." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    }
    const body = await request.text();
    if (body.length > 256) throw new Error("Invalid coordinates");
    const parsed = JSON.parse(body);
    const latitude = numeric(parsed.latitude), longitude = numeric(parsed.longitude);
    if (latitude === null || longitude === null || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) throw new Error("Invalid coordinates");
    return forecast(latitude, longitude, true);
  } catch {
    return NextResponse.json({ error: "Valid coordinates required." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
}
