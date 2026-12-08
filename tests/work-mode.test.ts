import assert from "node:assert/strict";
import { test } from "node:test";
import { calculate, isWorkspaceMode, workReply } from "../lib/work-mode.ts";

test("work calculator handles precedence, parentheses, and decimal signs", () => {
  assert.equal(calculate("2 + 3 × 4"), 14);
  assert.equal(calculate("(2 + 3) × -4"), -20);
  assert.equal(calculate(".1 + .2"), 0.3);
  assert.equal(calculate("12 ÷ (−2)"), -6);
  assert.throws(() => calculate("1 / (2 - 2)"), /Division by zero/);
  assert.throws(() => calculate("2 + alert(1)"), /Use numbers/);
  assert.throws(() => calculate("1 2"), /Use numbers/);
});

test("work commands give professional local templates and never imply live execution", () => {
  assert.equal(workReply("Calculate 18 × 7"), "Result: 126");
  assert.match(workReply("Draft an email"), /^Subject:/);
  assert.match(workReply("Meeting agenda"), /Confirm owners, deadlines, and follow-up/);
  assert.match(workReply("send a message to my employer"), /^This on-device workspace/);
  assert.ok(isWorkspaceMode("work"));
  assert.ok(!isWorkspaceMode("corporate"));
});
