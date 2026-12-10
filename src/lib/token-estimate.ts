import "server-only";
import { Tiktoken } from "js-tiktoken/lite";
import o200k from "js-tiktoken/ranks/o200k_base";
import { MEDQUERY_GUIDE, PLAIN_INSTRUCTIONS } from "@/content/medquery";

/**
 * Size of each condition's fixed instructions, counted with OpenAI's
 * tokenizer at build time. Exact for OpenAI models, close for the others.
 * Used to split each run's input into "instructions" and "question".
 */
export function instructionTokens() {
  const enc = new Tiktoken(o200k);
  return { a: enc.encode(MEDQUERY_GUIDE).length, b: enc.encode(PLAIN_INSTRUCTIONS).length };
}
