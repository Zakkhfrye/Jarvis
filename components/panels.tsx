"use client";

import { useState } from "react";
import { Check, Download, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { briefingModules, memoryCategories, modules, type Memory, type Settings, type Task } from "../lib/demo";

export function downloadJson(filename: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function TasksPanel({ tasks, onChange }: { tasks: Task[]; onChange: (tasks: Task[]) => void }) {
  const [title, setTitle] = useState("");
  return <div className="panel-body">
    <form className="field-row" onSubmit={(event) => {
      event.preventDefault();
      if (!title.trim()) return;
      onChange([...tasks, { id: crypto.randomUUID(), title: title.trim(), done: false }]);
      setTitle("");
    }}>
      <input aria-label="New task" placeholder="Add a task…" maxLength={160} value={title} onChange={(event) => setTitle(event.target.value)} />
      <button className="primary-button" type="submit"><Plus size={16} /> Add task</button>
    </form>
    {tasks.length === 0 && <p className="empty">Your task list is clear.</p>}
    <ul className="item-list">
      {tasks.map((task) => <li key={task.id}>
        <label><input type="checkbox" checked={task.done} onChange={(event) => onChange(tasks.map((item) => item.id === task.id ? { ...item, done: event.target.checked } : item))} />
          <span className={task.done ? "done" : ""}>{task.title}</span>
        </label>
        <button className="icon-button" aria-label={`Delete ${task.title}`} onClick={() => onChange(tasks.filter((item) => item.id !== task.id))}><Trash2 size={16} /></button>
      </li>)}
    </ul>
  </div>;
}

const emptyMemory = { title: "", detail: "", category: memoryCategories[0] };

export function MemoryPanel({ memories, onChange }: { memories: Memory[]; onChange: (memories: Memory[]) => void }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState(emptyMemory);
  const [removeId, setRemoveId] = useState<string | null>(null);
  const results = memories.filter((item) => [item.title, item.detail, item.category].some((text) => text.toLowerCase().includes(query.trim().toLowerCase())));

  return <div className="panel-body">
    <div className="field-row">
      <label className="search-field"><Search size={16} /><input aria-label="Search memories" placeholder="Search memories…" value={query} onChange={(event) => setQuery(event.target.value)} /></label>
      <button className="secondary-button" onClick={() => downloadJson("jarvis-memories.json", memories)}><Download size={16} /> Export</button>
      <button className="primary-button" onClick={() => { setEditing(""); setDraft(emptyMemory); }}><Plus size={16} /> Add memory</button>
    </div>
    {editing !== null && <form className="memory-editor" onSubmit={(event) => {
      event.preventDefault();
      if (!draft.title.trim() || !draft.detail.trim()) return;
      const memory = { ...draft, id: editing || crypto.randomUUID(), title: draft.title.trim(), detail: draft.detail.trim() };
      onChange(editing ? memories.map((item) => item.id === editing ? memory : item) : [...memories, memory]);
      setEditing(null);
    }}>
      <label>Title<input required maxLength={100} value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
      <label>Category<select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>{memoryCategories.map((category) => <option key={category}>{category}</option>)}</select></label>
      <label className="memory-note">Details<textarea required maxLength={2000} rows={3} value={draft.detail} onChange={(event) => setDraft({ ...draft, detail: event.target.value })} /></label>
      <div className="button-row"><button type="submit" className="primary-button"><Check size={16} /> Save memory</button><button type="button" className="secondary-button" onClick={() => setEditing(null)}><X size={16} /> Cancel</button></div>
    </form>}
    {!results.length && <p className="empty">{memories.length ? "No matching memories." : "Add a preference, goal, or detail you’d like to keep here."}</p>}
    <ul className="item-list">
      {results.map((item) => <li key={item.id}>
        <div className="memory-copy"><small>{item.category}</small><strong>{item.title}</strong><p>{item.detail}</p></div>
        {removeId === item.id ? <div className="button-row"><button className="secondary-button" onClick={() => { onChange(memories.filter((entry) => entry.id !== item.id)); setRemoveId(null); if (editing === item.id) setEditing(null); }}>Confirm delete</button><button className="icon-button" aria-label="Cancel deletion" onClick={() => setRemoveId(null)}><X size={16} /></button></div>
          : <div className="button-row"><button className="icon-button" aria-label={`Edit ${item.title}`} onClick={() => { setEditing(item.id); setDraft(item); }}><Pencil size={16} /></button><button className="icon-button" aria-label={`Delete ${item.title}`} onClick={() => setRemoveId(item.id)}><Trash2 size={16} /></button></div>}
      </li>)}
    </ul>
  </div>;
}

const selects = [
  { id: "personality", label: "Personality", options: ["Confident", "Warm", "Direct"] },
  { id: "humor", label: "Humor", options: ["Witty", "Dry", "Off"] },
  { id: "flirtation", label: "Flirtation", options: ["Subtle", "Playful", "Off"] },
  { id: "formality", label: "Formality", options: ["Adaptive", "Casual", "Formal"] },
  { id: "length", label: "Response length", options: ["Concise", "Standard", "Detailed"] },
] as const;

export function SettingsPanel({ settings, onChange, voices, onExport, onReset }: {
  settings: Settings; onChange: (settings: Settings) => void; voices: SpeechSynthesisVoice[]; onExport: () => void; onReset: () => void;
}) {
  const [confirm, setConfirm] = useState(false);

  return <div className="panel-body settings-body">
    <section><h3>Personality & voice</h3><p>Customize demo responses and choose a voice available on this device.</p>
      <div className="settings-grid">
        {selects.map((field) => <label key={field.id}>{field.label}<select value={settings[field.id]} onChange={(event) => onChange({ ...settings, [field.id]: event.target.value })}>{field.options.map((option) => <option key={option}>{option}</option>)}</select></label>)}
        <label>Device voice<select value={voices.some((voice) => voice.voiceURI === settings.voice) ? settings.voice : "Automatic"} onChange={(event) => onChange({ ...settings, voice: event.target.value })}>
          <option>Automatic</option>{voices.map((voice) => <option value={voice.voiceURI} key={voice.voiceURI}>{voice.name} ({voice.lang})</option>)}
        </select></label>
        <label>Speech speed<select value={settings.speed} onChange={(event) => onChange({ ...settings, speed: event.target.value })}><option value="0.8">0.8×</option><option value="1">1×</option><option value="1.2">1.2×</option><option value="1.4">1.4×</option></select></label>
      </div>
    </section>
    <section><h3>Dashboard modules</h3><p>Choose what appears in your command center.</p><div className="check-grid">
      {modules.map((item) => <label key={item.id}><input type="checkbox" checked={settings.modules.includes(item.id)} onChange={(event) => onChange({ ...settings, modules: event.target.checked ? [...settings.modules, item.id] : settings.modules.filter((id) => id !== item.id) })} />{item.title}</label>)}
    </div></section>
    <section><h3>Daily briefing</h3><p>Choose the sections JARVIS includes when you request a briefing.</p><div className="check-grid">
      {briefingModules.map((id) => <label key={id}><input type="checkbox" checked={settings.briefing.includes(id)} onChange={(event) => onChange({ ...settings, briefing: event.target.checked ? [...settings.briefing, id] : settings.briefing.filter((item) => item !== id) })} />{modules.find((item) => item.id === id)?.title}</label>)}
    </div></section>
    <section><h3>Performance</h3><label className="setting-check"><input type="checkbox" checked={settings.performance} onChange={(event) => onChange({ ...settings, performance: event.target.checked })} /> Enable performance mode</label><p>Reduces particles and pauses orb and waveform animation.</p></section>
    <section><h3>Local data</h3><p>Demo tasks, conversations, memories and preferences are stored in this browser.</p>
      <div className="button-row"><button className="secondary-button" onClick={onExport}><Download size={16} /> Export local data</button>
        {confirm ? <><button className="secondary-button danger" onClick={() => { onReset(); setConfirm(false); }}>Confirm reset</button><button className="secondary-button" onClick={() => setConfirm(false)}>Cancel</button></> : <button className="secondary-button danger" onClick={() => setConfirm(true)}><Trash2 size={16} /> Reset local data</button>}
      </div>
    </section>
  </div>;
}
