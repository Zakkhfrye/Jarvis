"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, BriefcaseBusiness, Calculator, CheckSquare, ClipboardList, CornerDownLeft, FileText, ListChecks, LockKeyhole, Mic, MicOff, ShieldCheck, Trash2 } from "lucide-react";
import type { Task } from "../lib/demo";
import { calculate, workReply } from "../lib/work-mode";
import { TasksPanel } from "./panels";
import type { useWorkspaceMode } from "./use-workspace-mode";

type WorkTurn = { id: string; prompt: string; reply: string };
type WorkView = "tools" | "history" | "tasks";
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
  const [view, setView] = useState<WorkView>("tools");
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

  return <div className="work-shell">
    <header className="work-topbar">
      <span className="work-brand"><BriefcaseBusiness size={20} /> JARVIS</span>
      <button className="secondary-button" onClick={toPersonal}><ArrowLeftRight size={16} /> Switch to Personal Mode</button>
    </header>
    <main className="work-main">
      <section className="work-heading">
        <div><h1>Work Mode</h1><p>Plan, draft, and calculate with on-device tools.</p></div>
        <span className="work-privacy"><ShieldCheck size={16} /> On this device</span>
      </section>
      <section className="work-status panel" aria-label="Work privacy and security">
        <div><LockKeyhole size={15} /><span>Work history stays in this browser</span></div>
        <div>{dictation.listening ? <Mic size={15} /> : <MicOff size={15} />}<span>{dictation.listening ? "On-device dictation active" : "Microphone off"}</span></div>
        <div><ShieldCheck size={15} /><span>Corporate systems disconnected</span></div>
        <div className="work-sync" role="status">{syncLabels[syncStatus]}</div>
      </section>
      <nav className="work-nav" aria-label="Work workspace">
        <button className="secondary-button" aria-current={view === "tools" ? "page" : undefined} onClick={() => setView("tools")}>Work tools</button>
        <button className="secondary-button" aria-current={view === "history" ? "page" : undefined} onClick={() => setView("history")}>Work history</button>
        <button className="secondary-button" aria-current={view === "tasks" ? "page" : undefined} onClick={() => setView("tasks")}><CheckSquare size={15} /> Personal tasks</button>
      </nav>
      {historyNotice && <p className="work-notice" role="status">{historyNotice}</p>}

      {view === "tools" && <div className="work-grid">
        <section className="panel work-card" aria-labelledby="work-assistant">
          <h2 id="work-assistant">Work assistant</h2>
          <p>Local commands and templates. Your commands and replies are saved here on this device.</p>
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
    </main>
  </div>;
}
