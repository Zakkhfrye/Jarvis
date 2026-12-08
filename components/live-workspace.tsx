"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Globe, Keyboard, Mic, MicOff, Paperclip, Plus, Search, Send, Square, Trash2, X } from "lucide-react";
import { stateLabels, type Memory, type OrbState } from "../lib/demo";
import { liveDefaults, liveTextModel, liveVoiceModel, liveVoices, maximumAttachment, preferenceChoices, safeCitation, type LiveMessage, type LiveSettings, type LiveWorkspace as WorkspaceData, type Thread } from "../lib/live";
import { LiveError, livePost, liveRequest } from "./live-client";
import { MemoryPanel } from "./panels";
import { useRealtime } from "./use-realtime";
import { dashboardSelection, type DashboardSnapshot } from "../lib/dashboard-context";

type Props = {
  view: "dashboard" | "conversation" | "memory" | "settings";
  thread: string | null;
  onThread: (id: string | null) => void;
  onFailure: (error: unknown) => void;
  dashboardSnapshot: DashboardSnapshot;
  renderStage?: (state: OrbState) => ReactNode;
  renderHeader?: ReactNode;
};

const voices: Record<(typeof liveVoices)[number], string> = {
  marin: "Marin", shimmer: "Shimmer", coral: "Coral", sage: "Sage", verse: "Verse",
};

function LiveSettingsForm({ workspace, onSave, pending }: {
  workspace: WorkspaceData; onSave: (settings: LiveSettings) => Promise<boolean>; pending: boolean;
}) {
  const [draft, setDraft] = useState<LiveSettings | null>(null);
  const settings = draft ?? workspace.settings;
  const edit = (values: Partial<LiveSettings>) => setDraft({ ...settings, ...values });
  const editPreferences = (prefs: Partial<LiveSettings["preferences"]>) => edit({ preferences: { ...settings.preferences, ...prefs } });
  const { usage } = workspace;

  return <form className="panel-body settings-body live-settings" onSubmit={async (event) => {
    event.preventDefault();
    if (await onSave(settings)) setDraft(null);
  }}>
    <section>
      <h3>Live usage today</h3>
      <p>Supabase connected · OpenAI configured. Text: {liveTextModel}. Voice: {liveVoiceModel}.</p>
      <p>{usage.text} text requests · {usage.voice} voice credentials · {usage.input_tokens + usage.output_tokens} measured text tokens.</p>
      <p>Estimated and reserved cost: <strong>${(usage.estimated_micros / 1_000_000).toFixed(3)}</strong>. Counts reset at midnight UTC. OpenAI bills actual usage separately.</p>
    </section>
    <section><h3>Personality and voice</h3><div className="settings-grid">
      {Object.entries(preferenceChoices).map(([key, options]) => {
        const field = key as keyof typeof preferenceChoices;
        return <label key={field}><span className="setting-label">{field === "length" ? "Response length" : field}</span><select value={settings.preferences[field]} onChange={(event) => editPreferences({ [field]: event.target.value })}>
          {options.map((option) => <option key={option}>{option}</option>)}
        </select></label>;
      })}
      <label>Realtime voice<select value={settings.preferences.voice} onChange={(event) => editPreferences({ voice: event.target.value as typeof liveVoices[number] })}>
        {liveVoices.map((voice) => <option key={voice} value={voice}>{voices[voice]}</option>)}
      </select></label>
      <label>Speech speed<select value={settings.preferences.speed} onChange={(event) => editPreferences({ speed: Number(event.target.value) })}>
        {[0.75, 0.9, 1, 1.1, 1.25].map((speed) => <option value={speed} key={speed}>{speed}×</option>)}
      </select></label>
      <label className="memory-note">Custom instructions<textarea rows={3} maxLength={1000} value={settings.preferences.instructions} onChange={(event) => editPreferences({ instructions: event.target.value })} /></label>
    </div></section>
    <section><h3>Usage limits</h3><p>JARVIS checks these limits before sending text or creating a voice credential. Voice adds a $0.05 estimate per credential.</p>
      <div className="settings-grid">
        <label>Text requests per day<input type="number" min={0} max={200} step={1} required value={settings.daily_text} onChange={(event) => edit({ daily_text: Number(event.target.value) })} /></label>
        <label>Voice sessions per day<input type="number" min={0} max={30} step={1} required value={settings.daily_voice} onChange={(event) => edit({ daily_voice: Number(event.target.value) })} /></label>
        <label>Daily estimated budget (USD)<input type="number" min={0} max={5} step={0.01} required value={settings.daily_budget_micros / 1_000_000} onChange={(event) => edit({ daily_budget_micros: Math.round(Number(event.target.value) * 1_000_000) })} /></label>
        <label className="setting-check"><input type="checkbox" checked={settings.voice_enabled} onChange={(event) => edit({ voice_enabled: event.target.checked })} /> Enable live voice</label>
      </div>
    </section>
    <button className="primary-button" type="submit" disabled={!draft || pending}>Save live settings</button>
  </form>;
}

