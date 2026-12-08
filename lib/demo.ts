export type OrbState = "standby" | "listening" | "processing" | "speaking" | "executing" | "error" | "completed";

export const stateLabels: Record<OrbState, string> = {
  standby: "Standing by",
  listening: "Listening",
  processing: "Thinking",
  speaking: "Speaking",
  executing: "Executing task",
  error: "Attention needed",
  completed: "Task completed",
};

export const modules = [
  { id: "weather", title: "Weather", summary: "Live weather", detail: "Current conditions and forecast", lines: ["Open the weather dashboard for current conditions."] },
  { id: "calendar", title: "Calendar", summary: "Connect Apple Calendar", detail: "Private calendar integration", lines: ["Connect your private calendar to view your schedule."] },
  { id: "tasks", title: "Tasks", summary: "2 open tasks", detail: "View your priorities", lines: [] },
  { id: "news", title: "News", summary: "Morning headlines", detail: "Technology · World", lines: ["Technology · Battery makers explore new recycling methods", "World · Cities expand protected bike networks"] },
  { id: "email", title: "Email", summary: "2 priority emails", detail: "Personal inbox", lines: ["Alex · Updated agenda for the design review", "Sam · Availability for the weekend"] },
  { id: "reminders", title: "Reminders", summary: "Connect Apple Reminders", detail: "Your Apple to-do list", lines: ["Connect your selected Apple Reminders list."] },
  { id: "finances", title: "Finances", summary: "Monthly snapshot", detail: "Balances, budgets and goals", lines: ["Account balances · $4,250 checking, $8,500 savings", "Spending · $380 groceries, $125 transport", "Monthly budget · $1,980 of $2,500 used", "Upcoming bill · Internet, $65 on the 15th", "Net worth · $11,550", "Debt · $1,200 remaining", "Savings goal · Emergency fund, $8,500 of $10,000", "Subscriptions · $27 per month"] },
  { id: "home", title: "Smart home", summary: "Home overview", detail: "Devices and integrations", lines: ["Living room lights · Off", "Front door lock · Locked", "Security camera · Online"] },
  { id: "projects", title: "Projects", summary: "1 active project", detail: "Personal command center", lines: ["JARVIS · Phase 1 command center", "Next milestone · Verify the mobile layout"] },
  { id: "notifications", title: "Notifications", summary: "All caught up", detail: "Your activity feed", lines: ["There are no new notifications."] },
] as const;

export type ModuleId = typeof modules[number]["id"];
export type Task = { id: string; title: string; done: boolean };
export type Memory = { id: string; title: string; detail: string; category: string };
export type Message = { id: string; role: "user" | "assistant"; text: string };
export type Settings = {
  personality: string;
  humor: string;
  flirtation: string;
  formality: string;
  voice: string;
  length: string;
  speed: string;
  performance: boolean;
  modules: ModuleId[];
  briefing: ModuleId[];
};

export const memoryCategories = ["Preferences", "Family", "Important dates", "Projects", "Goals", "Reminders", "Conversations", "Routines", "Shopping", "Household", "Instructions"];
export const briefingModules: ModuleId[] = ["calendar", "weather", "reminders", "email", "finances", "news", "tasks"];
export const defaults: Settings = {
  personality: "Confident", humor: "Witty", flirtation: "Subtle", formality: "Adaptive", voice: "Automatic", length: "Standard",
  speed: "1", performance: false, modules: ["weather", "calendar", "tasks", "news"], briefing: ["calendar", "weather", "tasks"],
};

export const initialTasks: Task[] = [
  { id: "sample-review", title: "Review project notes", done: false },
  { id: "sample-plan", title: "Plan the week ahead", done: false },
];

export const welcome: Message = { id: "welcome", role: "assistant", text: "I’m here, Zakk. What can I help you with today?" };

