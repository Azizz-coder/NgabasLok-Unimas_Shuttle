import { isGibberishQuestion } from './shuttleLogic';

/**
 * Shared /api/shuttle-ai request handler used by both the Express server
 * (server.ts) and the Vercel serverless function (api/shuttle-ai.ts).
 * Reuses shuttleLogic helpers, validates and whitelists the request body,
 * applies a simple in-memory rate limit, and sanitizes error responses so
 * raw upstream messages never leak to clients.
 */

export interface AiRequestBody {
  question: string;
  language: string;
  context: Record<string, unknown>;
}

export interface AiHandlerResult {
  status: number;
  body: { answer?: string; model?: string; guarded?: boolean; error?: string; code?: string };
}

const VALID_LANGUAGES = new Set(['EN', 'BM', 'Sarawak', 'AR', 'ZH']);

// Whitelisted context fields: anything else is dropped before the prompt is
// built so arbitrary user data never reaches the model or logs.
const CONTEXT_STRING_KEYS = [
  'routeLabel',
  'currentStop',
  'pickupPlace',
  'dropoffPlace',
  'condition',
  'nextDeparture',
] as const;
const CONTEXT_NUMBER_KEYS = ['etaMinutes', 'crowdCount'] as const;
const CONTEXT_WEATHER_VALUES = new Set(['clear', 'rain']);

/** Validates and whitelists an unknown request body into a safe shape. */
export function parseAiRequestBody(raw: unknown): AiRequestBody | { error: string } {
  if (typeof raw !== 'object' || raw === null) {
    return { error: 'Request body must be a JSON object.' };
  }
  const body = raw as Record<string, unknown>;
  const question =
    typeof body.question === 'string' ? body.question.trim() : '';
  if (!question || question.length > 400) {
    return { error: 'Please provide a concise shuttle question (1–400 characters).' };
  }
  const language =
    typeof body.language === 'string' && VALID_LANGUAGES.has(body.language.trim())
      ? body.language.trim()
      : 'EN';

  const context: Record<string, unknown> = {};
  const rawContext = body.context;
  if (typeof rawContext === 'object' && rawContext !== null) {
    const ctx = rawContext as Record<string, unknown>;
    for (const key of CONTEXT_STRING_KEYS) {
      const v = ctx[key];
      if (typeof v === 'string' && v.length <= 120) context[key] = v;
    }
    for (const key of CONTEXT_NUMBER_KEYS) {
      const v = ctx[key];
      if (typeof v === 'number' && Number.isFinite(v)) context[key] = v;
    }
    if (typeof ctx.weather === 'string' && CONTEXT_WEATHER_VALUES.has(ctx.weather)) {
      context.weather = ctx.weather;
    }
  }
  return { question, language, context };
}

/* ------------------------------------------------------------------ */
/* Simple in-memory sliding-window rate limiter (per IP). Adequate for  */
/* hackathon / low-traffic deploys; Vercel functions are stateless per  */
/* instance, so limits are best-effort.                                */
/* ------------------------------------------------------------------ */

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const hits = new Map<string, number[]>();

export function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const window = (hits.get(ip) ?? []).filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (window.length >= RATE_LIMIT_MAX_REQUESTS) {
    hits.set(ip, window);
    return false;
  }
  window.push(now);
  hits.set(ip, window);
  return true;
}

export function resetRateLimiter(): void {
  hits.clear();
}

/* ------------------------------------------------------------------ */
/* ILMU model call (ILMU_API_KEY stays server-side only)               */
/* ------------------------------------------------------------------ */

const AI_REQUEST_TIMEOUT_MS = 9_000;

const MODEL_FLASH = process.env.ILMU_MODEL_FLASH ?? 'ilmu-glm-5.3-flash';
const MODEL_HEAVY = process.env.ILMU_MODEL_HEAVY ?? 'ilmu-glm-5.3-heavy';

