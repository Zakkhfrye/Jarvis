import { estimatedTextMicros, record, safeCitation, type Citation } from "./live.ts";

export function parseResponse(value: unknown) {
  const response = record(value);
  const output = Array.isArray(response.output) ? response.output.map(record) : [];
  const parts = output.flatMap((item) => item.type === "message" && Array.isArray(item.content) ? item.content.map(record) : []);
  const answer = parts.map((part) =>
    part.type === "output_text" && typeof part.text === "string" ? part.text
      : part.type === "refusal" && typeof part.refusal === "string" ? part.refusal : "",
  ).filter(Boolean).join("\n\n").trim().slice(0, 24_000);
  const citations = new Map<string, Citation>();
  for (const part of parts) {
    for (const value of Array.isArray(part.annotations) ? part.annotations : []) {
      const annotation = record(value);
      if (annotation.type !== "url_citation") continue;
      const citation = safeCitation(annotation);
      if (citation) citations.set(citation.url, citation);
    }
  }
  const usage = record(response.usage);
  const positive = (value: unknown) => typeof value === "number" && Number.isInteger(value) && value >= 0 ? value : 0;
  const input = positive(usage.input_tokens);
  const outputTokens = positive(usage.output_tokens);
  const cached = positive(record(usage.input_tokens_details).cached_tokens);
  const searches = output.filter((item) => item.type === "web_search_call").length;
  return {
    answer,
    citations: [...citations.values()].slice(0, 20),
    usage: {
      input_tokens: input,
      output_tokens: outputTokens,
      search_calls: searches,
      estimated_micros: estimatedTextMicros(input, outputTokens, searches, cached),
      measured: Number.isInteger(usage.input_tokens) && Number.isInteger(usage.output_tokens),
    },
    incomplete: response.status === "incomplete",
  };
}