export function LiveWorkspace({ view, thread, onThread, onFailure, renderStage, renderHeader, dashboardSnapshot }: Props) {
  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [messages, setMessages] = useState<LiveMessage[]>([]);
  const [input, setInput] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [research, setResearch] = useState(false);
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const [textMode, setTextMode] = useState(view === "conversation");
  const [orb, setOrb] = useState<OrbState>("standby");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<Thread[] | null>(null);
  const [deleting, setDeleting] = useState("");
  const attachment = useRef<HTMLInputElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const selected = useRef(thread);
  const generation = useRef(0);
  const workspaceVersion = useRef(0);
  const mutation = useRef(false);
  const alive = useRef(true);
  const queuedVoice = useRef(Promise.resolve());

  function error(error: unknown) {
    if (!alive.current) return;
    setNotice(error instanceof Error ? error.message : "Could not reach live services.");
    onFailure(error);
  }

  async function refreshWorkspace(signal?: AbortSignal) {
    const version = ++workspaceVersion.current;
    const next = await liveRequest<WorkspaceData>("workspace", { signal });
    if (alive.current && workspaceVersion.current === version) setWorkspace(next);
  }

  async function refreshMessages(id: string, signal?: AbortSignal) {
    const version = ++generation.current;
    const result = await liveRequest<{ messages: LiveMessage[] }>(`workspace?thread=${id}`, { signal });
    if (alive.current && selected.current === id && generation.current === version) setMessages(result.messages);
  }

  function saveTranscript(id: string, role: "user" | "assistant", text: string) {
    const payload = { action: "voice-transcript", thread: id, role, text, id: crypto.randomUUID() };
    queuedVoice.current = queuedVoice.current.then(async () => {
      const result = await livePost<{ message: LiveMessage | null }>("workspace", payload);
      const message = result.message;
      if (alive.current && selected.current === id && message) {
        generation.current++;
        setMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
      }
    }).catch(error);
  }

  const voice = useRealtime(saveTranscript, error, dashboardSnapshot);

  useEffect(() => {
    alive.current = true;
    const abort = new AbortController();
    let loading = false;
    const refresh = async () => {
      if (document.hidden || loading || abort.signal.aborted || mutation.current) return;
      loading = true;
      try {
        await refreshWorkspace(abort.signal);
        if (selected.current) await refreshMessages(selected.current, abort.signal);
      } catch (failure) { if (!abort.signal.aborted) error(failure); }
      finally { loading = false; }
    };
    void refresh();
    const interval = setInterval(() => { void refresh(); }, 8000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      alive.current = false;
      abort.abort();
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
    };
  // Polling reads the currently selected thread from its ref.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (thread !== selected.current) {
      selected.current = thread;
      generation.current++;
      setMessages([]);
    }
    if (!thread) return;
    const abort = new AbortController();
    void refreshMessages(thread, abort.signal).catch((failure) => { if (!abort.signal.aborted) error(failure); });
    return () => abort.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread]);

  useEffect(() => {
    if (!search.trim()) { setResults(null); return; }
    const abort = new AbortController();
    const timer = setTimeout(() => {
      void liveRequest<{ threads: Thread[] }>(`workspace?search=${encodeURIComponent(search)}`, { signal: abort.signal })
        .then((value) => setResults(value.threads)).catch((failure) => { if (!abort.signal.aborted) error(failure); });
    }, 250);
    return () => { clearTimeout(timer); abort.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages]);

  function select(id: string | null) {
    if (id && id === selected.current) return;
    voice.stop();
    selected.current = id;
    generation.current++;
    setMessages([]);
    setNotice("");
    setOrb("standby");
    onThread(id);
  }

  async function getThread(title?: string) {
    if (selected.current) return selected.current;
    const { thread: created } = await livePost<{ thread: Thread }>("workspace", { action: "create-thread", title: title || "Voice conversation" });
    if (!alive.current) return created.id;
    selected.current = created.id;
    onThread(created.id);
    setWorkspace((current) => current ? { ...current, threads: [created, ...current.threads] } : current);
    return created.id;
  }

  async function change(action: unknown) {
    if (mutation.current) return false;
    mutation.current = true;
    setPending(true);
    setNotice("");
    try {
      await livePost("workspace", action);
      await refreshWorkspace();
      return true;
    } catch (failure) { error(failure); return false; }
    finally { mutation.current = false; setPending(false); }
  }

  function updateMemories(next: Memory[]) {
    const previous = workspace?.memories ?? [];
    const removed = previous.find((item) => !next.some((note) => note.id === item.id));
    if (removed) { void change({ action: "delete-memory", id: removed.id }); return; }
    const changed = next.find((note) => !previous.some((item) => note.id === item.id && note.title === item.title && note.detail === item.detail && note.category === item.category));
    if (changed) void change({ action: "save-memory", note: { ...changed, id: previous.some((item) => item.id === changed.id) ? changed.id : undefined } });
  }

  async function send() {
    if ((!input.trim() && !file) || mutation.current || voice.connecting) return;
    voice.stop();
    mutation.current = true;
    setPending(true);
    setOrb("processing");
    setNotice("");
    try {
      const id = await getThread(input.trim().slice(0, 100) || "Analyze attachment");
      if (!alive.current) return;
      const form = new FormData();
      form.set("thread", id); form.set("text", input.trim()); form.set("research", String(research));
      if (file) form.set("file", file);
      const topics = dashboardSelection(input.trim());
      if (topics.length) form.set("dashboard", JSON.stringify(Object.fromEntries(topics.map(topic=>[topic,dashboardSnapshot[topic]]))));
      const response = await liveRequest<{ messages: LiveMessage[] }>("chat", { method: "POST", body: form });
      if (!alive.current) return;
      if (selected.current === id) {
        generation.current++;
        setMessages((current) => [...current.filter((old) => !response.messages.some((message) => old.id === message.id)), ...response.messages]);
      }
      setInput(""); setFile(null);
      if (attachment.current) attachment.current.value = "";
      setOrb("completed");
      await refreshWorkspace();
    } catch (failure) { setOrb("error"); error(failure); }
    finally { mutation.current = false; setPending(false); }
  }

  const busy = pending || voice.connecting;
  const showNotice = notice && <p className="live-notice" role="status">{notice}</p>;
  const workspaceSettings = workspace?.settings ?? liveDefaults;
  const composer = <form className="command-form live-composer" onSubmit={(event) => { event.preventDefault(); void send(); }}>
    {file && <div className="attachment-chip"><Paperclip size={13} /><span>{file.name}</span><button aria-label="Remove live attachment" type="button" onClick={() => { setFile(null); if (attachment.current) attachment.current.value = ""; }}><X size={13} /></button></div>}
    <div className="composer">
      <input type="file" ref={attachment} tabIndex={-1} className="visually-hidden" aria-label="Choose live attachment" accept="image/jpeg,image/png,image/webp,.pdf,.docx,.txt,.md,.csv" onChange={(event) => {
        const chosen = event.target.files?.[0];
        if (chosen && chosen.size > maximumAttachment) { setNotice("Choose a file up to 3 MB."); event.target.value = ""; setFile(null); return; }
        setFile(chosen ?? null);
      }} />
      <button type="button" className="icon-button" aria-label="Attach a file for analysis" onClick={() => attachment.current?.click()}><Paperclip size={17} /></button>
      <input className="command-input" aria-label="Message JARVIS live" placeholder="Message JARVIS…" maxLength={4000} value={input} onChange={(event) => setInput(event.target.value)} />
      <button type="submit" className="send-button" aria-label="Send live message" disabled={busy || (!input.trim() && !file)}><Send size={16} /></button>
    </div>
    <label className="live-research"><input type="checkbox" checked={research} onChange={(event) => setResearch(event.target.checked)} /><Globe size={14} /> Search the web</label>
  </form>;

  const voiceControls = <div className="voice-area">
    <div className="voice-controls">
      <button className="round-control" aria-label="Switch to live keyboard" onClick={() => { voice.stop(); setTextMode(true); }}><Keyboard size={19} /></button>
      <button className="mic-button" aria-label={voice.active || voice.connecting ? "End live voice session" : "Start live voice session"} disabled={pending || !workspaceSettings.voice_enabled} onClick={() => {
        setNotice(""); setOrb("standby");
        if (voice.active || voice.connecting) voice.stop();
        else void voice.start(() => getThread());
      }}>{voice.active || voice.connecting ? <Square size={19} /> : <Mic size={23} />}</button>
      <button className={`round-control ${voice.muted ? "muted" : ""}`} disabled={!voice.active} aria-pressed={voice.muted} aria-label={voice.muted ? "Unmute live microphone" : "Mute live microphone"} onClick={voice.toggleMute}><MicOff size={18} /></button>
    </div>
    <div className="live-voice-actions">
      <span className="voice-hint">{voice.connecting ? "Connecting" : voice.muted ? "Microphone muted" : voice.active ? "Continuous voice · tap square to end" : "Tap to start live voice"}</span>
      {voice.active && (voice.state === "speaking" || voice.state === "processing") && <button className="secondary-button" onClick={voice.interrupt}>Interrupt speech</button>}
      {voice.blockedPlayback && <button className="secondary-button" onClick={() => { void voice.enablePlayback(); }}>Enable audio</button>}
    </div>
  </div>;

  if (view === "dashboard") {
    const state = voice.active || voice.connecting || voice.state === "error" ? voice.state : orb;
    const lastReply = [...messages].reverse().find((message) => message.role === "assistant");
    return <section className="hero panel" data-state={state} aria-label="JARVIS interaction">
      {renderHeader}
      {renderStage?.(state)}
      <div className="hero-body">
        <div className="state-label" role="status"><span />{stateLabels[state]}</div>
        <p className="hero-message">{lastReply?.text ?? "How can I assist you, Zakk?"}</p>
        {lastReply?.citations.length ? <Citations message={lastReply} /> : null}
        {showNotice}
        {!textMode ? voiceControls : <div className="hero-composer">{composer}<button className="icon-button" aria-label="Switch to live voice controls" onClick={() => setTextMode(false)}><Mic size={18} /></button></div>}
      </div>
    </section>;
  }

  if (view === "memory") return <>{showNotice}{workspace ? <MemoryPanel memories={workspace.memories} onChange={updateMemories} /> : <p className="panel-body empty">Loading synchronized memory…</p>}</>;
  if (view === "settings") return <>{showNotice}{workspace ? <LiveSettingsForm workspace={workspace} pending={pending} onSave={(settings) => change({ action: "save-settings", settings })} /> : <p className="panel-body empty">Loading live settings…</p>}</>;

  const threads = results ?? workspace?.threads ?? [];
  return <div className="panel-body conversation-body">
    <div className="field-row">
      <label className="search-field"><Search size={16} /><input aria-label="Search live conversations" placeholder="Search live conversations…" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <button className="secondary-button" disabled={busy} onClick={() => select(null)}><Plus size={16} /> New conversation</button>
    </div>
    <div className="live-thread-list" aria-label="Live conversations">
      {threads.map((item) => <button className="secondary-button" key={item.id} aria-pressed={thread === item.id} disabled={busy} onClick={() => select(item.id)}>{item.title}</button>)}
      {!threads.length && <p className="empty">{search ? "No matching conversations." : "No saved conversations yet."}</p>}
    </div>
    {thread && <div className="button-row">
      {deleting === thread ? <><button className="secondary-button danger" disabled={busy} onClick={async () => {
        if (await change({ action: "delete-thread", id: thread })) { select(null); setDeleting(""); setSearch(""); }
      }}>Confirm conversation deletion</button><button className="secondary-button" onClick={() => setDeleting("")}>Cancel</button></> : <button className="secondary-button danger" disabled={busy} onClick={() => setDeleting(thread)}><Trash2 size={16} /> Delete conversation</button>}
    </div>}
    <div className="transcript" ref={transcript} role="log" aria-label="Live conversation history">
      {messages.map((message) => <article key={message.id} className={`message ${message.role}`}>
        <span>{message.role === "assistant" ? "JARVIS · LIVE" : "ZAKK"}{message.source === "voice" ? " · VOICE" : ""}</span>
        <p>{message.text}</p><Citations message={message} />
      </article>)}
      {pending && <p className="empty">Working…</p>}
    </div>
    {showNotice}
    {composer}
  </div>;
}

function Citations({ message }: { message: LiveMessage }) {
  const citations = message.citations.map(safeCitation).filter((citation) => citation !== null);
  if (!citations.length) return null;
  return <ul className="live-citations">{citations.map((item) => <li key={item.url}><a href={item.url} target="_blank" rel="noreferrer">{item.title}</a></li>)}</ul>;
}
