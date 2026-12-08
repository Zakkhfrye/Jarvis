import type { OrbState } from "./demo.ts";
import { record } from "./live.ts";

export function realtimeState(event: unknown): OrbState | null {
  switch (record(event).type) {
    case "input_audio_buffer.speech_started": return "listening";
    case "input_audio_buffer.speech_stopped":
    case "response.created": return "processing";
    case "output_audio_buffer.started": return "speaking";
    case "output_audio_buffer.stopped":
    case "output_audio_buffer.cleared": return "standby";
    case "response.done": {
      const status = record(record(event).response).status;
      return status === "failed" ? "error" : status === "cancelled" || status === "incomplete" ? "standby" : null;
    }
    default: return null;
  }
}

export function realtimeTranscript(event: unknown): { role: "user" | "assistant"; text: string }[] {
  const item = record(event);
  if (item.type === "conversation.item.input_audio_transcription.completed" && typeof item.transcript === "string" && item.transcript.trim()) {
    return [{ role: "user", text: item.transcript.trim() }];
  }
  const response = record(item.response);
  if (item.type !== "response.done" || response.status !== "completed" || !Array.isArray(response.output)) return [];
  return response.output.map(record).filter((output) => output.role === "assistant").flatMap((output) =>
    Array.isArray(output.content) ? output.content.map(record) : [],
  ).filter((part) => (part.type === "output_audio" || part.type === "audio") && typeof part.transcript === "string" && part.transcript.trim())
    .map((part) => ({ role: "assistant", text: (part.transcript as string).trim() }));
}
