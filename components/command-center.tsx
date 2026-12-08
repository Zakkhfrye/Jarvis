"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ComponentType } from "react";
import {
  Activity, ArrowDownRight, ArrowRight, ArrowUpRight, AudioLines, Bell, BriefcaseBusiness, CalendarDays, Check, ChevronDown,
  CircleHelp, ClipboardList, CloudSun, Database, FolderKanban, House, Keyboard, LayoutDashboard, Mail, Maximize,
  MessageSquare, Mic, MicOff, Minimize, Newspaper, Paperclip, Send, Settings2, Shield, Sparkles,
  Square, Wallet, X,
} from "lucide-react";
import { briefing, defaults, demoAnswer, initialTasks, modules, parseCommand, stateLabels, welcome, type Memory, type Message, type ModuleId, type OrbState, type Settings, type Task } from "../lib/demo";
import { Orb } from "./orb";
import { useAppearance } from "./appearance-provider";
import { AppearanceSettings } from "./appearance-settings";
import { LiveAccessPanel, useLiveAccess } from "./live-access";
import { LiveWorkspace } from "./live-workspace";
import { useWorkspaceMode } from "./use-workspace-mode";
import { WorkMode } from "./work-mode";
import { useWeather } from "./use-weather";
import { useCalendar } from "./use-calendar";
import { newsCategories, useNews } from "./use-news";
import { downloadJson, MemoryPanel, SettingsPanel, TasksPanel } from "./panels";

const storageKey = "jarvis.demo.v1";
const pages = [
  { id: "dashboard", label: "Command Center", icon: LayoutDashboard },
  { id: "conversation", label: "Conversations", icon: MessageSquare },
  { id: "tasks", label: "Tasks", icon: ClipboardList },
  { id: "memory", label: "Memory", icon: Database },
  { id: "settings", label: "Settings", icon: Settings2 },
] as const;
type Page = typeof pages[number]["id"];
type Panel = ModuleId | "briefing" | "about" | "live";
type Saved = { settings: Settings; tasks: Task[]; messages: Message[]; memories: Memory[] };
const fresh = (): Saved => ({ settings: defaults, tasks: initialTasks, messages: [welcome], memories: [] });

const moduleIcons: Record<ModuleId, ComponentType<{ size?: number }>> = {
  weather: CloudSun, calendar: CalendarDays, tasks: ClipboardList, news: Newspaper, email: Mail, reminders: Bell,
  finances: Wallet, home: House, projects: FolderKanban, notifications: Bell,
};

const quickCommands = [
  { label: "Daily briefing", command: "Give me a briefing", icon: Sparkles },
  { label: "Plan my day", command: "Plan my day", icon: CalendarDays },
  { label: "Show my tasks", command: "Show my tasks", icon: ClipboardList },
];

interface Recognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type VoiceWindow = Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };

function Mark({ size = 26 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 2.5 27.7 9.3v13.4L16 29.5 4.3 22.7V9.3L16 2.5Z" stroke="currentColor" strokeWidth="1.3" />
    <path d="M16 7.7 23.2 12v8L16 24.3 8.8 20v-8L16 7.7Z" stroke="currentColor" strokeOpacity=".6" />
    <path d="m16 10.8 4.6 2.6v5.2L16 21.2l-4.6-2.6v-5.2l4.6-2.6Z" fill="currentColor" fillOpacity=".22" stroke="currentColor" strokeWidth=".8" />
    <circle cx="16" cy="16" r="1.5" fill="currentColor" />
  </svg>;
}

function Wave({ right = false }: { right?: boolean }) {
  const bars = [3, 5, 9, 6, 12, 18, 10, 28, 46, 25, 13, 31, 50, 32, 15, 23, 12, 7, 11, 5, 3];
  return <div className={`wave ${right ? "wave-right" : "wave-left"}`} aria-hidden="true">
    {bars.map((height, index) => <i key={index} style={{ height, animationDelay: `${index * -61}ms` }} />)}
  </div>;
}

function deviceDate() {
  return new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(new Date());
}

function deviceGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function CommandCenter() {
  const access = useLiveAccess();
  const { value: appearance, setConnected, setWorkspace } = useAppearance();
  const appearanceOnline = access.authenticated && access.online;
  useEffect(() => {
    setConnected(appearanceOnline);
    return () => setConnected(false);
  }, [appearanceOnline, setConnected]);
  const workspaceMode = useWorkspaceMode(access.authenticated, access.online);
  const weather = useWeather(workspaceMode.mode === "personal");
  const calendar = useCalendar(access.live && workspaceMode.mode === "personal");
  const news = useNews(workspaceMode.mode === "personal");
  useLayoutEffect(() => {
    setWorkspace(workspaceMode.mode);
    return () => setWorkspace("personal");
  }, [workspaceMode.mode, setWorkspace]);
  const [liveThread, setLiveThread] = useState<string | null>(null);
  const [data, setData] = useState<Saved>(fresh);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState<Page>("dashboard");
  const [panel, setPanel] = useState<Panel | null>(null);
  const [mode, setMode] = useState<"voice" | "text">("voice");
  const [state, setState] = useState<OrbState>("standby");
  const [muted, setMuted] = useState(false);
  const [focus, setFocus] = useState(false);
  const [input, setInput] = useState("");
  const [file, setFile] = useState("");
  const [notice, setNotice] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [date, setDate] = useState("");
  const [greeting, setGreeting] = useState("Welcome");
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const microphone = useRef<Recognition | null>(null);
  const commandTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const standbyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const commandField = useRef<HTMLInputElement>(null);
  const attachmentField = useRef<HTMLInputElement>(null);
  const busy = state === "processing" || state === "executing";

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const saved = JSON.parse(raw) as Saved;
        setData({ ...fresh(), ...saved, settings: { ...defaults, ...saved.settings } });
      }
    } catch {
      setStorageNotice("Local data could not be loaded.");
    }
    setReady(true);
    const updateClock = () => { setDate(deviceDate()); setGreeting(deviceGreeting()); };
    updateClock();
    const interval = window.setInterval(updateClock, 30_000);
    const synth = window.speechSynthesis;
    const updateVoices = () => setVoices(synth?.getVoices().filter((voice) => voice.localService) ?? []);
    updateVoices();
    synth?.addEventListener("voiceschanged", updateVoices);
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    return () => {
      window.clearInterval(interval);
      synth?.removeEventListener("voiceschanged", updateVoices);
      clearTimeout(commandTimer.current);
      clearTimeout(standbyTimer.current);
      microphone.current?.abort();
      synth?.cancel();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(storageKey, JSON.stringify(data)); }
    catch { setStorageNotice("This browser couldn’t save your changes. You can export them in Settings."); }
  }, [data, ready]);

  useEffect(() => {
    if (!access.live && workspaceMode.mode !== "work") return;
    const recognition = microphone.current;
    microphone.current = null;
    recognition?.abort();
    window.speechSynthesis?.cancel();
    clearTimeout(commandTimer.current);
    clearTimeout(standbyTimer.current);
    commandTimer.current = undefined;
    setState("standby");
    setInput("");
    setFile("");
    setNotice("");
  }, [access.live, workspaceMode.mode]);

  useEffect(() => {
    if (workspaceMode.mode !== "work") return;
    setPanel(null);
    setFocus(false);
    setPage("dashboard");
  }, [workspaceMode.mode]);

  useEffect(() => {
    if (panel && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!panel && dialog.current?.open) dialog.current.close();
  }, [panel]);

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [data.messages, page]);

  useEffect(() => {
    if (!focus) return;
    const exit = (event: KeyboardEvent) => { if (event.key === "Escape") setFocus(false); };
    document.addEventListener("keydown", exit);
    return () => document.removeEventListener("keydown", exit);
  }, [focus]);

  function settle(next: OrbState) {
    clearTimeout(standbyTimer.current);
    setState(next);
    standbyTimer.current = setTimeout(() => setState("standby"), next === "error" ? 3800 : 2900);
  }

  function stopAudio() {
    const active = microphone.current;
    microphone.current = null;
    active?.abort();
    window.speechSynthesis?.cancel();
  }

  function speak(text: string) {
    const synth = window.speechSynthesis;
    if (!synth || !("SpeechSynthesisUtterance" in window)) { settle("completed"); return; }
    synth.cancel();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.rate = Number(data.settings.speed);
    speech.voice = voices.find((voice) => voice.voiceURI === data.settings.voice)
      ?? voices.find((voice) => voice.lang.startsWith("en") && /samantha|ava|victoria|serena|zira/i.test(voice.name))
      ?? voices.find((voice) => voice.lang.startsWith("en"))
      ?? null;
    if (!speech.voice) { setNotice("No device voice is available. Your response is available as text."); settle("completed"); return; }
    speech.onstart = () => setState("speaking");
    speech.onend = () => settle("completed");
    speech.onerror = (event) => {
      if (event.error === "canceled" || event.error === "interrupted") return;
      setNotice("The device couldn’t play this reply. Your response is available as text.");
      settle("completed");
    };
    synth.speak(speech);
  }

  function send(text: string, aloud = false, attachment = "") {
    const prompt = text.trim().slice(0, 1200);
    if ((!prompt && !attachment) || busy || commandTimer.current) return;
    stopAudio();
    clearTimeout(standbyTimer.current);
    setNotice("");
    setInput("");
    setFile("");
    if (attachmentField.current) attachmentField.current.value = "";
    const command = parseCommand(prompt);
    setState(command.type === "task" ? "executing" : "processing");
    const message: Message = { id: crypto.randomUUID(), role: "user", text: [prompt, attachment && `Attachment: ${attachment}`].filter(Boolean).join("\n") };
    setData((current) => ({ ...current, messages: [...current.messages, message] }));
    commandTimer.current = setTimeout(() => {
      commandTimer.current = undefined;
      const response = demoAnswer(prompt, data.settings, data.tasks, attachment, weather.lines);
      const reply: Message = { id: crypto.randomUUID(), role: "assistant", text: response.trim() };
      const task = command.type === "task" && command.title ? { id: crypto.randomUUID(), title: command.title, done: false } : null;
      setData((current) => ({
        ...current,
        messages: [...current.messages, reply],
        tasks: task ? [...current.tasks, task] : current.tasks,
      }));
      settle("completed");
      if (aloud) speak(response);
    }, 460);
  }

  function toggleMic() {
    if (busy) return;
    if (muted) { setNotice("Unmute the microphone to use voice input."); return; }
    if (microphone.current) { microphone.current.stop(); return; }
    if (state === "speaking") { stopAudio(); setState("standby"); return; }
    const browser = window as VoiceWindow;
    const SpeechRecognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setNotice("Speech recognition is unavailable in this browser. You can use the keyboard.");
      setMode("text");
      settle("error");
      return;
    }
    stopAudio();
    clearTimeout(standbyTimer.current);
    setNotice("");
    const recognition = new SpeechRecognition();
    microphone.current = recognition;
    recognition.lang = "en-US";
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      if (microphone.current !== recognition) return;
      microphone.current = null;
      const text = event.results[0]?.[0]?.transcript;
      if (text) send(text, true);
      else settle("standby");
    };
    recognition.onerror = (event) => {
      if (microphone.current !== recognition) return;
      microphone.current = null;
      setNotice(event.error === "not-allowed" ? "Microphone permission was denied. Check your browser’s site settings or use the keyboard." : "I couldn’t capture your command. Try again or use the keyboard.");
      settle("error");
    };
    recognition.onend = () => {
      if (microphone.current !== recognition) return;
      microphone.current = null;
      settle("standby");
    };
    try { recognition.start(); setState("listening"); }
    catch { microphone.current = null; setNotice("Voice input couldn’t start. Try the keyboard."); settle("error"); }
  }

  function interruptVoice() {
    if (microphone.current || state === "speaking") {
      stopAudio();
      settle("standby");
    }
  }

  function navigate(next: Page) {
    if (next !== "dashboard") interruptVoice();
    setPage(next);
    setFocus(false);
    window.scrollTo(0, 0);
  }

  function textMode() {
    interruptVoice();
    setMode("text");
    window.requestAnimationFrame(() => commandField.current?.focus());
  }

  function resetData() {
    stopAudio();
    clearTimeout(commandTimer.current);
    clearTimeout(standbyTimer.current);
    commandTimer.current = undefined;
    setState("standby");
    setNotice("");
    setStorageNotice("");
    setData(fresh());
  }

  if (workspaceMode.mode === "work") {
    return <WorkMode toPersonal={() => workspaceMode.choose("personal")} syncStatus={workspaceMode.status}
      reduced={data.settings.performance} />;
  }

  const lastMessage = data.messages.at(-1) ?? welcome;
  const latestAssistant = [...data.messages].reverse().find((message) => message.role === "assistant") ?? welcome;
  const currentModule = modules.find((module) => module.id === panel);
  const openTasks = data.tasks.filter((task) => !task.done).length;
  const pageTitle = pages.find((item) => item.id === page)?.label ?? "Command Center";
  const brief = briefing(data.settings.briefing, data.tasks, weather.lines, calendar.lines, news.lines);
  const newsCategoryControls = <div className="field-row" role="group" aria-label="News categories" style={{flexWrap:"wrap"}}>{newsCategories.map(category=><button key={category} type="button" className={news.categories.includes(category)?"primary-button":"secondary-button"} aria-pressed={news.categories.includes(category)} onClick={()=>news.toggleCategory(category)}>{category}</button>)}</div>;
  const weatherLocationControls = <div className="field-row" role="group" aria-label="Weather location">
    <button type="button" className="secondary-button" aria-pressed={weather.locationMode === "home"} onClick={() => weather.chooseLocation("home")}>Kent, WA</button>
    <button type="button" className="secondary-button" aria-pressed={weather.locationMode === "gps"} onClick={() => weather.chooseLocation("gps")}>Use my location</button>
  </div>;
  const firstResponse = latestAssistant.id === welcome.id;

  const commandForm = <form className="command-form" onSubmit={(event) => { event.preventDefault(); send(input, false, file); }}>
    {file && <div className="attachment-chip"><Paperclip size={13} /><span>{file}</span><button aria-label="Remove attachment" type="button" onClick={() => { setFile(""); if (attachmentField.current) attachmentField.current.value = ""; }}><X size={13} /></button></div>}
    <div className="composer">
      <input type="file" ref={attachmentField} className="visually-hidden" tabIndex={-1} aria-label="Choose attachment" accept="image/*,.pdf,.txt,.doc,.docx" onChange={(event) => setFile(event.target.files?.[0]?.name ?? "")} />
      <button type="button" className="icon-button" aria-label="Attach a file" onClick={() => attachmentField.current?.click()}><Paperclip size={17} /></button>
      <input ref={commandField} className="command-input" aria-label="Message JARVIS" value={input} maxLength={1200} onChange={(event) => setInput(event.target.value)} placeholder="Message JARVIS…" />
      <button type="submit" className="send-button" aria-label="Send message" disabled={busy || (!input.trim() && !file)}><Send size={16} /></button>
    </div>
  </form>;

  const dashboardSnapshot = {
    calendar: ["Device date: " + new Date().toLocaleDateString() + " · " + Intl.DateTimeFormat().resolvedOptions().timeZone, ...calendar.lines],
    weather: weather.lines,
    news: [news.summary, ...(news.checkedAt ? ["Last checked: " + news.checkedAt] : []), ...news.sources.map(source=>source.category+" · "+source.source+" · "+source.status), ...news.articles.slice(0,18).map(article=>article.source+" · "+article.publishedAt+" · "+article.title+" · "+article.url)],
    tasks: ["Device-local JARVIS tasks only; excludes demo examples. No due dates or reminder delivery.", ...data.tasks.filter(task=>!task.id.startsWith("sample-")).slice(0,35).map(task=>(task.done?"Completed: ":"Open: ")+task.title)],
  };
  const liveProps = { thread: liveThread, onThread: setLiveThread, onFailure: access.handleFailure, dashboardSnapshot };
  const heroHeader = <div className="hero-header"><span><span className="hero-dot" /> JARVIS INTERFACE</span><button className="icon-button fullscreen" onClick={() => setFocus(!focus)} aria-label={focus ? "Exit command center mode" : "Enter full-screen command center mode"}>{focus ? <Minimize size={17} /> : <Maximize size={17} />}</button></div>;
  const orbStage = (orbState: OrbState) => <div className="orb-stage">
    <span className="corner corner-tl" /><span className="corner corner-tr" /><span className="corner corner-bl" /><span className="corner corner-br" />
    <Wave /><Orb state={orbState} reduced={data.settings.performance} appearance={appearance} /><Wave right />
  </div>;

  return <div className={`app-shell ${focus ? "focus-mode" : ""} ${data.settings.performance ? "performance" : ""}`}>
    <aside className="sidebar">
      <button className="brand" onClick={() => navigate("dashboard")} aria-label="JARVIS home"><span className="brand-mark"><Mark /></span><span><strong>J.A.R.V.I.S.</strong><small>PERSONAL AI ASSISTANT</small></span></button>
      <nav aria-label="Workspace" className="navigation">
        <span className="nav-caption">WORKSPACE</span>
        {pages.map(({ id, icon: Icon, label }) => <button key={id} aria-label={label} onClick={() => navigate(id)} className={page === id ? "nav-link active" : "nav-link"} aria-current={page === id ? "page" : undefined}>
          <Icon size={18} /><span>{label}</span>{page === id && <i />}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <button className="nav-link help" aria-label="About demo mode" onClick={() => setPanel("about")}><CircleHelp size={17} /><span>About demo mode</span></button>
        <div className="system-card"><div><span className="green-dot" /> System online</div><span>{access.live ? "PRIVATE SESSION" : "LOCAL SESSION"}</span><Activity className="system-icon" size={18} /></div>
      </div>
    </aside>

    <main className="main">
      <header className="topbar">
        <div className="breadcrumb"><span className="mobile-mark"><Mark size={23} /></span><span className="workspace-crumb">Workspace</span><span className="slash">/</span><strong>{pageTitle}</strong></div>
        <div className="top-actions">
          <button className="secondary-button open-work" aria-label="Switch to Work Mode" onClick={() => {
            stopAudio();
            workspaceMode.choose("work");
          }}><BriefcaseBusiness size={16} /><span>Work Mode</span></button>
          <button className={`demo-badge ${access.live ? "live-badge" : ""}`} onClick={() => setPanel(access.configured ? "live" : "about")}><span /> {access.live ? "LIVE MODE" : "DEMO MODE"}</button>
          <button className="icon-button notifications" onClick={() => setPanel("notifications")} aria-label="Notifications"><Bell size={17} /></button>
          <span className="top-divider" />
          <button className="profile" onClick={() => navigate("settings")} aria-label="Zakk’s settings"><span>Z</span><strong>Zakk</strong><ChevronDown size={13} /></button>
        </div>
      </header>

      {storageNotice && <p className="storage-notice" role="status">{storageNotice}</p>}
      {access.problem && !access.live && <p className="storage-notice" role="status">{access.problem}</p>}

      {page === "dashboard" && <div className="workspace">
        <section className="welcome-row">
          <div><h1>{greeting}, Zakk<span>.</span></h1><p>Welcome to your personal command center.</p></div>
          <div className="date-card"><CalendarDays size={16} /><span>{date}</span></div>
        </section>

        <div className="dashboard-layout">
          {access.live ? <LiveWorkspace view="dashboard" {...liveProps} renderHeader={heroHeader} renderStage={orbStage} /> :
          <section className="hero panel" data-state={state} aria-label="JARVIS interaction">
            {heroHeader}
            {orbStage(state)}
            <div className="hero-body">
              <div className="state-label" role="status"><span />{stateLabels[state]}</div>
              <p className="hero-message">{firstResponse ? "How can I assist you, Zakk?" : latestAssistant.text}</p>
              {notice && <p className="voice-notice" role="status">{notice}</p>}
              {mode === "voice" ? <div className="voice-area">
                <div className="voice-controls">
                  <button className="round-control" aria-label="Switch to keyboard" title="Switch to keyboard" onClick={textMode}><Keyboard size={19} /></button>
                  <button className="mic-button" aria-label={state === "speaking" ? "Stop speech" : state === "listening" ? "Finish listening" : "Start voice input"} disabled={busy} onClick={toggleMic}>{state === "speaking" || state === "listening" ? <Square size={19} /> : <Mic size={23} />}</button>
                  <button className={`round-control ${muted ? "muted" : ""}`} aria-pressed={muted} aria-label={muted ? "Unmute microphone" : "Mute microphone"} title={muted ? "Unmute microphone" : "Mute microphone"} onClick={() => {
                    setMuted(!muted);
                    if (!muted && microphone.current) { stopAudio(); settle("standby"); }
                  }}><MicOff size={18} /></button>
                </div>
                <span className="voice-hint">{muted ? "Microphone muted" : state === "listening" ? "Tap to finish" : state === "speaking" ? "Tap to interrupt" : "Tap to speak"}</span>
              </div> : <div className="hero-composer">{commandForm}<button className="icon-button" aria-label="Switch to voice controls" onClick={() => setMode("voice")}><Mic size={18} /></button></div>}
            </div>
          </section>}

          <div className="right-rail">
            <section className="panel briefing-card">
              <div className="rail-header"><span className="gold-icon"><Sparkles size={19} /></span><button className="icon-button rail-arrow" onClick={() => setPanel("briefing")} aria-label="Open daily briefing"><ArrowUpRight size={19} /></button></div>
              <h2>Daily Briefing</h2><p>{"Live news, weather and connected calendar · remaining unconnected sections are samples"}</p>
              <div className="briefing-list">
                {data.settings.briefing.slice(0, 3).map((id) => {
                  const item = modules.find((module) => module.id === id);
                  if (!item) return null;
                  const Icon = moduleIcons[id];
                  const summary = id === "weather" ? weather.summary : id === "calendar" ? calendar.summary : id === "news" ? news.summary : id === "tasks" ? `${openTasks} open ${openTasks === 1 ? "task" : "tasks"}` : item.summary;
                  return <button key={id} onClick={() => id === "tasks" ? navigate("tasks") : setPanel(id)}><span className="brief-icon"><Icon size={16} /></span><span>{item.title}</span><strong>{summary}</strong></button>;
                })}
                {!brief.length && <p className="empty">Choose briefing sections in Settings.</p>}
              </div>
              <button className="briefing-link" onClick={() => setPanel("briefing")}>View full briefing <ArrowRight size={15} /></button>
            </section>

            <section className="panel quick-card">
              <h2><AudioLines size={17} /> Quick Commands</h2>
              <div className="quick-list">{access.live ? <button onClick={access.demo}>Switch to demo for quick commands</button> : quickCommands.map(({ label, command, icon: Icon }) => <button key={label} disabled={busy} onClick={() => send(command)}><Icon size={15} /><span>{label}</span><ArrowDownRight size={14} /></button>)}</div>
            </section>
          </div>
        </div>

        <section className="modules-section">
          <div className="section-heading"><h2>Dashboard Modules{access.live && <small className="sample-label">News, weather and connected calendars live</small>}</h2><button className="customize" onClick={() => navigate("settings")}><Settings2 size={15} /> Customize</button></div>
          <div className="module-grid">
            {data.settings.modules.map((id) => {
              const item = modules.find((entry) => entry.id === id);
              if (!item) return null;
              const Icon = moduleIcons[id];
              return <button className="panel module-card" key={item.id} onClick={() => id === "tasks" ? navigate("tasks") : setPanel(id)}>
                <span className="module-top"><span className="gold-icon"><Icon size={18} /></span><ArrowUpRight size={16} /></span>
                <span className="module-title">{item.title}</span><strong>{id === "weather" ? weather.summary : id === "calendar" ? calendar.summary : id === "news" ? news.summary : id === "tasks" ? `${openTasks} open ${openTasks === 1 ? "task" : "tasks"}` : item.summary}</strong><small>{id === "weather" ? weather.detail : id === "calendar" ? calendar.detail : id === "news" ? news.detail : item.detail}</small>
              </button>;
            })}
          </div>
          {!data.settings.modules.length && <p className="empty">Choose the modules you want to see in Settings.</p>}
        </section>

      </div>}

      {page !== "dashboard" && <div className="workspace interior">
        <section className="welcome-row"><div><h1>{pageTitle}<span>.</span></h1><p>{page === "conversation" ? access.live ? "Search and revisit your synchronized conversations." : "Talk with JARVIS and revisit your local chat history." : page === "tasks" ? "Manage the tasks you’ve saved on this device." : page === "memory" ? access.live ? "Manage the details JARVIS can remember across your devices." : "Review and manage the details you’ve chosen to save on this device." : "Make JARVIS yours."}</p></div></section>
        <section className="panel interior-panel">
          {page === "conversation" && (access.live ? <LiveWorkspace view="conversation" {...liveProps} /> : <div className="panel-body conversation-body">
            <div className="transcript" ref={transcript} role="log" aria-label="Conversation history">
              {data.messages.map((message) => <article key={message.id} className={`message ${message.role}`}><span>{message.role === "assistant" ? "JARVIS · DEMO" : "ZAKK"}</span><p>{message.text}</p></article>)}
              {busy && lastMessage.role === "user" && <p className="empty">JARVIS is thinking…</p>}
            </div>
            <p className="conversation-note">This local demo uses scripted replies. File selection previews the file name.</p>
            {commandForm}
          </div>)}
          {page === "tasks" && <TasksPanel tasks={data.tasks} onChange={(tasks) => setData((current) => ({ ...current, tasks }))} />}
          {page === "memory" && (access.live ? <LiveWorkspace view="memory" {...liveProps} /> : <MemoryPanel memories={data.memories} onChange={(memories) => setData((current) => ({ ...current, memories }))} />)}
          {page === "settings" && <><section className="panel-body connection-settings"><h3>Connection status</h3><LiveAccessPanel access={access} /></section>
          <section className="panel-body connection-settings"><h3>Weather location</h3>
            <p>Choose Kent or use your device location while Personal Mode is open. Location permission is required; only approximate coordinates are sent to the weather service.</p>
            {weatherLocationControls}
            {weather.locationNotice && <p role="status">{weather.locationNotice}</p>}
          </section>
          <section className="panel-body connection-settings"><h3>Calendar connections</h3>
            <p role="status">{calendar.summary}</p>
            <p>Private, read-only iCloud and Google synchronization. JARVIS never makes your calendars public or writes changes to them.</p>
            <p>Configure selected calendars using the private connection guide. Only authorize personal data you are permitted to use.</p>
            <button className="secondary-button" onClick={calendar.retry}>Refresh calendar</button>
          </section>
          <AppearanceSettings reduced={data.settings.performance} />
          {access.live && <><LiveWorkspace view="settings" {...liveProps} /><h3 className="panel-body local-settings-heading">Local demo and dashboard settings</h3></>}
          <SettingsPanel settings={data.settings} onChange={(settings) => setData((current) => ({ ...current, settings }))} voices={voices} onExport={() => downloadJson("jarvis-local-data.json", data)} onReset={resetData} /></>}
        </section>
      </div>}
    </main>

    <dialog ref={dialog} className="detail-dialog" aria-labelledby="detail-title" onClose={() => setPanel(null)} onClick={(event) => { if (event.target === event.currentTarget) setPanel(null); }}>
      {panel && <div className="dialog-inner">
        <div className="dialog-top"><span className="gold-icon">{(panel === "about" || panel === "live") ? <Shield size={19} /> : <Sparkles size={19} />}</span><button className="icon-button" onClick={() => setPanel(null)} aria-label="Close dialog"><X size={20} /></button></div>
        <h2 id="detail-title">{panel === "about" ? "Demo mode" : panel === "live" ? "Live connection" : panel === "briefing" ? "Daily Briefing" : currentModule?.title}</h2>
        {panel === "live" ? <LiveAccessPanel access={access} signinComplete={() => setPanel(null)} /> : panel === "about" ? <>
          <p>Explore sample dashboard data, scripted replies, and device speech where supported. Your conversations, tasks and saved memories stay in this browser.</p>
          <p>To install on iPhone or iPad, open the app in Safari and choose Share, then Add to Home Screen.</p>
        </> : <>
          {panel === "news" ? <>
            <div className="calendar-day-heading"><div><p>Latest published headlines</p><strong>{news.summary}</strong></div><button className="secondary-button" onClick={news.retry}>Refresh news</button></div>
            <p>Choose your topics</p>{newsCategoryControls}
            {news.status === "unavailable" && <p role="status">Refresh failed. Any visible headlines are from the last successful check.</p>}
            {news.articles.length ? <ul className="calendar-day-list" aria-label="Recent news headlines">{news.articles.map(article=><li key={article.category+article.url} className="calendar-event"><span className="calendar-event-time">{new Date(article.publishedAt).toLocaleString(undefined,{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})}</span><div className="calendar-event-body"><a href={article.url} target="_blank" rel="noopener noreferrer"><strong>{article.title}</strong></a><small>{article.source} · {article.category}</small></div></li>)}</ul> : <p role="status">{news.summary}</p>}
            <details className="calendar-source-details"><summary>{news.partial ? "Some feeds unavailable" : "Publisher feeds and refresh status"}</summary>{news.sources.map(source=><p key={source.source+source.category}>{source.source} · {source.category} · {source.status}</p>)}{news.checkedAt && <p>Last checked · {new Date(news.checkedAt).toLocaleString()}</p>}<p><a href="https://www.bbc.com/news" target="_blank" rel="noopener noreferrer">BBC News</a> · <a href="https://www.npr.org/" target="_blank" rel="noopener noreferrer">NPR</a> · <a href="https://www.railwayage.com/" target="_blank" rel="noopener noreferrer">Railway Age</a> · <a href="https://www.seattletimes.com/" target="_blank" rel="noopener noreferrer">Seattle Times</a> · <a href="https://www.espn.com/" target="_blank" rel="noopener noreferrer">ESPN</a></p><p>Headlines link to the original publishers. No AI-generated stories. General headlines are limited to the last 72 hours; railroad trade news to the last 7 days.</p></details>
          </> : panel === "calendar" ? <>
            <div className="calendar-day-heading"><div><p>{calendar.dateLabel}</p><strong>{calendar.summary}</strong></div><button className="secondary-button" onClick={calendar.retry}>Refresh calendar</button></div>
            {calendar.status === "ready" ? <>
              {calendar.rows.length ? <ul className="calendar-day-list" aria-label="Today's events">{calendar.rows.map((event, index) => <li key={event.calendar + event.start + index} className={event.finished ? "calendar-event finished" : "calendar-event"}>
                <span className="calendar-event-time">{event.time}</span><div className="calendar-event-body"><strong>{event.title}</strong><small>{event.calendar}</small></div>
              </li>)}</ul> : <p>No events today in connected calendars.</p>}
              <details className="calendar-source-details"><summary>{calendar.incomplete ? "Some calendars not connected" : "Calendar connections"}</summary>{calendar.sources.map(source => <p key={source.label}>{source.label} · {source.status}</p>)}{calendar.updatedAt && <p>Last synced · {new Date(calendar.updatedAt).toLocaleString()}</p>}</details>
            </> : <p role="status">{calendar.lines[1]}</p>}
          </> : <>
            <p>{panel === "weather" ? "Live forecast · Open-Meteo · " + weather.location : panel === "briefing" ? "Live news, weather and connected calendar; remaining unconnected sections are samples." : "Sample data · no provider connected"}</p>
            <ul className="detail-list">{(panel === "weather" ? weather.lines : panel === "briefing" ? brief : currentModule?.lines ?? []).map((line) => <li key={line}>{line}</li>)}</ul>
          </>}
          {panel === "weather" && <>{weatherLocationControls}<button className="secondary-button" onClick={weather.retry}>Refresh weather</button></>}
          {panel === "briefing" && !brief.length && <p>Choose briefing sections in Settings.</p>}
          {panel === "briefing" && !access.live && <button className="secondary-button" onClick={() => { setPanel(null); send("Give me a briefing"); }}><Check size={15} /> Send to conversation</button>}
        </>}
      </div>}
    </dialog>
  </div>;
}
