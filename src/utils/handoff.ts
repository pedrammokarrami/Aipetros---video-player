// The playback PETROS -ART hands to the video player when a film or a video is
// pressed. The page writes one record into this origin's localStorage before it
// opens ./video/, and the same values can arrive as URL parameters.

export const HANDOFF_KEY = 'petros-art.playback.v1';
export const LAST_VIDEO_KEY = 'petros-art.lastVideo.v1';

export interface HandoffCue {
  start: number;
  end: number;
  text: string;
  translated?: string;
}

export interface Handoff {
  kind: 'video' | 'audio';
  src: string;
  embed?: boolean;
  workId?: string;
  title?: string;
  subtitle?: string;
  poster?: string;
  startAt?: number;
  durationSec?: number;
  cues?: HandoffCue[];
  at?: number;
}

function cleanCues(input: unknown): HandoffCue[] {
  if (!Array.isArray(input)) return [];
  const cues: HandoffCue[] = [];
  for (const one of input) {
    if (!one || typeof one !== 'object') continue;
    const row = one as Record<string, unknown>;
    const start = Number(row.start);
    const end = Number(row.end);
    const text = String(row.text || '').trim();
    const translated = row.translated ? String(row.translated).trim() : undefined;
    if (!text || !Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    cues.push({ start, end, text, translated });
    if (cues.length >= 800) break;
  }
  return cues;
}

/** The playback this page was opened for, from the URL when given, else the handoff. */
export function readHandoff(): Handoff | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const src = params.get('src') || '';
    if (/^https?:\/\//.test(src)) {
      const startAt = Number(params.get('t') || 0);
      const duration = Number(params.get('d') || 0);
      const handoff: Handoff = {
        kind: 'video',
        src,
        embed: params.get('embed') === '1',
        title: params.get('title') || undefined,
        subtitle: params.get('subtitle') || undefined,
        poster: params.get('poster') || undefined,
        workId: params.get('work') || undefined,
        startAt: Number.isFinite(startAt) && startAt > 0 ? startAt : undefined,
        durationSec: Number.isFinite(duration) && duration > 0 ? duration : undefined,
      };
      try {
        const stored = localStorage.getItem(HANDOFF_KEY);
        if (stored) {
          const parsed = JSON.parse(stored) as Handoff;
          if (parsed && parsed.src === src) handoff.cues = cleanCues(parsed.cues);
        }
      } catch {
        /* the URL is enough to play the video */
      }
      return handoff;
    }
  } catch {
    /* the address bar is not readable here */
  }

  try {
    const raw = localStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Handoff;
    if (!parsed || typeof parsed !== 'object') return null;
    const src = String(parsed.src || '');
    if (!/^https?:\/\//.test(src)) return null;
    return { ...parsed, src, cues: cleanCues(parsed.cues) };
  } catch {
    return null;
  }
}

/** The cues as an SRT file, so the player's own parser, tokens and inspector carry them. */
export function cuesToSrt(cues: HandoffCue[]): string {
  const stamp = (seconds: number) => {
    const safe = Math.max(0, seconds);
    const h = Math.floor(safe / 3600);
    const m = Math.floor((safe % 3600) / 60);
    const s = Math.floor(safe % 60);
    const ms = Math.round((safe - Math.floor(safe)) * 1000);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
  };
  return cues
    .map((cue, i) => `${i + 1}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${(cue.translated || cue.text).replace(/\n+/g, ' ')}\n`)
    .join('\n');
}

/** The player writes where the film has reached, so PETROS -ART resumes from there. */
export function savePosition(src: string, seconds: number, durationSec?: number): void {
  try {
    const raw = localStorage.getItem(HANDOFF_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Handoff;
    if (!parsed || parsed.src !== src) return;
    parsed.startAt = Number.isFinite(seconds) && seconds > 0 ? Math.round(seconds) : 0;
    if (durationSec && Number.isFinite(durationSec) && durationSec > 0 && durationSec < 86400) {
      parsed.durationSec = Math.round(durationSec);
    }
    parsed.at = Date.now();
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(parsed));
    // The Open Cinema card on the canvas reads its own copy of the last film too.
    const kept = localStorage.getItem(LAST_VIDEO_KEY);
    if (kept) {
      const other = JSON.parse(kept) as Handoff;
      if (other && other.src === parsed.src) {
        other.startAt = parsed.startAt;
        if (parsed.durationSec) other.durationSec = parsed.durationSec;
        other.at = parsed.at;
        localStorage.setItem(LAST_VIDEO_KEY, JSON.stringify(other));
      }
    }
  } catch {
    /* the position is not stored on a private page */
  }
}

/** Back to the PETROS -ART page that opened this player. */
export function leavePlayer(): void {
  if (window.history.length > 1) {
    window.history.back();
    return;
  }
  window.location.href = '../';
}
