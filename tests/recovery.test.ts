import assert from "node:assert/strict";
import { test } from "node:test";
import { isPkceCode, isRecoveryCode, passwordProblem, recoveryEmailValid, sameEmail } from "../lib/recovery.ts";

test("password recovery accepts only the configured email after case and whitespace normalization", () => {
  assert.equal(sameEmail(" Zakk@example.org ", "zakk@example.org"), true);
  assert.equal(sameEmail("someone@example.org", "zakk@example.org"), false);
  assert.equal(sameEmail(["zakk@example.org"], "zakk@example.org"), false);
  assert.ok(recoveryEmailValid("zakk@example.org"));
  assert.equal(recoveryEmailValid("zakk@example.org\nother@example.org"), false);
});

test("reset validation preserves exact password characters and checks confirmation and byte length", () => {
  assert.equal(passwordProblem(" revised-password ", " revised-password "), null);
  assert.match(passwordProblem(" revised-password ", "revised-password") ?? "", /don’t match/);
  assert.match(passwordProblem("short", "short") ?? "", /at least 12/);
  assert.match(passwordProblem("🛰️".repeat(25), "🛰️".repeat(25)) ?? "", /72 UTF-8 bytes/);
  assert.ok(isRecoveryCode("002343"));
  assert.ok(!isRecoveryCode("12a456"));
  assert.ok(isPkceCode("10000000-0000-4000-8000-000000000000"));
  assert.ok(!isPkceCode("https://untrusted.example"));
});
