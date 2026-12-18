import type { BibleVersion } from '../../shared/types';
import { smartSearchBooks } from './bookSearch';
import type { BibleSearchResult } from './bibleFullSearch';

export const GEMINI_API_KEY_STORAGE = 'uecfi_gemini_api_key';
export const GROQ_API_KEY_STORAGE = 'uecfi_groq_api_key';
export const GEMINI_MODEL_STORAGE = 'uecfi_gemini_selected_model';
export const GROQ_MODEL_STORAGE = 'uecfi_groq_selected_model';
export const AI_PROVIDER_PREF_STORAGE = 'uecfi_ai_provider_pref';
const GEMINI_CACHED_MODEL_KEY = 'uecfi_gemini_working_model';

export type AiProviderPref = 'gemini' | 'groq';
export type AiProviderName = 'Gemini' | 'Groq';

/** Hard ceiling for a single provider attempt (including model fallback). */
export const AI_REQUEST_TIMEOUT_MS = 25_000;
/** How long the preferred provider gets before the fallback provider starts in parallel. */
const AI_HEDGE_DELAY_MS = 2_000;

export interface ProviderModelOption {
  id: string;
  label: string;
}

export const GROQ_MODEL_OPTIONS: ProviderModelOption[] = [
  { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B' },
  { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B' }
];

export const GEMINI_MODEL_OPTIONS: ProviderModelOption[] = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' }
];

export interface GeminiPassageSuggestion {
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number;
  reason: string;
}

export interface GeminiSearchOutcome {
  results: BibleSearchResult[];
  unmatchedSuggestions: GeminiPassageSuggestion[];
  provider?: AiProviderName;
}

const PREFERRED_GEMINI_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash'
];

const PREFERRED_GROQ_MODELS = [
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b'
];

function extractJsonPassages(rawText: string): GeminiPassageSuggestion[] {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  const jsonSlice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  const parsed = JSON.parse(jsonSlice) as { passages?: GeminiPassageSuggestion[] };
  return Array.isArray(parsed.passages) ? parsed.passages : [];
}

function buildBiblePrompt(query: string): string {
  return [
    'You are a Bible search assistant for a church presentation operator.',
    'A speaker described the gist or theme of a Bible passage they are looking for (in English, Tagalog, Kapampangan, or another language).',
    `Speaker's description: "${query}"`,
    'Return the top 6 most relevant Bible passages as JSON matching this schema:',
    '{"passages":[{"book":"English canonical book name e.g. John or 1 Corinthians or Psalms","chapter":3,"verseStart":16,"verseEnd":16,"reason":"1 short sentence explaining why this matches"}]}',
    'Rules: Use standard 66-book English Protestant canonical names (e.g. "Genesis", "Psalms", "Song of Solomon", "1 Corinthians", "Revelation"). Keep verseStart..verseEnd focused (1-4 verses).'
  ].join('\n');
}

function resolveSuggestionsToBibles(
  suggestions: GeminiPassageSuggestion[],
  bibles: BibleVersion[],
  bibleIdFilter?: string
): Omit<GeminiSearchOutcome, 'provider'> {
  const targetBibles = bibleIdFilter
    ? bibles.filter((b) => b.id === bibleIdFilter)
    : bibles;

  const results: BibleSearchResult[] = [];
  const unmatchedSuggestions: GeminiPassageSuggestion[] = [];
  const seenKeys = new Set<string>();

  suggestions.forEach((sugg, suggIdx) => {
    let matchedAnyBible = false;
    const vStart = Math.max(1, Number(sugg.verseStart) || 1);
    const vEnd = Math.max(vStart, Number(sugg.verseEnd) || vStart);
    const chapNum = Math.max(1, Number(sugg.chapter) || 1);

    for (const bible of targetBibles) {
      const rankedBooks = smartSearchBooks(bible.books, sugg.book, bibles);
      const topBook = rankedBooks[0];
      if (!topBook || topBook.score < 200) continue;

      const chap = topBook.book.chapters.find((c) => c.number === chapNum);
      if (!chap) continue;

      const matchedVerses = chap.verses.filter(
        (v) => v.number >= vStart && v.number <= vEnd
      );
      if (matchedVerses.length === 0) continue;

      matchedAnyBible = true;
      for (const v of matchedVerses) {
        const key = `${bible.id}:${topBook.idx}:${chap.number}:${v.number}`;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);

        results.push({
          id: `ai-${key}`,
          bible,
          bookIdx: topBook.idx,
          bookName: topBook.book.name,
          chapterNum: chap.number,
          verseNum: v.number,
          text: v.text,
          score: 3000 - suggIdx * 50,
          matchType: 'reference',
          highlightTerms: [],
          aiReason: sugg.reason
        });
      }
    }

    if (!matchedAnyBible) {
      unmatchedSuggestions.push(sugg);
    }
  });

  return { results, unmatchedSuggestions };
}

