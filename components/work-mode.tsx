"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, BriefcaseBusiness, Calculator, CheckSquare, ClipboardList, CornerDownLeft, FileText, ListChecks, LockKeyhole, Mic, MicOff, ShieldCheck, Trash2 } from "lucide-react";
import type { Task } from "../lib/demo";
import { calculate, workReply } from "../lib/work-mode";
import { TasksPanel } from "./panels";
import { Orb } from "./orb";
import { useAppearance } from "./appearance-provider";
import { AppearanceSettings } from "./appearance-settings";
import { Activity, ArrowUpRight, AudioLines, CalendarDays, Database, LayoutDashboard, Mail, Maximize, Minimize, Settings2, Sparkles, MessageSquare } from "lucide-react";
import type { useWorkspaceMode } from "./use-workspace-mode";

type WorkTurn = { id: string; prompt: string; reply: string };
type WorkView = "dashboard" | "tools" | "history" | "tasks" | "settings";
type LocalRecognition = {
  processLocally: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type LocalRecognitionConstructor = {
  new(): LocalRecognition;
  available?: (options: { langs: string[]; processLocally: true }) => Promise<string>;
};
const historyKey = "jarvis.work-history.v1";
const workTools = [
  { label: "Plan my day", icon: ListChecks, description: "Set priorities and block focused time." },
  { label: "Meeting agenda", icon: ClipboardList, description: "Outline the objective, decisions, and next steps." },
  { label: "Draft an email", icon: FileText, description: "Start with a concise professional template." },
] as const;

const syncLabels: Record<ReturnType<typeof useWorkspaceMode>["status"], string> = {
  local: "Mode preference on this device",
  syncing: "Syncing mode preference",
  synced: "Mode preference synced",
  unavailable: "Mode sync unavailable",
};

function useLocalDictation(insert: (text: string) => void, enabled: boolean) {
  const [recognition, setRecognition] = useState<LocalRecognitionConstructor | null>(null);
  const [listening, setListening] = useState(false);
  const [notice, setNotice] = useState("");
  const active = useRef<LocalRecognition | null>(null);

  function stop() {
    const instance = active.current;
    active.current = null;
    instance?.abort();
    setListening(false);
  }

  useEffect(() => {
    const browser = window as Window & { SpeechRecognition?: LocalRecognitionConstructor; webkitSpeechRecognition?: LocalRecognitionConstructor };
    const candidate = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    let disposed = false;
    if (candidate?.available) {
      void candidate.available({ langs: ["en-US"], processLocally: true }).then((status) => {
        if (!disposed && status === "available") setRecognition(() => candidate);
      }).catch(() => {});
    }
    const onHidden = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onHidden);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onHidden);
      const instance = active.current;
      active.current = null;
      instance?.abort();
    };
  }, []);

  useEffect(() => { if (!enabled) stop(); }, [enabled]);

  function start() {
    if (active.current) { stop(); return; }
    if (!recognition || !enabled) return;
    const instance = new recognition();
    if (!("processLocally" in instance)) return;
    instance.processLocally = true;
    if (!instance.processLocally) return;
    instance.lang = "en-US";
    instance.onresult = (event) => {
      if (active.current === instance) {
        const text = event.results[0]?.[0]?.transcript;
        if (text) insert(text);
      }
    };
    instance.onerror = () => {
      if (active.current === instance) {
        setNotice("On-device dictation could not start. You can continue typing.");
        stop();
      }
    };
    instance.onend = () => { if (active.current === instance) { active.current = null; setListening(false); } };
    active.current = instance;
    setNotice("");
    try { instance.start(); setListening(true); }
    catch { instance.onerror(); }
  }

  return { available: Boolean(recognition), listening, notice, start };
}

