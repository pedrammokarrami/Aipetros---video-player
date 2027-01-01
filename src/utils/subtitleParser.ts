import type { SubtitleCue, SubtitleToken, TokenAnnotation } from '../types/player';

/**
 * Parses SRT (`00:01:23,450`) or WebVTT (`00:01:23.450` or `01:23.450`) timestamps into seconds.
 */
export function parseTimestampToSeconds(raw: string): number | null {
  const cleaned = raw.trim().replace(',', '.');
  const match = cleaned.match(/^(?:(\d{1,2}):)?(\d{2}):(\d{2}(?:\.\d{1,3})?)$/);
  if (!match) {
    return null;
  }
  const hours = match[1] ? Number(match[1]) : 0;
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || Number.isNaN(seconds)) {
    return null;
  }
  if (minutes >= 60 || seconds >= 60) {
    return null;
  }
  return Number((hours * 3600 + minutes * 60 + seconds).toFixed(3));
}

export function normalizeWord(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();
}

/**
 * Builds deterministic fallback metadata for words not explicitly listed in the film lexicon,
 * ensuring every subtitle token remains meaningfully inspectable.
 */
export function buildFallbackAnnotation(
  word: string,
  normalized: string,
  cueText: string,
  speaker?: string,
): TokenAnnotation {
  return {
    term: word,
    normalized,
    translation: word,
    meaning: `Key dialogue word appearing in "${cueText}".`,
    sceneContext: speaker
      ? `Spoken by ${speaker} during this sequence.`
      : 'Part of the active scene dialogue and ambient cadence.',
  };
}

export function tokenizeCueText(
  cueId: string,
  text: string,
  annotations: Record<string, TokenAnnotation>,
  speaker?: string,
): SubtitleToken[] {
  const parts = text.split(/\s+/).filter(Boolean);
  return parts.map((raw, idx) => {
    const cleanWord = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || raw;
    const normalized = normalizeWord(raw);
    const mapped = normalized ? annotations[normalized] : undefined;
    return {
      id: `${cueId}-tok-${idx}`,
      raw,
      word: cleanWord,
      normalized,
      annotation:
        mapped ??
        (normalized
          ? buildFallbackAnnotation(cleanWord, normalized, text, speaker)
          : undefined),
    };
  });
}

function stripHtmlTags(input: string): string {
  return input.replace(/<\/?[^>]+(>|$)/g, '').trim();
}

function extractSpeakerPrefix(text: string): { speaker?: string; body: string } {
  const speakerMatch = text.match(/^([A-Z][A-Za-z\s]{1,22}):\s+(.+)$/s);
  if (!speakerMatch) {
    return { body: text };
  }
  return {
    speaker: speakerMatch[1].trim(),
    body: speakerMatch[2].trim(),
  };
}

/**
 * Parses raw SRT or WebVTT subtitle text into structured, token-annotated SubtitleCue records.
 */
export function parseSubtitles(
  rawText: string,
  annotations: Record<string, TokenAnnotation> = {},
): SubtitleCue[] {
  const normalizedInput = rawText
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .trim();

  if (!normalizedInput) {
    return [];
  }

  // Remove optional WEBVTT header and metadata blocks
  const withoutHeader = normalizedInput.replace(/^WEBVTT[^\n]*\n+(?:Kind:[^\n]*\n|Language:[^\n]*\n)*/i, '');
  const blocks = withoutHeader.split(/\n{2,}/);
  const cues: SubtitleCue[] = [];

  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      continue;
    }

    if (lines[0].startsWith('NOTE') || lines[0].startsWith('STYLE')) {
      continue;
    }

    // Locate timestamp line (first or second line in SRT/VTT)
    const timeLineIndex = lines.findIndex((line) => line.includes('-->'));
    if (timeLineIndex === -1) {
      continue;
    }

    const timeLine = lines[timeLineIndex];
    const [rawStart, rawEndWithSettings] = timeLine.split('-->').map((s) => s.trim());
    if (!rawStart || !rawEndWithSettings) {
      continue;
    }
    const rawEnd = rawEndWithSettings.split(/\s+/)[0];
    const startSec = parseTimestampToSeconds(rawStart);
    const endSec = parseTimestampToSeconds(rawEnd);

    if (startSec === null || endSec === null || endSec <= startSec) {
      continue;
    }

    const rawBody = lines.slice(timeLineIndex + 1).join(' ');
    const cleanedBody = stripHtmlTags(rawBody);
    if (!cleanedBody) {
      continue;
    }

    const { speaker, body } = extractSpeakerPrefix(cleanedBody);
    const cueIndex = cues.length + 1;
    const cueId = `cue-${cueIndex}`;

    cues.push({
      id: cueId,
      index: cueIndex,
      startSec,
      endSec,
      text: body,
      speaker,
      tokens: tokenizeCueText(cueId, body, annotations, speaker),
    });
  }

  return cues.sort((a, b) => a.startSec - b.startSec);
}

/**
 * Binary-search lookup for the currently active subtitle cue at `currentTimeSec`.
 */
export function findActiveCue(cues: SubtitleCue[], currentTimeSec: number): SubtitleCue | null {
  if (cues.length === 0) {
    return null;
  }

  let low = 0;
  let high = cues.length - 1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    const cue = cues[mid];
    if (currentTimeSec >= cue.startSec && currentTimeSec <= cue.endSec) {
      return cue;
    }
    if (currentTimeSec < cue.startSec) {
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }

  return null;
}