async function discoverAvailableGeminiModel(
  apiKey: string,
  signal?: AbortSignal
): Promise<string | null> {
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
    headers: { 'x-goog-api-key': apiKey },
    signal
  });
  if (!res.ok) return null;
  const data = (await res.json()) as {
    models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
  };
  const candidates = (data.models ?? []).filter((m) =>
    m.supportedGenerationMethods?.includes('generateContent')
  );
  const preferred =
    candidates.find((m) => /hydrogen|flash/i.test(m.name ?? '')) ?? candidates[0];
  return preferred?.name ? preferred.name.replace(/^models\//, '') : null;
}

interface CachedGeminiModel {
  model: string;
  preferred: string;
}

function readCachedGeminiModel(preferredModel?: string): string | null {
  try {
    const raw = localStorage.getItem(GEMINI_CACHED_MODEL_KEY);
    if (!raw) return null;
    // Legacy cache entries were stored as a bare model id string.
    if (!raw.startsWith('{')) return raw;
    const parsed = JSON.parse(raw) as Partial<CachedGeminiModel>;
    if (!parsed?.model) return null;
    // Ignore the cache when the user has selected a different preferred model.
    if ((parsed.preferred ?? '') !== (preferredModel ?? '')) return null;
    return parsed.model;
  } catch {
    return null;
  }
}

function writeCachedGeminiModel(model: string, preferredModel?: string): void {
  try {
    localStorage.setItem(
      GEMINI_CACHED_MODEL_KEY,
      JSON.stringify({ model, preferred: preferredModel ?? '' })
    );
  } catch {
    // Ignore storage errors (e.g. private mode / quota).
  }
}

function clearCachedGeminiModel(): void {
  try {
    localStorage.removeItem(GEMINI_CACHED_MODEL_KEY);
  } catch {
    // Ignore storage errors.
  }
}

/**
 * Gemini 3/4 models use thinkingLevel (thinkingBudget is deprecated for Gemini 4
 * and rejected with 0 on models like gemini-3.5-flash-lite), while Gemini 2.5
 * Flash accepts thinkingBudget: 0. Unknown/custom models get no thinking override.
 */
function buildGeminiGenerationConfig(model: string): Record<string, unknown> {
  const base = {
    responseMimeType: 'application/json',
    temperature: 0.2
  };
  if (/^gemini-[34]\b/i.test(model)) {
    return {
      ...base,
      maxOutputTokens: 4096,
      thinkingConfig: {
        thinkingLevel: /flash-lite/i.test(model) ? 'minimal' : 'low'
      }
    };
  }
  if (/^gemini-2\.5-flash/i.test(model)) {
    return {
      ...base,
      maxOutputTokens: 4096,
      thinkingConfig: { thinkingBudget: 0 }
    };
  }
  return base;
}