export function WorkMode({ toPersonal, syncStatus, tasks, onTasks }: {
  toPersonal: () => void;
  syncStatus: ReturnType<typeof useWorkspaceMode>["status"];
  tasks: Task[];
  onTasks: (tasks: Task[]) => void;
}) {
  const [view, setView] = useState<WorkView>("dashboard");
  const { value: appearance } = useAppearance();
  const [focus, setFocus] = useState(false);
  const [turns, setTurns] = useState<WorkTurn[]>([]);
  const [ready, setReady] = useState(false);
  const [historyNotice, setHistoryNotice] = useState("");
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [clear, setClear] = useState(false);
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState("");
  const dictation = useLocalDictation((text) => setInput((current) => [current.trim(), text].filter(Boolean).join(" ").slice(0, 1200)), view === "tools");

  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(localStorage.getItem(historyKey) ?? "[]");
      if (Array.isArray(stored)) setTurns(stored.filter((item): item is WorkTurn =>
        typeof item?.id === "string" && typeof item?.prompt === "string" && typeof item?.reply === "string").slice(-100));
    } catch { setHistoryNotice("Work history could not be read on this device."); }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(historyKey, JSON.stringify(turns)); }
    catch { setHistoryNotice("This browser could not save work history on this device."); }
  }, [turns, ready]);

  function submit(text: string) {
    const prompt = text.trim().slice(0, 1200);
    if (!prompt) return;
    setTurns((current) => [...current, { id: crypto.randomUUID(), prompt, reply: workReply(prompt) }].slice(-100));
    setInput("");
  }

  const query = search.trim().toLowerCase();
  const matches = [...turns].reverse().filter(({ prompt, reply }) => !query || (prompt + "\n" + reply).toLowerCase().includes(query));
  const latest = turns.at(-1);

  const nav = [
    { id: "dashboard", label: "Command Center", icon: LayoutDashboard },
    { id: "tools", label: "Local tools", icon: Calculator },
    { id: "history", label: "Work history", icon: MessageSquare },
    { id: "settings", label: "Settings", icon: Settings2 },
  ] as const;
  const openCopilot = () => window.open("https://m365.cloud.microsoft/chat", "_blank", "noopener,noreferrer");
  const choose = (next: WorkView) => { setView(next); setFocus(false); };
  const connection = <section className="panel-body connection-settings">
    <h3>Microsoft Copilot connection</h3>
    <p>Not connected. Company approval and an authorized Microsoft Entra app registration are required before JARVIS can send or receive corporate information.</p>
    <p>Open Copilot directly in Microsoft's own site and use your approved work account. This is a shortcut, not an integrated Copilot session.</p>
    <button className="primary-button" onClick={openCopilot}><ArrowUpRight size={16} /> Open Microsoft Copilot</button>
    <p className="conversation-note">Work AI is disabled until an approved connection is configured. No work prompts are sent to OpenAI or your personal database.</p>
  </section>;

  return <div className={`app-shell ${focus ? "focus-mode" : ""}`}>
    <aside className="sidebar">
      <button className="brand" onClick={() => choose("dashboard")} aria-label="JARVIS home"><span className="brand-mark"><BriefcaseBusiness size={25} /></span><span><strong>J.A.R.V.I.S.</strong><small>WORK AI ASSISTANT</small></span></button>
      <nav aria-label="Workspace" className="navigation"><span className="nav-caption">WORKSPACE</span>
        {nav.map(({id, label, icon: Icon}) => <button key={id} aria-label={label} onClick={() => choose(id)} className={view === id ? "nav-link active" : "nav-link"} aria-current={view === id ? "page" : undefined}><Icon size={18} /><span>{label}</span>{view === id && <i />}</button>)}
      </nav>
      <div className="sidebar-bottom"><div className="system-card"><div><span className="green-dot" /> Work interface online</div><span>COPILOT NOT CONNECTED</span><Activity className="system-icon" size={18} /></div></div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div className="breadcrumb"><span className="mobile-mark"><BriefcaseBusiness size={23} /></span><span className="workspace-crumb">Workspace</span><span className="slash">/</span><strong>{nav.find(item => item.id === view)?.label ?? "Command Center"}</strong></div>
        <div className="top-actions">
          <button className="secondary-button open-work" aria-label="Switch to Personal Mode" onClick={toPersonal}><ArrowLeftRight size={16} /><span>Personal Mode</span></button>
          <button className="demo-badge" onClick={() => choose("settings")}><span /> COPILOT OFFLINE</button>
          <button className="profile" onClick={() => choose("settings")} aria-label="Work settings"><span>Z</span><strong>Zakk</strong></button>
        </div>
      </header>
      <div className={`workspace ${view !== "dashboard" ? "interior" : ""}`}>
      <section className="welcome-row">
        <div><h1>Work Mode<span>.</span></h1><p>Your corporate command center. Microsoft Copilot only.</p></div>
        <div className="date-card"><CalendarDays size={16} /><span>Work workspace</span></div>
      </section>
      <section className="work-status panel" aria-label="Work privacy and security">
        <div><LockKeyhole size={15} /><span>Local tools history stays in this browser</span></div>
        <div>{dictation.listening ? <Mic size={15} /> : <MicOff size={15} />}<span>{dictation.listening ? "On-device dictation active" : "Microphone off"}</span></div>
        <div><ShieldCheck size={15} /><span>Corporate systems disconnected</span></div>
        <div className="work-sync" role="status">{syncLabels[syncStatus]}</div>
      </section>
      {view === "dashboard" && <>
        <div className="dashboard-layout">
          <section className="hero panel" data-state="standby" aria-label="JARVIS work interaction">
            <div className="hero-header"><span><span className="hero-dot" /> JARVIS WORK INTERFACE</span><button className="icon-button fullscreen" onClick={() => setFocus(!focus)} aria-label={focus ? "Exit command center mode" : "Enter full-screen command center mode"}>{focus ? <Minimize size={17} /> : <Maximize size={17} />}</button></div>
            <div className="orb-stage"><span className="corner corner-tl" /><span className="corner corner-tr" /><span className="corner corner-bl" /><span className="corner corner-br" /><Orb state="standby" reduced={false} appearance={appearance} /></div>
            <div className="hero-body"><div className="state-label" role="status"><span />Awaiting Copilot connection</div><p className="hero-message">Ready for work, Zakk. Connect an approved Copilot account to enable work AI.</p>
              <div className="hero-composer"><div className="composer"><input className="command-input" aria-label="Message work JARVIS" placeholder="Copilot connection required" disabled /><button className="send-button" aria-label="Send work message" disabled><CornerDownLeft size={16} /></button></div><button className="icon-button" disabled aria-label="Work voice unavailable"><Mic size={18} /></button></div>
              <button className="secondary-button" onClick={() => choose("settings")}>Copilot connection setup</button>
            </div>
          </section>
          <div className="right-rail">
            <section className="panel briefing-card"><div className="rail-header"><span className="gold-icon"><Sparkles size={19} /></span></div><h2>Daily Briefing</h2><p>Available after an approved Copilot connection. No corporate data is loaded.</p><button className="briefing-link" onClick={openCopilot}>Open Microsoft Copilot <ArrowUpRight size={15} /></button></section>
            <section className="panel quick-card"><h2><AudioLines size={17} /> Quick Commands</h2><div className="quick-list"><button onClick={() => choose("settings")}>Copilot connection setup</button><button onClick={() => choose("tools")}>Local calculator and templates</button></div></section>
          </div>
        </div>
        <section className="modules-section"><div className="section-heading"><h2>Dashboard Modules</h2></div><div className="module-grid">
          {[{title:"Outlook",icon:Mail},{title:"Calendar",icon:CalendarDays},{title:"Teams",icon:MessageSquare},{title:"SharePoint",icon:Database}].map(({title,icon:Icon}) => <button className="panel module-card" key={title} onClick={() => choose("settings")}><span className="module-top"><span className="gold-icon"><Icon size={18} /></span><ArrowUpRight size={16} /></span><span className="module-title">{title}</span><strong>Not connected</strong><small>Requires approved corporate access</small></button>)}
        </div></section>
      </>}
      {view === "settings" && <section className="panel interior-panel">{connection}<AppearanceSettings reduced={false} /></section>}
      {historyNotice && <p className="work-notice" role="status">{historyNotice}</p>}

      {view === "tools" && <div className="work-grid">
        <section className="panel work-card" aria-labelledby="work-assistant">
          <h2 id="work-assistant">Work assistant</h2>
          <p>Offline calculator and generic templates only — not Copilot. Do not enter confidential company information. Local commands and replies are saved in this browser.</p>
          <div className="work-tool-list">
            {workTools.map(({ label, icon: Icon, description }) => <button className="secondary-button" key={label} onClick={() => submit(label)}>
              <Icon size={17} /><span><strong>{label}</strong><small>{description}</small></span>
            </button>)}
          </div>
          <form className="work-input" onSubmit={(event) => { event.preventDefault(); submit(input); }}>
            <label>Work command<input aria-label="Work command" placeholder="Calculate 18 × 7" value={input} maxLength={1200} onChange={(event) => setInput(event.target.value)} /></label>
            <button className="primary-button" type="submit" disabled={!input.trim()}><CornerDownLeft size={15} /> Run</button>
          </form>
          {dictation.available && <button className="secondary-button work-dictation" onClick={dictation.start}>{dictation.listening ? <MicOff size={15} /> : <Mic size={15} />}{dictation.listening ? "Stop on-device dictation" : "Start on-device dictation"}</button>}
          {dictation.notice && <p className="work-notice" role="status">{dictation.notice}</p>}
          {latest && <div className="work-reply" role="status"><strong>{latest.prompt}</strong><p>{latest.reply}</p></div>}
        </section>
        <section className="panel work-card work-calculator" aria-labelledby="work-calculator">
          <h2 id="work-calculator"><Calculator size={18} /> Calculator</h2>
          <p>Numbers, parentheses, and basic arithmetic.</p>
          <form className="work-input" onSubmit={(event) => {
            event.preventDefault();
            try { setResult(String(calculate(expression))); }
            catch (error) { setResult(error instanceof Error ? error.message : "Calculation failed."); }
          }}>
            <label>Expression<input aria-label="Expression" placeholder="(125 × 4) ÷ 2" value={expression} maxLength={160} onChange={(event) => setExpression(event.target.value)} /></label>
            <button className="primary-button" type="submit" disabled={!expression.trim()}>Calculate</button>
          </form>
          {result && <output className="work-calculator-result" aria-label="Calculation result">{result}</output>}
        </section>
      </div>}

      {view === "history" && <section className="panel work-card" aria-labelledby="work-history">
        <h2 id="work-history">Work history</h2>
        <p>Review commands and replies saved in this browser.</p>
        <div className="field-row work-history-actions">
          <input aria-label="Search work history" placeholder="Search work history…" value={search} onChange={(event) => setSearch(event.target.value)} />
          {clear ? <><button className="secondary-button danger" onClick={() => { setTurns([]); setClear(false); }}>Confirm clear work history</button><button className="secondary-button" onClick={() => setClear(false)}>Cancel</button></> :
            <button className="secondary-button" disabled={!turns.length} onClick={() => setClear(true)}><Trash2 size={15} /> Clear work history</button>}
        </div>
        <ol className="work-history-list">
          {matches.map((turn) => <li key={turn.id}><strong>{turn.prompt}</strong><p>{turn.reply}</p></li>)}
        </ol>
        {!matches.length && <p className="empty">{query ? "No matching work commands." : "No work commands saved yet."}</p>}
      </section>}

      {view === "tasks" && <section className="panel work-card" aria-labelledby="work-tasks">
        <h2 id="work-tasks">Personal tasks</h2><p>This is the same local task list available in Personal Mode.</p>
        <TasksPanel tasks={tasks} onChange={onTasks} />
      </section>}
      </div>
    </main>
  </div>;
}
