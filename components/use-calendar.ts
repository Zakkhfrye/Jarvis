"use client";
import { useCallback, useEffect, useState } from "react";
import { liveRequest } from "./live-client";

type Event = { title: string; calendar: string; start: string; end: string; allDay: boolean };
type Agenda = { connected: boolean; events: Event[]; updatedAt?: string; sources?: {label: string; status: "ready" | "unavailable" | "disconnected"}[] };
type Status = "signed-out" | "loading" | "disconnected" | "ready" | "unavailable";

function dayStart(now: Date) { return new Date(now.getFullYear(), now.getMonth(), now.getDate()); }
function addDays(date: Date, days: number) { const next = new Date(date); next.setDate(next.getDate() + days); return next; }
const eventDate = (value: string, allDay: boolean) => new Date(allDay ? value + "T00:00:00" : value);
const dayLabel = (date: Date) => new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(date);
const timeLabel = (date: Date) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(date);
function eventLine(event: Event) {
  const start = eventDate(event.start, event.allDay), end = eventDate(event.end, event.allDay);
  if (event.allDay) {
    const lastDay = addDays(end, -1);
    return dayLabel(start) + (lastDay > start ? " – " + dayLabel(lastDay) : "") + " · All day · " + event.title + " · " + event.calendar;
  }
  return dayLabel(start) + " · " + timeLabel(start) + (end > start ? " – " + (dayStart(end).getTime() !== dayStart(start).getTime() ? dayLabel(end) + " " : "") + timeLabel(end) : "") + " · " + event.title + " · " + event.calendar;
}

export function useCalendar(enabled: boolean) {
  const [agenda, setAgenda] = useState<Agenda | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [revision, setRevision] = useState(0);
  const retry = useCallback(() => setRevision(n => n + 1), []);
  useEffect(() => {
    if (!enabled) { setAgenda(null); setStatus("signed-out"); return; }
    const controller = new AbortController();
    let running = false;
    async function load() {
      if (running || controller.signal.aborted || document.hidden) return;
      running = true;
      try {
        const start = dayStart(new Date()), end = addDays(start, 1);
        const params = new URLSearchParams({ start: start.toISOString(), end: end.toISOString() });
        const data = await liveRequest<Agenda>("calendar?" + params, { signal: controller.signal });
        if (typeof data.connected !== "boolean" || !Array.isArray(data.events)) throw new Error("Invalid calendar response");
        if (!controller.signal.aborted) {
          setAgenda(data);
          setStatus(data.connected ? data.sources?.length && !data.sources.some(s => s.status === "ready") ? "unavailable" : "ready" : "disconnected");
        }
      } catch {
        if (!controller.signal.aborted) { setAgenda(null); setStatus("unavailable"); }
      } finally { running = false; }
    }
    void load();
    const visible = () => { if (!document.hidden) void load(); };
    const timer = window.setInterval(visible, 300000);
    window.addEventListener("focus", visible);
    document.addEventListener("visibilitychange", visible);
    return () => { controller.abort(); clearInterval(timer); window.removeEventListener("focus", visible); document.removeEventListener("visibilitychange", visible); };
  }, [enabled, revision]);

  const active = enabled ? status : "signed-out";
  const events = active === "ready" ? [...(agenda?.events ?? [])].sort((a, b) => eventDate(a.start, a.allDay).getTime() - eventDate(b.start, b.allDay).getTime()) : [];
  const now = new Date(), today = dayStart(now), tomorrow = addDays(today, 1);
  const todayEvents = events.filter(e => {
    const start = eventDate(e.start, e.allDay), end = eventDate(e.end, e.allDay);
    return start < tomorrow && (end > today || start >= today);
  });
  const next = todayEvents.find(e => !e.allDay && eventDate(e.start, false) >= now);
  const summaries: Record<Exclude<Status, "ready">, string> = { "signed-out": "Sign in to sync", loading: "Loading calendar…", disconnected: "Connect calendars", unavailable: "Calendar unavailable" };
  const incomplete = agenda?.sources?.some(s => s.status !== "ready") ?? false;
  const summary = active === "ready" ? todayEvents.length + (todayEvents.length === 1 ? " event today" : " events today") + (incomplete ? " · partial" : "") : summaries[active];
  const detail = active === "ready" ? next ? "Next · " + dayLabel(eventDate(next.start, false)) + " " + timeLabel(eventDate(next.start, false)) + " · " + next.title : "No more upcoming timed events today" : "Private calendar sources";
  const lines = active === "ready" ? [
    summary, ...(incomplete ? ["Partial agenda: some calendar sources are disconnected or unavailable."] : []), ...(agenda?.sources?.map(s => s.label + " · " + s.status) ?? []), ...(todayEvents.length ? todayEvents.map(eventLine) : ["No events today in connected calendars."]),
    ...(agenda?.updatedAt ? ["Last synced · " + new Date(agenda.updatedAt).toLocaleString()] : []),
  ] : [summary + ".", active === "disconnected" ? "Connect your private iCloud or Google calendars before syncing." : active === "unavailable" ? "Check calendar connections and try refreshing." : "Calendar events are available only in your signed-in Personal Mode."];
  const rows = todayEvents.map(event => {
    const start = eventDate(event.start, event.allDay), end = eventDate(event.end, event.allDay);
    const time = event.allDay ? "All day" : (start < today ? "Continued" : timeLabel(start)) + (end > start ? " – " + (end > tomorrow ? "Next day" : timeLabel(end)) : "");
    return { ...event, time, finished: !event.allDay && end <= now };
  });
  return { status: active, summary, detail, lines, retry, rows, dateLabel: dayLabel(today), incomplete, sources: agenda?.sources ?? [], updatedAt: agenda?.updatedAt };
}