async function fetchPassagesFromGemini(
  apiKey: string,
  query: string,
  preferredModel?: string,
  signal?: AbortSignal
): Promise<GeminiPassageSuggestion[]> {
  const prompt = buildBiblePrompt(query);

  const callModel = (model: string) =>
    fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: buildGeminiGenerationConfig(model)
        }),
        signal
      }
    );

  const cachedModel = readCachedGeminiModel(preferredModel);
  const candidates = Array.from(
    new Set(
      [cachedModel, preferredModel, ...PREFERRED_GEMINI_MODELS].filter(
        (m): m is string => Boolean(m)
      )
    )
  );

  let response: Response | null = null;
  let usedModel = '';
  for (const model of candidates) {
    response = await callModel(model);
    usedModel = model;
    if (response.status !== 404) break;
  }

  if (response && response.status === 404) {
    const discovered = await discoverAvailableGeminiModel(apiKey, signal);
    if (discovered) {
      response = await callModel(discovered);
      usedModel = discovered;
    }
  }

  if (!response || !response.ok) {
    if (response?.status === 404 && cachedModel) {
      clearCachedGeminiModel();
    }
    const status = response?.status ?? 500;
    const errText = response ? await response.text().catch(() => '') : '';
    throw new Error(
      status === 400 || status === 403
        ? 'Invalid or unauthorized Gemini API key.'
        : `Gemini API error (${status}): ${errText.slice(0, 140)}`
    );
  }

  if (usedModel) {
    writeCachedGeminiModel(usedModel, preferredModel);
  }

  const data = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return extractJsonPassages(rawText);
}

function getGroqReasoningEffort(model: string): 'none' | 'low' | undefined {
  if (/qwen/i.test(model)) return 'none';
  if (/gpt-oss/i.test(model)) return 'low';
  return undefined;
}

async function fetchPassagesFromGroq(
  apiKey: string,
  query: string,
  preferredModel?: string,
  signal?: AbortSignal
): Promise<GeminiPassageSuggestion[]> {
  const prompt = buildBiblePrompt(query);
  const modelsToTry = preferredModel
    ? [preferredModel, ...PREFERRED_GROQ_MODELS.filter((m) => m !== preferredModel)]
    : PREFERRED_GROQ_MODELS;

  let response: Response | null = null;
  for (const model of modelsToTry) {
    const reasoningEffort = getGroqReasoningEffort(model);
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_completion_tokens: 4096,
        ...(reasoningEffort ? { reasoning_effort: reasoningEffort } : {}),
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: prompt }]
      }),
      signal
    });
    if (response.status !== 404) break;
  }

  if (!response || !response.ok) {
    const status = response?.status ?? 500;
    const errText = response ? await response.text().catch(() => '') : '';
    throw new Error(
      status === 401 || status === 403
        ? 'Invalid or unauthorized Groq API key.'
        : `Groq API error (${status}): ${errText.slice(0, 140)}`
    );
  }

  const data = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const rawText = data.choices?.[0]?.message?.content ?? '';
  return extractJsonPassages(rawText);
}

interface ProviderAttempt {
  provider: AiProviderName;
  task: (signal: AbortSignal) => Promise<GeminiPassageSuggestion[]>;
}

interface ProviderResult {
  provider: AiProviderName;
  suggestions: GeminiPassageSuggestion[];
}

function createCancelledError(): Error {
  const err = new Error('AI search was cancelled.');
  err.name = 'AbortError';
  return err;
}

interface LaunchedAttempt {
  promise: Promise<ProviderResult>;
  abort: () => void;
}

/**
 * Runs one provider attempt with its own timeout and links it to an optional
 * caller-supplied signal (used for UI cancellation).
 */
