import { test } from "node:test";
import assert from "node:assert/strict";
import { briefing, defaults, demoAnswer, initialTasks, parseCommand, taskSummary } from "../lib/demo.ts";

test("demo commands recognize tasks, briefings, priorities, and disconnected actions", () => {
  assert.deepEqual(parseCommand(" Add a task: Review the budget "), { type: "task", title: "Review the budget" });
  assert.deepEqual(parseCommand("remind me to take a break"), { type: "task", title: "take a break" });
  assert.equal(parseCommand("Give me a briefing").type, "briefing");
  assert.equal(parseCommand("Show my tasks").type, "overview");
  assert.equal(parseCommand("Unlock the front door").type, "unavailable");
  assert.match(demoAnswer("Transfer $50", defaults, []), /needs a live, authorized integration/);
});

test("briefing honors selected sections and actual local tasks", () => {
  assert.deepEqual(briefing([], initialTasks), []);
  const summary = briefing(["tasks", "weather"], initialTasks);
  assert.match(summary[0], /Review project notes/);
  assert.match(summary[1], /22°C/);
  assert.equal(taskSummary(initialTasks.map((task) => ({ ...task, done: true }))), "Your task list is clear.");
  const concise = demoAnswer("Give me a briefing", { ...defaults, length: "Concise" }, initialTasks);
  assert.doesNotMatch(concise, /Review project notes/);
});

test("demo replies apply personality preferences and disclose attachment limitations", () => {
  assert.match(demoAnswer("Hello JARVIS!", { ...defaults, formality: "Formal" }, []), /How may I assist/);
  assert.match(demoAnswer("Hello", { ...defaults, flirtation: "Playful" }, []), /hoping/);
  assert.match(demoAnswer("", defaults, [], "sample.pdf"), /sample\.pdf.*File analysis needs a live connection/);
});
