/**
 * Calls a model straight from the visitor's browser with their own key.
 * The key and the question never pass through this website's server.
 */
import type { ModelChoice } from "@/content/medquery";

export type RunResult = {
  text: string;
  /** Input tokens the provider processed (instructions + question) */
  input: number;
  /** Of those, how many were read from the provider's cache */
  cached: number;
  output: number;
  ms: number;
};

export class ProviderError extends Error {}

async function readError(res: Response) {
  try {
    const body = await res.json();
    return body?.error?.message ?? body?.message ?? `${res.status} ${res.statusText}`;
  } catch {
    return `${res.status} ${res.statusText}`;
  }
}

/** A failed fetch (no response at all) almost always means the provider blocks browser requests. */
async function send(url: string, init: RequestInit) {
  let res: Response;
  try {
    res = await fetch(url, init);
  } catch {
    throw new ProviderError(
      "Couldn’t reach the provider from the browser. Check the base URL, or the provider may not allow requests from websites (CORS). OpenRouter works for most models.",
    );
  }
  if (!res.ok) throw new ProviderError(await readError(res));
  return res.json();
}

type Usage = { text: string; input: number; cached: number; output: number };

/** OpenAI, and every OpenAI-compatible service (OpenRouter, Groq, Mistral, DeepSeek…). */
async function chatCompletions(base: string, model: string, key: string, system: string, user: string): Promise<Usage> {
  const data = await send(`${base.replace(/\/+$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  const u = data.usage ?? {};
  return {
    text: data.choices?.[0]?.message?.content ?? "",
    input: u.prompt_tokens ?? 0,
    // OpenAI-style, or DeepSeek-style cache reporting
    cached: u.prompt_tokens_details?.cached_tokens ?? u.prompt_cache_hit_tokens ?? 0,
    output: u.completion_tokens ?? 0,
  };
}

async function gemini(model: string, key: string, system: string, user: string): Promise<Usage> {
  const id = model.replace(/^models\//, "");
  const data = await send(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(id)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
    }),
  });
  const u = data.usageMetadata ?? {};
  const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
  return {
    text: parts.filter((p) => !p.thought).map((p) => p.text ?? "").join(""),
    input: u.promptTokenCount ?? 0,
    cached: u.cachedContentTokenCount ?? 0,
    output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
  };
}

async function anthropic(model: string, key: string, system: string, user: string): Promise<Usage> {
  const data = await send("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1024,
      // Claude only caches when asked; the other providers cache long prefixes on their own
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: user }],
    }),
  });
  const u = data.usage ?? {};
  const read = u.cache_read_input_tokens ?? 0;
  const written = u.cache_creation_input_tokens ?? 0;
  const blocks: { type: string; text?: string }[] = data.content ?? [];
  return {
    text: blocks.filter((b) => b.type === "text").map((b) => b.text ?? "").join(""),
    // Claude reports uncached, cache-written and cache-read input separately
    input: (u.input_tokens ?? 0) + written + read,
    cached: read,
    output: u.output_tokens ?? 0,
  };
}

export async function runModel(m: ModelChoice, key: string, system: string, user: string): Promise<RunResult> {
  const t0 = performance.now();
  const r =
    m.provider === "openai"
      ? await chatCompletions("https://api.openai.com/v1", m.model, key, system, user)
      : m.provider === "gemini"
        ? await gemini(m.model, key, system, user)
        : m.provider === "anthropic"
          ? await anthropic(m.model, key, system, user)
          : await chatCompletions(m.baseUrl ?? "", m.model, key, system, user);
  return { ...r, ms: Math.round(performance.now() - t0) };
}

/** Input tokens actually charged at full price: processed minus cached. */
export const billed = (r: Pick<RunResult, "input" | "cached">) => Math.max(0, r.input - r.cached);
