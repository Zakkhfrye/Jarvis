import { memoryCategories } from "../../../../lib/demo";
import { normalizeSettings, record } from "../../../../lib/live";
import { ApiError, dbCheck, json, mutateFromApp, readJson, requireOwner, route, uuid } from "../../../../lib/server/live-auth";
import { ensureThread, getSettings, messageFields, usageToday } from "../../../../lib/server/live-data";

export const dynamic = "force-dynamic";

const threadFields = "id,title,updated_at";
const noteFields = "id,title,category,detail,updated_at";
const text = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";

export function GET(request: Request) {
  return route(async () => {
    const owner = await requireOwner();
    const { db } = owner;
    const args = new URL(request.url).searchParams;
    const thread = args.get("thread");
    const query = args.get("search");
    if (query?.trim()) {
      const term = query.trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
      const [titles, matches] = await Promise.all([
        db.from("jarvis_threads").select(threadFields).ilike("title", `%${term}%`).limit(50),
        db.from("jarvis_messages").select("thread_id,text").ilike("text", `%${term}%`).order("created_at", { ascending: false }).limit(50),
      ]);
      dbCheck(titles.error ?? matches.error);
      const ids = [...new Set((matches.data ?? []).map((item) => item.thread_id))];
      const matchingThreads = ids.length ? await db.from("jarvis_threads").select(threadFields).in("id", ids) : null;
      dbCheck(matchingThreads?.error);
      return json({ threads: [...new Map([...(titles.data ?? []), ...(matchingThreads?.data ?? [])].map((item) => [item.id, item])).values()] });
    }
    if (thread) {
      const { data, error } = await db.from("jarvis_messages").select(messageFields).eq("thread_id", uuid(thread)).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(250);
      dbCheck(error);
      return json({ messages: data?.reverse() ?? [] });
    }
    const [threads, memories, settings, usage] = await Promise.all([
      db.from("jarvis_threads").select(threadFields).order("updated_at", { ascending: false }).limit(250),
      db.from("jarvis_memories").select(noteFields).order("updated_at", { ascending: false }).limit(250),
      getSettings(owner), usageToday(owner),
    ]);
    dbCheck(threads.error ?? memories.error);
    return json({ threads: threads.data ?? [], memories: memories.data ?? [], settings, usage });
  });
}

export function POST(request: Request) {
  return route(async () => {
    const owner = await requireOwner();
    const { db } = owner;
    mutateFromApp(request, owner.settings);
    const body = record(await readJson(request));
    if (body.action === "create-thread") {
      const { data, error } = await db.from("jarvis_threads").insert({ title: text(body.title, 100) || "New conversation" }).select(threadFields).single();
      dbCheck(error);
      return json({ thread: data }, 201);
    }
    if (body.action === "delete-thread") {
      const { error } = await db.from("jarvis_threads").delete().eq("id", uuid(body.id));
      dbCheck(error);
      return json({ ok: true });
    }
    if (body.action === "save-memory") {
      const note = record(body.note);
      const values = { title: text(note.title, 100), detail: text(note.detail, 2000), category: text(note.category, 40), updated_at: new Date().toISOString() };
      if (!values.title || !values.detail || !memoryCategories.includes(values.category)) throw new ApiError(400, "Enter a title, category and details.");
      const query = note.id ? db.from("jarvis_memories").update(values).eq("id", uuid(note.id)) : db.from("jarvis_memories").insert(values);
      const { data, error } = await query.select(noteFields).maybeSingle();
      dbCheck(error);
      if (!data) throw new ApiError(404, "The memory no longer exists.");
      return json({ note: data });
    }
    if (body.action === "delete-memory") {
      const { error } = await db.from("jarvis_memories").delete().eq("id", uuid(body.id));
      dbCheck(error);
      return json({ ok: true });
    }
    if (body.action === "save-settings") {
      const settings = normalizeSettings(body.settings);
      const { error } = await db.from("jarvis_settings").upsert({ user_id: owner.userId, ...settings });
      dbCheck(error);
      return json({ settings });
    }
    if (body.action === "voice-transcript") {
      const thread_id = uuid(body.thread);
      await ensureThread(owner, thread_id);
      const role = body.role;
      const transcript = text(body.text, 4000);
      if (!transcript || (role !== "user" && role !== "assistant")) throw new ApiError(400, "Invalid voice transcript.");
      const { data, error } = await db.from("jarvis_messages").upsert({
        id: uuid(body.id), thread_id, role, text: transcript, source: "voice",
      }, { onConflict: "id", ignoreDuplicates: true }).select(messageFields).maybeSingle();
      dbCheck(error);
      return json({ message: data });
    }
    throw new ApiError(400, "Unknown workspace action.");
  });
}
