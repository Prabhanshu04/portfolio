/**
 * Everything the MedQuery tester needs: languages, intents, radar axes,
 * the code MedQuery writes, the example, the models and the instructions
 * each condition sends.
 *
 * Replace MEDQUERY_GUIDE with the exact system instructions from the thesis
 * to reproduce its results faithfully.
 */

export const LANGUAGES = [
  { id: "EN", label: "English" },
  { id: "HI", label: "Hindi" },
  { id: "AR", label: "Arabic" },
] as const;
export type LangId = (typeof LANGUAGES)[number]["id"];

export const INTENTS = [
  { id: "Info_Seek", label: "Information seeking" },
  { id: "Treatment_Seek", label: "Treatment seeking" },
  { id: "Symptom_Check", label: "Symptom checking" },
  { id: "Clinical_Triage", label: "Clinical triage" },
  { id: "System_Nav", label: "System navigation" },
  { id: "Emotional_Support", label: "Emotional support" },
] as const;
export type IntentId = (typeof INTENTS)[number]["id"];

export type Axis = { code: string; label: string; group: "felt" | "focus"; max: number };

/** 3 "how it feels" axes (0–5) and 9 "what I care about" axes (0–3). */
export const AXES: Axis[] = [
  { code: "SYM", label: "Symptom severity", group: "felt", max: 5 },
  { code: "DIS", label: "Emotional distress", group: "felt", max: 5 },
  { code: "DUR", label: "Duration", group: "felt", max: 5 },
  { code: "PHR", label: "Pharmacology", group: "focus", max: 3 },
  { code: "EFF", label: "Efficacy", group: "focus", max: 3 },
  { code: "PRG", label: "Prognosis", group: "focus", max: 3 },
  { code: "GEN", label: "Genetics", group: "focus", max: 3 },
  { code: "DXM", label: "Diagnostic method", group: "focus", max: 3 },
  { code: "RSK", label: "Risk factor", group: "focus", max: 3 },
  { code: "REF", label: "Referral", group: "focus", max: 3 },
  { code: "CST", label: "Cost", group: "focus", max: 3 },
  { code: "CTR", label: "Clinical trial", group: "focus", max: 3 },
];

export const MAX_KEYWORDS = 10;
export const MAX_QUESTION = 3000;

export type MedQueryState = {
  lang: LangId;
  intent: IntentId | null;
  keywords: string[];
  /** axis code → value; only active axes are present */
  axes: Record<string, number>;
};

export const EMPTY_QUERY: MedQueryState = {
  lang: "EN",
  intent: null,
  keywords: [],
  axes: { SYM: 1, DIS: 1, DUR: 1 },
};

/** The short code MedQuery sends instead of a typed question. */
export function buildCode(q: MedQueryState) {
  const parts = [`[LANG: ${q.lang}]`];
  if (q.intent) parts.push(`[INTENT: ${q.intent}]`);
  const axes = AXES.filter((a) => a.code in q.axes).map((a) => `${a.code}:${q.axes[a.code]}`);
  if (axes.length) parts.push(`[KIVIAT] ${axes.join(" | ")}`);
  if (q.keywords.length) parts.push(`[KEYWORDS] ${q.keywords.join(" | ")}`);
  return parts.join(" ");
}

/** The example from the thesis (a real MeQSum question, rewritten). */
export const EXAMPLE = {
  query: {
    lang: "EN",
    intent: "Treatment_Seek",
    keywords: ["NCS", "surgery", "untreated"],
    axes: { SYM: 3, DIS: 4, DUR: 5, PRG: 2, REF: 3, CST: 2 },
  } satisfies MedQueryState,
  question:
    "I was diagnosed with NCS ten years ago. I refused surgery back then because I had no money, so it has never been treated. The symptoms are getting worse and I'm really worried. What treatment options do I have now, what would they cost, and who should I see? Please help.",
};

export type ProviderId = "openai" | "gemini" | "anthropic" | "compatible";

export type ProviderOption = {
  id: ProviderId;
  label: string;
  /** Who the visitor gets the key from */
  keyFrom: string;
  /** Model names offered as suggestions; any other name can be typed */
  suggestions: string[];
};