function launchProviderAttempt(
  attempt: ProviderAttempt,
  externalSignal: AbortSignal | undefined,
  timeoutMs: number = AI_REQUEST_TIMEOUT_MS
): LaunchedAttempt {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  const timeoutId = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const promise = Promise.resolve()
    .then(() => attempt.task(controller.signal))
    .then((suggestions): ProviderResult => ({ provider: attempt.provider, suggestions }))
    .catch((err: unknown) => {
      if (timedOut) {
        throw new Error(
          `${attempt.provider} timed out after ${Math.round(timeoutMs / 1000)}s.`
        );
      }
      if (externalSignal?.aborted) {
        throw createCancelledError();
      }
      throw err instanceof Error ? err : new Error(`${attempt.provider} search failed.`);
    })
    .finally(() => {
      clearTimeout(timeoutId);
      externalSignal?.removeEventListener('abort', onExternalAbort);
    });

  return { promise, abort: () => controller.abort() };
}

/**
 * Races the configured providers: the preferred provider starts immediately and
 * the fallback starts if the preferred one fails early or after a short
 * head-start delay. The first success wins and the remaining request is aborted.
 */
function raceProviderAttempts(
  attempts: ProviderAttempt[],
  externalSignal: AbortSignal | undefined
): Promise<ProviderResult> {
  return new Promise<ProviderResult>((resolve, reject) => {
    if (attempts.length === 0) {
      reject(new Error('AI search failed.'));
      return;
    }
    if (externalSignal?.aborted) {
      reject(createCancelledError());
      return;
    }

    const running = new Map<number, LaunchedAttempt>();
    const failures: Array<{ index: number; message: string }> = [];
    let nextIndex = 0;
    let settled = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | undefined;

    const cleanup = () => {
      if (hedgeTimer !== undefined) {
        clearTimeout(hedgeTimer);
        hedgeTimer = undefined;
      }
      externalSignal?.removeEventListener('abort', onExternalAbort);
      for (const handle of running.values()) handle.abort();
      running.clear();
    };

    const finish = (outcome: { result?: ProviderResult; error?: Error }) => {
      if (settled) return;
      settled = true;
      cleanup();
      if (outcome.result) resolve(outcome.result);
      else reject(outcome.error ?? new Error('AI search failed.'));
    };

    const buildError = (): Error => {
      const ordered = [...failures].sort((a, b) => a.index - b.index);
      if (ordered.length === 0) return new Error('AI search failed.');
      const [first, ...rest] = ordered;
      if (rest.length === 0) return new Error(first.message);
      return new Error(
        `${first.message} | Fallback failed: ${rest.map((f) => f.message).join(' | ')}`
      );
    };

    const startAttempt = (index: number) => {
      const attempt = attempts[index];
      if (!attempt || settled) return;
      const handle = launchProviderAttempt(attempt, externalSignal);
      running.set(index, handle);
      handle.promise.then(
        (result) => finish({ result }),
        (err: unknown) => {
          running.delete(index);
          if (settled) return;
          if (externalSignal?.aborted) {
            finish({ error: createCancelledError() });
            return;
          }
          failures.push({
            index,
            message: err instanceof Error ? err.message : `${attempt.provider} search failed.`
          });
          if (nextIndex < attempts.length) {
            startAttempt(nextIndex++);
          } else if (running.size === 0) {
            finish({ error: buildError() });
          }
        }
      );
    };

    function onExternalAbort() {
      finish({ error: createCancelledError() });
    }
    externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

    nextIndex = 1;
    startAttempt(0);
    if (attempts.length > 1) {
      hedgeTimer = setTimeout(() => {
        hedgeTimer = undefined;
        while (nextIndex < attempts.length) {
          startAttempt(nextIndex++);
        }
      }, AI_HEDGE_DELAY_MS);
    }
  });
}

export interface AiSearchOptions {
  primaryProvider?: AiProviderPref;
  geminiModel?: string;
  groqModel?: string;
  /** Optional caller signal to cancel the in-flight search. */
  signal?: AbortSignal;
}

/**
 * Searches Bible passages using the configured primary provider & model, racing
 * the fallback provider when both keys are available.
 */
