/**
 * Calls a model straight from the visitor's browser with their own key.
 * The key and the question never pass through this website's server.
 */
import type { ModelOption } from "@/content/medquery";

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
    return body?.error?.message ?? `${res.status} ${res.statusText}`;
  } catch {
    return `${res.status} ${res.statusText}`;
  }
}

async function openai(model: string, key: string, system: string, user: string) {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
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
  if (!res.ok) throw new ProviderError(await readError(res));
  const data = await res.json();
  const u = data.usage ?? {};
  return {
    text: data.choices?.[0]?.message?.content ?? "",
    input: u.prompt_tokens ?? 0,
    cached: u.prompt_tokens_details?.cached_tokens ?? 0,
    output: u.completion_tokens ?? 0,
  };
}

async function gemini(model: string, key: string, system: string, user: string) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
    }),
  });
  if (!res.ok) throw new ProviderError(await readError(res));
  const data = await res.json();
  const u = data.usageMetadata ?? {};
  const parts: { text?: string; thought?: boolean }[] = data.candidates?.[0]?.content?.parts ?? [];
  return {
    text: parts.filter((p) => !p.thought).map((p) => p.text ?? "").join(""),
    input: u.promptTokenCount ?? 0,
    cached: u.cachedContentTokenCount ?? 0,
    output: (u.candidatesTokenCount ?? 0) + (u.thoughtsTokenCount ?? 0),
  };
}

export async function runModel(m: ModelOption, key: string, system: string, user: string): Promise<RunResult> {
  const t0 = performance.now();
  const r = m.provider === "openai" ? await openai(m.model, key, system, user) : await gemini(m.model, key, system, user);
  return { ...r, ms: Math.round(performance.now() - t0) };
}

/** Input tokens actually charged at full price: processed minus cached. */
export const billed = (r: Pick<RunResult, "input" | "cached">) => Math.max(0, r.input - r.cached);