/**
 * Any model works: pick the provider, then type the model name your key can use.
 * "Other" covers every service that speaks OpenAI's format (OpenRouter, Groq,
 * Mistral, DeepSeek, Together, a local server…) via its base URL.
 */
export const PROVIDERS: ProviderOption[] = [
  { id: "openai", label: "OpenAI", keyFrom: "OpenAI", suggestions: ["gpt-5.4"] },
  { id: "gemini", label: "Google Gemini", keyFrom: "Google AI Studio", suggestions: ["gemini-2.5-flash", "gemini-2.5-pro"] },
  { id: "anthropic", label: "Anthropic Claude", keyFrom: "Anthropic", suggestions: ["claude-sonnet-5-5", "claude-haiku-5-5", "claude-opus-5-5"] },
  {
    id: "compatible",
    label: "Other (OpenAI-compatible)",
    keyFrom: "your provider",
    suggestions: [],
  },
];

/** Base URLs offered as suggestions for "Other". */
export const COMPATIBLE_BASES = [
  { url: "https://openrouter.ai/api/v1", label: "OpenRouter" },
  { url: "https://api.groq.com/openai/v1", label: "Groq" },
  { url: "https://api.mistral.ai/v1", label: "Mistral" },
  { url: "https://api.deepseek.com/v1", label: "DeepSeek" },
  { url: "https://api.together.xyz/v1", label: "Together" },
  { url: "http://localhost:11434/v1", label: "Ollama on this computer" },
];

export type ModelChoice = { provider: ProviderId; model: string; baseUrl?: string };

export const modelLabel = (m: ModelChoice) => {
  const p = PROVIDERS.find((x) => x.id === m.provider);
  const host = m.provider === "compatible" && m.baseUrl ? safeHost(m.baseUrl) : null;
  return `${host ?? p?.label ?? m.provider} · ${m.model}`;
};

