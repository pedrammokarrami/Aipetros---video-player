// Client for the petros-ai-api gateway (OpenAI-compatible /v1/chat/completions).
// Keyless by default per the gateway's own docs; a Bearer key is only sent when
// the user configures one.

export interface AiConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export const DEFAULT_AI_CONFIG: AiConfig = {
  baseUrl: 'https://aigameria.com/v1',
  apiKey: '',
  model: 'petros-auto',
};

export const AI_STORAGE_KEY = 'petros-player.ai';
export const AI_LEXICON_KEY = 'petros-player.ai-lexicon';

export interface AiMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function chatCompletion(
  config: AiConfig,
  messages: AiMessage[],
  options?: { timeoutMs?: number; maxTokens?: number },
): Promise<string> {
  const { timeoutMs = 45000, maxTokens = 2000 } = options ?? {};
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(
      `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey ? { Authorization: `Bearer ${config.apiKey}` } : {}),
        },
        body: JSON.stringify({
          model: config.model,
          messages,
          temperature: 0.2,
          max_tokens: maxTokens,
        }),
        signal: controller.signal,
      },
    );
    if (!response.ok) {
      let detail = '';
      try {
        detail = (await response.text()).slice(0, 200);
      } catch {
        /* body not readable */
      }
      throw new Error(`AI request failed (${response.status})${detail ? ` · ${detail}` : ''}`);
    }
    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: unknown } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('AI returned an empty answer');
    }
    return content;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error('AI request timed out');
    }
    if (error instanceof TypeError) {
      throw new Error('AI service unreachable — check the AI base URL');
    }
    throw error;
  } finally {
    window.clearTimeout(timer);
  }
}

function parseJsonArray(content: string): Array<Record<string, unknown>> {
  const cleaned = content.replace(/```(?:json)?/g, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  const slice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;
  try {
    const value = JSON.parse(slice) as unknown;
    return Array.isArray(value) ? (value as Array<Record<string, unknown>>) : [];
  } catch {
    return [];
  }
}

export interface TranslatableCue {
  index: number;
  text: string;
}

/**
 * Translate subtitle cues in small batches. Cues whose batch fails keep their
 * original text so the track is still usable; a failure on the very first
 * batch surfaces to the caller.
 */
export async function translateCues(
  config: AiConfig,
  cues: TranslatableCue[],
  targetLanguage: string,
  onProgress?: (done: number, total: number) => void,
): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const batchSize = 24;
  const system: AiMessage = {
    role: 'system',
    content:
      `You translate film subtitles into ${targetLanguage}. Return ONLY a JSON array, each item {"i":<same index>,"t":"<translation>"}. Keep translations natural, brief and speakable. Preserve proper names. No commentary, no extra fields.`,
  };

  for (let start = 0; start < cues.length; start += batchSize) {
    const batch = cues.slice(start, start + batchSize);
    const payload = batch.map((cue) => ({ i: cue.index, text: cue.text }));
    try {
      const content = await chatCompletion(
        config,
        [
          system,
          { role: 'user', content: JSON.stringify(payload) },
        ],
        { timeoutMs: 60000, maxTokens: 4000 },
      );
      const parsed = parseJsonArray(content);
      const byIndex = new Map<number, string>();
      for (const item of parsed) {
        const index = Number(item?.i);
        const text = typeof item?.t === 'string' ? item.t.trim() : '';
        if (Number.isFinite(index) && text) {
          byIndex.set(index, text);
        }
      }
      for (const cue of batch) {
        out.set(cue.index, byIndex.get(cue.index) ?? cue.text);
      }
    } catch (error) {
      if (start === 0 && out.size === 0) {
        throw error;
      }
      // Later batches fail gracefully: keep the original text.
      for (const cue of batch) {
        out.set(cue.index, cue.text);
      }
    }
    onProgress?.(Math.min(start + batchSize, cues.length), cues.length);
  }
  return out;
}

/** Ask the AI about one word; results are cached locally per word. */
export async function explainWord(
  config: AiConfig,
  word: string,
  context: string,
): Promise<{ translation: string; meaning: string }> {
  const normalized = word.trim().toLowerCase();
  try {
    const raw = window.localStorage.getItem(AI_LEXICON_KEY);
    const cache = raw ? (JSON.parse(raw) as Record<string, { translation: string; meaning: string }>) : {};
    if (cache[normalized]) {
      return cache[normalized];
    }
  } catch {
    /* cache unreadable */
  }

  const content = await chatCompletion(
    config,
    [
      {
        role: 'system',
        content:
          'You help film viewers understand dialogue words. Return ONLY compact JSON: {"translation":"<Persian meaning>","meaning":"<one short English sentence>"}.',
      },
      { role: 'user', content: `Word: "${word}"\nContext: "${context}"` },
    ],
    { timeoutMs: 30000, maxTokens: 300 },
  );

  let parsed: Record<string, unknown> = {};
  const cleaned = content.replace(/```(?:json)?/g, '').trim();
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        /* fall through to raw text */
      }
    }
  }

  const result = {
    translation: typeof parsed.translation === 'string' ? parsed.translation : '',
    meaning:
      typeof parsed.meaning === 'string' && parsed.meaning
        ? parsed.meaning
        : cleaned.slice(0, 200),
  };

  try {
    const raw = window.localStorage.getItem(AI_LEXICON_KEY);
    const cache = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    cache[normalized] = result;
    window.localStorage.setItem(AI_LEXICON_KEY, JSON.stringify(cache));
  } catch {
    /* cache not writable */
  }
  return result;
}
