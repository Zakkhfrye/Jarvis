import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeSettings, safeCitation } from "../lib/live.ts";
import { parseResponse } from "../lib/responses.ts";
import { realtimeState, realtimeTranscript } from "../lib/realtime.ts";

test("live preferences validate configurable limits and voice options", () => {
  const settings = normalizeSettings({
    preferences: { voice: "shimmer", speed: 4, formality: "Formal", instructions: "Check sources." },
    daily_text: 999, daily_voice: -1, daily_budget_micros: 32.5, voice_enabled: false,
  });
  assert.equal(settings.preferences.voice, "shimmer");
  assert.equal(settings.preferences.speed, 1.25);
  assert.equal(settings.preferences.formality, "Formal");
  assert.equal(settings.daily_text, 200);
  assert.equal(settings.daily_voice, 0);
  assert.equal(settings.daily_budget_micros, 500_000);
  assert.equal(settings.voice_enabled, false);
});

test("Responses output uses safe citations and estimates actual reported text usage", () => {
  const result = parseResponse({
    status: "completed",
    output: [
      { type: "web_search_call" },
      { type: "message", content: [{ type: "output_text", text: "Here is the source.", annotations: [
        { type: "url_citation", url: "https://example.org/", title: "Reference" },
        { type: "url_citation", url: "javascript:alert(1)" },
      ] }] },
    ],
    usage: { input_tokens: 1000, output_tokens: 300, input_tokens_details: { cached_tokens: 200 } },
  });
  assert.equal(result.answer, "Here is the source.");
  assert.deepEqual(result.citations, [{ url: "https://example.org/", title: "Reference" }]);
  assert.equal(result.usage.estimated_micros, 10805);
  assert.equal(result.usage.search_calls, 1);
  assert.equal(safeCitation({ url: "https://user:secret@example.org" }), null);
  assert.equal(parseResponse({ status: "incomplete" }).incomplete, true);
});

test("actual Realtime events drive orb states and preserve only completed voice transcripts", () => {
  assert.equal(realtimeState({ type: "input_audio_buffer.speech_started" }), "listening");
  assert.equal(realtimeState({ type: "input_audio_buffer.speech_stopped" }), "processing");
  assert.equal(realtimeState({ type: "output_audio_buffer.started" }), "speaking");
  assert.equal(realtimeState({ type: "output_audio_buffer.cleared" }), "standby");
  assert.deepEqual(realtimeTranscript({ type: "conversation.item.input_audio_transcription.completed", transcript: "Hello" }), [{ role: "user", text: "Hello" }]);
  const output = [{ role: "assistant", content: [{ type: "output_audio", transcript: "Hi there" }] }];
  assert.deepEqual(realtimeTranscript({ type: "response.done", response: { status: "completed", output } }), [{ role: "assistant", text: "Hi there" }]);
  assert.deepEqual(realtimeTranscript({ type: "response.done", response: { status: "cancelled", output } }), []);
});