export async function searchBiblesWithAI(
  geminiKey: string,
  groqKey: string,
  query: string,
  bibles: BibleVersion[],
  bibleIdFilter?: string,
  options?: AiSearchOptions
): Promise<GeminiSearchOutcome> {
  const gKey = geminiKey.trim();
  const qKey = groqKey.trim();
  const trimmedQuery = query.trim();

  if (!gKey && !qKey) {
    throw new Error('Please enter a Gemini or Groq API key first.');
  }
  if (!trimmedQuery) {
    return { results: [], unmatchedSuggestions: [] };
  }

  const preferGroqFirst =
    (options?.primaryProvider === 'groq' && Boolean(qKey)) || (!gKey && Boolean(qKey));
  const preferredGemini = options?.geminiModel?.trim() || undefined;
  const preferredGroq = options?.groqModel?.trim() || undefined;

  const geminiAttempt: ProviderAttempt | null = gKey
    ? {
        provider: 'Gemini',
        task: (signal: AbortSignal) =>
          fetchPassagesFromGemini(gKey, trimmedQuery, preferredGemini, signal)
      }
    : null;
  const groqAttempt: ProviderAttempt | null = qKey
    ? {
        provider: 'Groq',
        task: (signal: AbortSignal) =>
          fetchPassagesFromGroq(qKey, trimmedQuery, preferredGroq, signal)
      }
    : null;

  const attempts = (
    preferGroqFirst ? [groqAttempt, geminiAttempt] : [geminiAttempt, groqAttempt]
  ).filter((attempt): attempt is ProviderAttempt => attempt !== null);

  const result = await raceProviderAttempts(attempts, options?.signal);
  return {
    ...resolveSuggestionsToBibles(result.suggestions, bibles, bibleIdFilter),
    provider: result.provider
  };
}

/**
 * Verifies a single provider's API key and model with a lightweight request.
 */
export async function testSingleProviderKey(
  provider: AiProviderPref,
  apiKey: string,
  model?: string
): Promise<void> {
  const cleaned = apiKey.trim();
  if (!cleaned) {
    throw new Error(`Enter a ${provider === 'groq' ? 'Groq' : 'Gemini'} API key to test.`);
  }
  const cleanedModel = model?.trim() || undefined;
  const aiProvider: AiProviderName = provider === 'groq' ? 'Groq' : 'Gemini';
  const handle = launchProviderAttempt(
    {
      provider: aiProvider,
      task: (signal: AbortSignal) =>
        provider === 'groq'
          ? fetchPassagesFromGroq(cleaned, 'John 3:16', cleanedModel, signal)
          : fetchPassagesFromGemini(cleaned, 'John 3:16', cleanedModel, signal)
    },
    undefined
  );
  await handle.promise;
}

/**
 * Verifies the configured API key(s) and selected model with a lightweight request.
 */
export async function testAiKeyConnection(
  geminiKey: string,
  groqKey: string,
  options?: AiSearchOptions
): Promise<'Gemini' | 'Groq'> {
  const gKey = geminiKey.trim();
  const qKey = groqKey.trim();
  if (!gKey && !qKey) {
    throw new Error('Enter a Groq or Gemini API key to test.');
  }
  const preferGroq =
    (options?.primaryProvider === 'groq' && Boolean(qKey)) || (!gKey && Boolean(qKey));
  const aiProvider: AiProviderName = preferGroq && qKey ? 'Groq' : 'Gemini';
  const handle = launchProviderAttempt(
    {
      provider: aiProvider,
      task: (signal: AbortSignal) =>
        aiProvider === 'Groq'
          ? fetchPassagesFromGroq(
              qKey,
              'John 3:16',
              options?.groqModel?.trim() || undefined,
              signal
            )
          : fetchPassagesFromGemini(
              gKey,
              'John 3:16',
              options?.geminiModel?.trim() || undefined,
              signal
            )
    },
    options?.signal
  );
  const result = await handle.promise;
  return result.provider;
}