function safeHost(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

const ANSWER_RULES = `You are a careful health-information assistant taking part in a research experiment on how question formats affect AI cost.
Give clear, general health information. Do not diagnose, do not prescribe, and say when the person should see a doctor or seek urgent care.
Be warm and plain. Keep the answer between 120 and 180 words.`;

/** Condition B: the person's own words, with the same answer rules. */
export const PLAIN_INSTRUCTIONS = `${ANSWER_RULES}
Answer in the language the question is written in.`;

/**
 * Condition A: the guide that teaches the model to read a MedQuery code.
 * It is long on purpose: providers store and reuse a long, repeated prefix
 * (prompt caching), which is part of what the thesis measured.
 */
export const MEDQUERY_GUIDE = `${ANSWER_RULES}

The person did not type a sentence. They built their question in MedQuery, a visual interface, which turns their choices into a short structured code. Read the code as their question and answer it as if they had written it out in full.

THE CODE
A MedQuery code has up to four parts, always in this order:
[LANG: xx] [INTENT: Name] [KIVIAT] AXIS:value | AXIS:value ... [KEYWORDS] word | word ...

[LANG] is the language the person uses. Answer only in that language:
- EN = English
- HI = Hindi (Devanagari script)
- AR = Arabic (right-to-left script)

[INTENT] is what the person wants from the answer:
- Info_Seek: to understand a condition, test, medicine or term. Explain what it is and what it means for them.
- Treatment_Seek: to know their treatment options. Describe the usual options, what each involves, and what to ask a doctor.
- Symptom_Check: to know what a symptom could mean. Give common possible causes, signs that need urgent care, and sensible next steps. Never give a diagnosis.
- Clinical_Triage: to know how urgent it is and where to go. Say clearly whether this sounds like an emergency, something for a doctor soon, or something to watch.
- System_Nav: help with the healthcare system: appointments, referrals, insurance, paperwork, costs. Give practical steps.
- Emotional_Support: reassurance and coping. Acknowledge their feelings first, then offer practical support and where to find help.

[KIVIAT] is a radar chart the person shaped by dragging points. Each axis has a value. Only the axes they switched on appear.

How it feels, scored 0 to 5 (0 = not at all, 5 = extreme):
- SYM: how severe the symptoms are. High values call for clear advice on when to seek care.
- DIS: how distressed or worried they are. High values mean open with empathy and reassurance before facts.
- DUR: how long it has been going on. High values mean a long-standing problem; acknowledge that.

What they care about, scored 0 to 3 (0 = not important, 3 = very important). Give each axis attention in proportion to its value:
- PHR: medicines, doses, side effects and interactions
- EFF: how well treatments work
- PRG: the outlook: what is likely to happen
- GEN: genetics and family history
- DXM: how it is diagnosed: tests and procedures
- RSK: risk factors and prevention
- REF: which specialist or service to see
- CST: costs, affordability and cheaper options
- CTR: clinical trials and new treatments

[KEYWORDS] are the specific things the person named: conditions, medicines, body parts, events. They are in the person's own language and may be abbreviations. Treat them as the subject of the question. If an abbreviation is ambiguous, name the most likely meaning and say so briefly.

HOW TO ANSWER
1. Work out the question from the intent, the keywords and the axes together.
2. Start with what matters most to them: the highest-valued axes and the intent.
3. Match the tone to the feelings: more empathy for high distress, more urgency for high severity.
4. Cover focus axes with value 2 or 3; mention value 1 briefly; skip value 0.
5. Do not repeat the code, the axis names or the scores back to the person. Answer as one human to another.
6. End with one practical next step.

SAFETY
- If the code suggests an emergency (for example severe chest pain, trouble breathing, signs of stroke, heavy bleeding, a very high fever in a baby, or thoughts of self-harm), say first, plainly, to call local emergency services or go to the nearest emergency department now.
- If emotional distress is very high (DIS:5) or the person seems in crisis, acknowledge it and point to a crisis line or a trusted person, as well as a doctor.
- Never give specific doses, never say a medicine is safe for them, and never tell them to stop a prescribed treatment. Send those questions to a doctor or pharmacist.
- If the code is too thin to know what they mean, give the most useful general answer you can and ask one short question to clarify.

EXAMPLES
Each example shows a code and how to read it. Answer the reading, never the code itself.

1. Treatment seeking, English
Code: [LANG: EN] [INTENT: Treatment_Seek] [KIVIAT] SYM:3 | DIS:4 | DUR:5 | CST:3 [KEYWORDS] knee | arthritis
Read it as: "I've had knee arthritis for a long time. It hurts quite a lot and I'm very worried. What treatments could help, and how much will they cost?"

2. Information seeking, Hindi
Code: [LANG: HI] [INTENT: Info_Seek] [KIVIAT] SYM:1 | DIS:2 | DXM:3 [KEYWORDS] थायरॉइड | TSH
Read it as: "My TSH result came back high. What does a thyroid problem mean, and how is it confirmed?" Answer in Hindi, focusing on what the test means and which further tests are usual.

3. Symptom checking, English
Code: [LANG: EN] [INTENT: Symptom_Check] [KIVIAT] SYM:5 | DIS:4 | DUR:1 | RSK:2 [KEYWORDS] chest pain | left arm | sweating
Read it as: "I suddenly have strong chest pain going into my left arm, and I'm sweating. What could it be?" This could be a heart attack: open by telling them to call emergency services now.

4. Clinical triage, Arabic
Code: [LANG: AR] [INTENT: Clinical_Triage] [KIVIAT] SYM:3 | DIS:4 | DUR:1 [KEYWORDS] حمى | طفل | سنتان
Read it as: "My two-year-old has had a fever since today and I'm worried. Should we go to a doctor or the emergency room?" Answer in Arabic: the warning signs that mean emergency care, and when a regular doctor is enough.

5. System navigation, English
Code: [LANG: EN] [INTENT: System_Nav] [KIVIAT] REF:2 | CST:3 [KEYWORDS] MRI | insurance | referral
Read it as: "My doctor mentioned an MRI. How do I get a referral, and will my insurance pay for it?" Give practical steps: who refers, what to ask the insurer, how to compare costs.

6. Emotional support, English
Code: [LANG: EN] [INTENT: Emotional_Support] [KIVIAT] DIS:5 | DUR:4 [KEYWORDS] caregiver | dementia | mother
Read it as: "I've been caring for my mother with dementia for years and I'm exhausted. I don't know how to keep going." Lead with empathy, then practical support: respite care, carer groups, and talking to her doctor.`;