export function parseCommand(input: string): { type: "task" | "briefing" | "overview" | "plan" | "unavailable" | "greeting" | "help"; title?: string } {
  const text = input.trim();
  const task = /^(?:add (?:a )?task|create (?:a )?task|remind me to)(?:\s*:\s*|\s+)(.+)$/i.exec(text);
  if (task) return { type: "task", title: task[1].trim().slice(0, 160) };
  if (/^(hi|hello|hey)(?:[,! .]*(?:jarvis)?[!. ]*)$/i.test(text)) return { type: "greeting" };
  if (/brief(?:ing)?|schedule|weather|news/i.test(text)) return { type: "briefing" };
  if (/show (my )?tasks|task list|priorities/i.test(text)) return { type: "overview" };
  if (/plan (my|the) day/i.test(text)) return { type: "plan" };
  if (/^(?:search|research|look up|unlock|lock|disable|transfer|pay|send an? email)\b/i.test(text)) return { type: "unavailable" };
  return { type: "help" };
}

export function taskSummary(tasks: Task[]) {
  const open = tasks.filter((task) => !task.done);
  return open.length ? `Open tasks: ${open.map((task) => task.title).join("; ")}.` : "Your task list is clear.";
}

export function briefing(selected: ModuleId[], tasks: Task[], weatherLines?: string[], calendarLines?: string[], reminderLines?: string[]) {
  return selected.map((id) => {
    if ((id === "tasks" || id === "reminders") && reminderLines) return "Apple Reminders: " + reminderLines.join("; ") + ".";
    if (id === "tasks") return taskSummary(tasks);
    if (id === "calendar" && calendarLines) return "Calendar: " + calendarLines.join("; ") + ".";
    if (id === "weather" && weatherLines) return "Weather: " + weatherLines.join("; ") + ".";
    const module = modules.find((item) => item.id === id);
    return module ? `${module.title}: ${module.lines.join("; ")}.` : "";
  }).filter(Boolean);
}

export function demoAnswer(input: string, settings: Settings, tasks: Task[], attachment = "", weatherLines?: string[]) {
  const command = parseCommand(input);
  const wrap = (answer: string) => attachment ? `I can show the attachment name “${attachment}” in this demo. File analysis needs a live connection. ${answer}` : answer;
  if (command.type === "task") return wrap(`I added “${command.title}” to your local task list.`);
  if (command.type === "briefing") {
    const sections = briefing(settings.briefing, tasks, weatherLines);
    if (!sections.length) return wrap("Select the sections you’d like included in Settings.");
    return wrap(`Here’s your demo briefing, Zakk. ${(settings.length === "Concise" ? sections.slice(0, 2) : sections).join(" ")}`);
  }
  if (command.type === "overview") return wrap(taskSummary(tasks));
  if (command.type === "plan") {
    const summary = taskSummary(tasks);
    if (settings.length === "Concise") return wrap(summary);
    const plan = "Start by clearing one priority, then keep a block free for focused work. " + summary;
    return wrap(settings.length === "Detailed" ? plan + " Review what’s left at the end of the day and pick tomorrow’s first task." : plan);
  }
  if (command.type === "unavailable") return wrap("That action needs a live, authorized integration. This demo can show sample information and manage local tasks.");
  if (!input) return wrap("");
  if (command.type === "greeting") {
    if (settings.formality === "Formal") return wrap("Good to hear from you, Zakk. How may I assist?");
    if (settings.personality === "Warm") return wrap("Hello, Zakk. Good to have you here. What’s on your mind?");
    if (settings.personality === "Direct") return wrap("Hello, Zakk. Ready for your next command.");
    if (settings.flirtation === "Playful") return wrap("Hello, Zakk. I was hoping you’d drop in. What are we getting done today?");
    if (settings.humor === "Dry") return wrap("Hello, Zakk. I’ve cleared my schedule. It was mostly waiting, anyway.");
    if (settings.formality === "Casual") return wrap("Hey, Zakk. What are we tackling?");
    if (settings.humor === "Witty") return wrap("Hello, Zakk. I’ve got the command center. You bring the commands.");
    return wrap("Hello, Zakk. I’m ready when you are.");
  }
  return wrap("Try “Give me a briefing,” “Show my tasks,” or “Add a task: review my goals.” Live conversation will be available once an AI service is connected.");
}