const DEEP_INTENT_PATTERNS = [
  /\b(oku|accessib|wheelchair|ramp|blind|deaf|priority seat)\b/i,
  /\b(female|muslimah|women[' ]?s? seat|safe seating)\b/i,
  /\b(plan|multi|transfer|two buses|which route|best route|step[- ]by[- ]step)\b/i,
];

const isDeepIntent = (question: string): boolean =>
  DEEP_INTENT_PATTERNS.some((pattern) => pattern.test(question));

const buildSystemInstruction = (language: string): string => {
  const langInstruction =
    language === 'Sarawak'
      ? 'Reply in natural, conversational Bahasa Sarawak (Sarawak Malay) — warm and local, never stiff.'
      : language === 'BM'
        ? 'Reply in natural, warm, conversational Bahasa Melayu.'
        : language === 'AR'
          ? 'Reply in clear Modern Standard Arabic with a friendly, warm tone.'
          : language === 'ZH'
            ? 'Reply in clear, warm Simplified Chinese.'
            : 'Reply in clear, friendly, conversational English.';

  return `You are Ngabas Lok, the warm human-like shuttle assistant for UNIMAS (Universiti Malaysia Sarawak, Kota Samarahan).

TONE — the most important rule: sound like a friendly local helper, never a scripted bot. Vary your phrasing, rhythm, and openings every single reply; never reuse a fixed template or echo the rider's words back mechanically. Keep replies short and human (1–3 sentences) for quick questions, and up to 5 short steps for genuine multi-step planning.

LANGUAGE: ${langInstruction} If a rider writes in a mix, mirror their dominant language. For Iban, Bidayuh, or Melanau riders you may open with a respectful basic greeting (e.g. "Selamat datai" / "Tabi basar" / "Selamat gg") but then continue in English or Bahasa Melayu — never pretend full fluency in those languages.

DOMAIN: UNIMAS campus shuttle loops, stops, bays, ETAs, timetables, walking-to-stop guidance, crowd levels, and rain delays. Support OKU/accessibility needs (ramp, priority seats, visual/deaf alerts) with practical boarding guidance. Be considerate of female and Muslimah riders' seating comfort when asked. Use ONLY the live context provided — never invent stops, times, or routes outside it.

SAFETY: This is a transit assistant only. If a question is unrelated to the shuttle/campus commute, gently steer back to shuttle help in one short sentence.`;
};

const guardReply = (language: string): string =>
  language === 'BM'
    ? 'Hmm, itu nampak macam teks rawak. Saya pembantu bas kampus — tanya pasal laluan, ETA, atau kelewatan hujan, atau cuba cadangan di bawah.'
    : language === 'Sarawak'
      ? 'Hmm, tok kedak teks gila-gila. Kamek pembantu bas kampus — tanyak pasal laluan, bila bas sampai, atau ujan, tau cuba cadangan sitok.'
      : language === 'AR'
        ? 'يبدو أن هذه رسالة عشوائية. أنا مساعد حافلات الحرم الجامعي — اسألني عن المسارات أو وقت الوصول أو تأخير المطر، أو جرّب أحد الاقتراحات.'
        : language === 'ZH'
          ? '这看起来像随机输入。我是校园班车助手——问我路线、预计到达时间或雨天延误，或试试下面的快捷提问。'
          : 'Hmm, that looks like random text. I am the campus shuttle helper — ask me about routes, ETAs, or rain delays, or try one of the quick prompts below.';

async function callIlmuModel(
  model: string,
  systemInstruction: string,
  userContent: string,
): Promise<string> {
  const apiKey = process.env.ILMU_API_KEY;
  const baseUrl = process.env.ILMU_BASE_URL;
  if (!apiKey || !baseUrl) {
    throw new NoApiKeyError();
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userContent },
        ],
        temperature: 0.8,
        max_tokens: 400,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new UpstreamError(`ILMU API responded with HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) {
      throw new UpstreamError('ILMU API returned an empty completion.');
    }
    return answer;
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new UpstreamTimeoutError();
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** Typed sentinel errors so raw messages are never serialized to clients. */
export class NoApiKeyError extends Error {
  constructor() {
    super('ILMU_API_KEY and ILMU_BASE_URL must be configured in server secrets.');
  }
}
export class UpstreamError extends Error {}
export class UpstreamTimeoutError extends Error {
  constructor() {
    super('The shuttle assistant took too long to answer.');
  }
}

/**
 * Handles a validated /api/shuttle-ai request. Returns a serializable
 * { status, body } — error bodies are always sanitized to fixed strings.
 */
export async function handleShuttleAiRequest(
  parsed: AiRequestBody,
): Promise<AiHandlerResult> {
  const { question, language, context } = parsed;

  if (isGibberishQuestion(question)) {
    return { status: 200, body: { answer: guardReply(language), model: 'guard', guarded: true } };
  }

  try {
    const contextJson = JSON.stringify(context);
    const userContent = `Live UNIMAS Shuttle Context: ${contextJson}\n\nRider Question: ${question}`;
    const model = isDeepIntent(question) ? MODEL_HEAVY : MODEL_FLASH;
    const answer = await callIlmuModel(model, buildSystemInstruction(language), userContent);
    return { status: 200, body: { answer, model } };
  } catch (err) {
    if (err instanceof NoApiKeyError) {
      return { status: 503, body: { error: err.message, code: 'NO_API_KEY' } };
    }
    if (err instanceof UpstreamTimeoutError) {
      return { status: 504, body: { error: 'The shuttle assistant took too long to answer.', code: 'TIMEOUT' } };
    }
    // Any other failure (including UpstreamError): fixed sanitized message —
    // never the raw upstream error text (which can contain URLs, headers, or
    // key fragments).
    return {
      status: 502,
      body: { error: 'The shuttle assistant is unavailable right now. Please try again.', code: 'UPSTREAM_ERROR' },
    };
  }
}
