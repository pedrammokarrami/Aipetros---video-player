/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_CINEMA_FILMS } from './data/demoCinema';
import type {
  ActiveControlLayer,
  AmbientColor,
  CinemaFilm,
  FilmIdentityCard,
  FramingPreset,
  IdentityQuestion,
  SelectedTokenState,
  SubtitleCue,
  SubtitleToken,
  SubtitleTrackOption,
} from './types/player';
import type { HandoffCue } from './utils/handoff';
import type { DeviceResilienceProfile } from './types/player';
import { findActiveCue, parseSubtitles } from './utils/subtitleParser';
import {
  formatSmpteTimecode,
  getDeviceResilienceProfile,
} from './utils/framingMath';
import {
  evaluateQuizAnswer,
  findTriggeredQuizCue,
  type QuizEvaluation,
} from './utils/quizEngine';
import { CinemaCanvasLayer, type TrackControls } from './components/CinemaCanvasLayer';
import { RadialOrbitMenu, type RadialActionId } from './components/RadialOrbitMenu';
import { InteractiveSubtitleBar } from './components/InteractiveSubtitleBar';
import { IdentityQuizOverlay } from './components/IdentityQuizOverlay';
import { TokenInspectorCard } from './components/TokenInspectorCard';
import { MicroFeedbackBadge } from './components/MicroFeedbackBadge';
import { cuesToSrt, leavePlayer, readHandoff, savePosition } from './utils/handoff';
import { probeCapabilities, type CapabilityReport } from './utils/mediaCapabilities';
import {
  deviceProfileFromCore,
  loadCore,
  type CoreStatus,
} from './utils/coreEngine';
import {
  DEFAULT_AI_CONFIG,
  AI_STORAGE_KEY,
  explainWord,
  translateCues,
  type AiConfig,
} from './utils/aiClient';
import { TopBar } from './components/player/TopBar';
import { CenterTransport } from './components/player/CenterTransport';
import { BottomControlBar } from './components/player/BottomControlBar';
import {
  MoreMenu,
  PlaylistPanel,
  SpeedMenu,
  SubtitlesMenu,
  TranscriptPanel,
  ChaptersPanel,
  FilmInfoPanel,
  VolumeMenu,
  type MenuId,
  type QueueItem,
} from './components/player/menus';
import { SettingsPanel, type SettingsPage } from './components/player/SettingsPanel';

// Neutral fallback palette and an offline-safe 1x1 plate used while a real
// local file (not a demo reel) owns the stage, so ambient and poster effects
// never borrow the demo film's colors or artwork.
const NEUTRAL_PALETTE = {
  r: 34,
  g: 34,
  b: 40,
  accentR: 122,
  accentG: 122,
  accentB: 130,
};
const TRANSPARENT_POSTER =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

type StageZone = 'left' | 'center' | 'right';
type RepeatMode = 'off' | 'one' | 'all';

export default function App() {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const seekCommandRef = useRef<((targetSec: number) => void) | null>(null);
  const previousTimeRef = useRef(0);
  const lastSavedSecondRef = useRef(-1);
  const feedbackTimerRef = useRef<number | null>(null);
  const activityBumpRef = useRef(0);
  const lastTapRef = useRef<{ zone: StageZone; t: number }>({ zone: 'center', t: 0 });
  const longPressTimerRef = useRef<number | null>(null);
  const longPressFiredRef = useRef(false);
  const prevSpeedRef = useRef(1);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const subInputRef = useRef<HTMLInputElement | null>(null);
  const trackControlsRef = useRef<TrackControls | null>(null);
  const unlockGraceRef = useRef(0);
  // Deterministic touch decisions: the visibility state is captured when the
  // finger goes down, so the wake from that same touch can never flip the
  // decision made on release. (The ref mirror is synced after the state is
  // declared, below.)
  const touchStartedVisibleRef = useRef(false);
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);

  // The film PETROS -ART handed over when its Play button was pressed, if any.
  const [handoff] = useState(() => readHandoff());
  const external = Boolean(handoff?.src);
  const embedUrl = useMemo(() => {
    if (!handoff?.src || !handoff.embed) return null;
    const url = handoff.src;
    const join = (params: string) => `${url}${url.includes('?') ? '&' : '?'}${params}`;
    const youtube = url.includes('youtube.com/embed/');
    const origin =
      typeof window !== 'undefined' && /^https?:/.test(window.location.origin)
        ? `&origin=${encodeURIComponent(window.location.origin)}`
        : '';
    return youtube ? join(`autoplay=1&playsinline=1&enablejsapi=1${origin}`) : join('autoplay=1');
  }, [handoff]);

  // Catalog & local media override
  const [activeFilmId, setActiveFilmId] = useState<string>(DEMO_CINEMA_FILMS[0].id);
  const [localVideoUrl, setLocalVideoUrl] = useState<string | null>(() =>
    handoff?.src && !handoff.embed ? handoff.src : null,
  );
  const [localVideoName, setLocalVideoName] = useState<string | null>(
    () => handoff?.title ?? null,
  );
  const [customSubtitleRaw, setCustomSubtitleRaw] = useState<string | null>(() =>
    handoff?.cues?.length ? cuesToSrt(handoff.cues) : null,
  );

  const activeFilm = useMemo(
    () =>
      DEMO_CINEMA_FILMS.find((f) => f.id === activeFilmId) ?? DEMO_CINEMA_FILMS[0],
    [activeFilmId],
  );

  // What is actually on the stage right now. Demo reels keep their curated
  // identity, cues and quizzes; a real local file or a provider embed never
  // inherits them, so demo-only content can no longer interrupt real media.
  const presentationFilm = useMemo<CinemaFilm>(() => {
    if (!localVideoUrl && !embedUrl) {
      return activeFilm;
    }
    const title = localVideoName ?? handoff?.title ?? 'External video';
    const identity: FilmIdentityCard = {
      nativeTitle: handoff?.subtitle || title,
      title,
      year: new Date().getFullYear(),
      runtimeSec: 0,
      director: '—',
      cinematographer: '—',
      aspectRatio: '—',
      resolutionBadge: 'Source file',
      colorProfile: 'As encoded',
      origin: 'Local',
      synopsis: 'No curated identity card exists for this media.',
      productionNote: '',
    };
    return {
      id: 'active-session',
      posterUrl: TRANSPARENT_POSTER,
      basePalette: NEUTRAL_PALETTE,
      focalPoint: { x: 0.5, y: 0.5 },
      identity,
      audioTracks: [
        {
          id: 'session-default-audio',
          label: 'Default',
          language: '—',
          channels: 'Stereo',
          codec: '—',
        },
      ],
      subtitleTracks: [],
      annotations: {},
      quizQuestions: [],
    };
  }, [activeFilm, localVideoUrl, embedUrl, localVideoName, handoff]);

  const isDemoReel = !localVideoUrl && !embedUrl;

  // The handoff source is only persisted to when the handoff media itself is
  // the active stage — not while the user browses demo reels or loads another
  // local file over it.
  const activeHandoffSrc =
    handoff?.src && (embedUrl || localVideoUrl === handoff.src)
      ? handoff.src
      : null;

  // Playback state
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeSec, setCurrentTimeSec] = useState(handoff?.startAt ?? 0);
  const [durationSec, setDurationSec] = useState(
    () => handoff?.durationSec || (embedUrl ? 86400 : activeFilm.identity.runtimeSec),
  );
  // Positions are only persisted once the engine has confirmed time at or past
  // the resume point, so an early zero reading cannot erase saved progress.
  const resumeBaselineRef = useRef(handoff?.startAt ?? 0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [cleanModeDimmed, setCleanModeDimmed] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Library & extras: playback queue, sleep timer, screen lock, real audio tracks
  const [queue, setQueue] = useState<QueueItem[]>(() =>
    DEMO_CINEMA_FILMS.map((f) => ({
      key: `demo:${f.id}`,
      kind: 'demo' as const,
      demoId: f.id,
      name: f.identity.title,
    })),
  );
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | null>(null);
  const [screenLocked, setScreenLocked] = useState(false);
  // Demo-reel checkpoints: off by default — quizzes never interrupt the film
  // on their own; they run from Chapters or the ⋯ menu.
  const [autoQuizzes, setAutoQuizzes] = useState<boolean>(() => {
    try {
      return localStorage.getItem('petros-player.auto-quizzes.v2') === 'true';
    } catch {
      return false;
    }
  });
  const [realAudio, setRealAudio] = useState<{
    supported: boolean;
    tracks: Array<{ id: number; label: string }>;
  } | null>(null);
  const [activeRealAudioId, setActiveRealAudioId] = useState<number | null>(null);
  // Engine diagnostics for the active media.
  const [mediaError, setMediaError] = useState<{ title: string; detail: string } | null>(null);
  const [videoInfo, setVideoInfo] = useState<{ width: number; height: number } | null>(null);
  const engine: CapabilityReport = useMemo(() => probeCapabilities(), []);
  // Start-speed instrumentation: buffered range and first-frame latency.
  const [bufferedEndSec, setBufferedEndSec] = useState(0);
  const [lastFirstFrameMs, setLastFirstFrameMs] = useState<number | null>(null);
  // True while the user is dragging the timeline — controls must stay awake.
  const [scrubbing, setScrubbing] = useState(false);

  // AI (petros-ai-api): config, translated tracks, translation progress.
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => {
    try {
      const raw = localStorage.getItem(AI_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_AI_CONFIG, ...(JSON.parse(raw) as Partial<AiConfig>) };
      }
    } catch {
      /* settings unreadable */
    }
    return DEFAULT_AI_CONFIG;
  });
  const [aiSubtitleTracks, setAiSubtitleTracks] = useState<SubtitleTrackOption[]>([]);
  const [aiBusy, setAiBusy] = useState<{ done: number; total: number } | null>(null);

  // Controls auto-hide: every control fades after 3 quiet seconds of playback;
  // any pointer or key input wakes them again.
  const [controlsVisible, setControlsVisible] = useState(true);
  const [activityTick, setActivityTick] = useState(0);
  // Mirror for deterministic touch decisions (safe: state is declared above).
  const controlsVisibleRef = useRef(controlsVisible);
  controlsVisibleRef.current = controlsVisible;

  // Smart player capabilities
  const [framingPreset, setFramingPreset] = useState<FramingPreset>('off');
  const [aspectMode, setAspectMode] = useState<'fit' | 'fill'>('fit');
  const [ambientGlowEnabled, setAmbientGlowEnabled] = useState(true);
  const [ambientIntensity, setAmbientIntensity] = useState(70);
  const [ambientColor, setAmbientColor] = useState<AmbientColor>({
    r: activeFilm.basePalette.r,
    g: activeFilm.basePalette.g,
    b: activeFilm.basePalette.b,
  });
  const [cinemaLookEnabled, setCinemaLookEnabled] = useState(true);
  const [lowSpecOverride, setLowSpecOverride] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  // Audio & subtitle tracks
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [activeAudioTrackId, setActiveAudioTrackId] = useState(
    activeFilm.audioTracks[0]?.id ?? '',
  );
  const [activeSubtitleTrackId, setActiveSubtitleTrackId] = useState(
    activeFilm.subtitleTracks[0]?.id ?? '',
  );
  const [subtitleScale, setSubtitleScale] = useState(1);
  const [subtitleOffsetPx, setSubtitleOffsetPx] = useState(96);
  const [subtitleBgOpacity, setSubtitleBgOpacity] = useState(0);
  const [subtitleDelaySec, setSubtitleDelaySec] = useState(0);

  // Menus & panels (replaces the old tabbed drawer)
  const [activeMenu, setActiveMenu] = useState<MenuId>('none');
  const [settingsPage, setSettingsPage] = useState<SettingsPage>('root');
  // The signature radial orbit menu, anchored at the thumb zone.
  const [radialOpen, setRadialOpen] = useState(false);

  // Interrupt layers: word inspector and شناسنامه quiz only.
  const [activeLayer, setActiveLayer] = useState<ActiveControlLayer>('none');
  const [selectedToken, setSelectedToken] = useState<SelectedTokenState | null>(
    null,
  );
  const [activeQuizQuestion, setActiveQuizQuestion] =
    useState<IdentityQuestion | null>(null);
  const [quizEvaluation, setQuizEvaluation] = useState<QuizEvaluation | null>(null);
  const [completedQuizIds, setCompletedQuizIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [wasPlayingBeforeInterrupt, setWasPlayingBeforeInterrupt] =
    useState(true);

  // Micro-feedback toast
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const showFeedback = useCallback((msg: string) => {
    setFeedbackMessage(msg);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedbackMessage(null);
    }, 1450);
  }, []);

  const wakeControls = useCallback(() => {
    setControlsVisible(true);
    setActivityTick((t) => t + 1);
  }, []);

  const openMenu = useCallback(
    (menu: MenuId) => {
      setActiveMenu(menu);
      if (menu === 'settings') {
        setSettingsPage('root');
      }
      wakeControls();
    },
    [wakeControls],
  );

  const closeMenu = useCallback(() => setActiveMenu('none'), []);

  // Picture-in-Picture support varies by browser; detect once.
  const pipSupported = useMemo(() => {
    if (typeof HTMLVideoElement === 'undefined') {
      return false;
    }
    const proto = HTMLVideoElement.prototype as HTMLVideoElement & Record<string, unknown>;
    return (
      ('pictureInPictureEnabled' in document && document.pictureInPictureEnabled === true) ||
      'webkitSupportsPresentationMode' in proto
    );
  }, []);

  // Detect OS reduced-motion preference & hardware concurrency
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resilienceTs = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return getDeviceResilienceProfile({
      prefersReducedMotion,
      userLowSpecOverride: lowSpecOverride,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemoryGb: nav.deviceMemory,
    });
  }, [prefersReducedMotion, lowSpecOverride]);

  // Rust shared core (petros-core): when the WASM bridge is available it owns
  // the device performance policy; otherwise the TypeScript fallback runs.
  const [coreStatus, setCoreStatus] = useState<CoreStatus>('loading');
  const [coreResilience, setCoreResilience] = useState<DeviceResilienceProfile | null>(null);
  useEffect(() => {
    let cancelled = false;
    const nav = navigator as Navigator & { deviceMemory?: number };
    void deviceProfileFromCore(
      navigator.hardwareConcurrency || 2,
      nav.deviceMemory ?? 0,
      prefersReducedMotion,
      lowSpecOverride,
    ).then((profile) => {
      if (cancelled) {
        return;
      }
      if (profile) {
        setCoreStatus('rust');
        setCoreResilience({
          prefersReducedMotion: profile.prefersReducedMotion,
          isLowSpecHardware: profile.isLowSpec,
          shouldUseBlur: profile.shouldUseBlur,
          shouldSampleAmbient: profile.shouldSampleAmbient,
          maxFramingScale: profile.maxFramingScale,
        });
      } else {
        setCoreStatus('fallback');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [prefersReducedMotion, lowSpecOverride]);

  const resilience = coreResilience ?? resilienceTs;

  // Persist the AI configuration locally (the user's own gateway settings).
  useEffect(() => {
    try {
      localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(aiConfig));
    } catch {
      /* settings not writable */
    }
  }, [aiConfig]);

  useEffect(() => {
    try {
      localStorage.setItem('petros-player.auto-quizzes.v2', autoQuizzes ? 'true' : 'false');
    } catch {
      /* preference not writable */
    }
  }, [autoQuizzes]);

  // The stage film: presentationFilm plus any AI-generated subtitle tracks.
  const stageFilm = useMemo<CinemaFilm>(
    () =>
      aiSubtitleTracks.length
        ? {
            ...presentationFilm,
            subtitleTracks: [...presentationFilm.subtitleTracks, ...aiSubtitleTracks],
          }
        : presentationFilm,
    [presentationFilm, aiSubtitleTracks],
  );

  // Parse active SRT/VTT subtitle cues cleanly
  const parsedCues = useMemo(() => {
    if (customSubtitleRaw) {
      return parseSubtitles(customSubtitleRaw, stageFilm.annotations);
    }
    const track =
      stageFilm.subtitleTracks.find((t) => t.id === activeSubtitleTrackId) ??
      stageFilm.subtitleTracks[0];
    if (!track) {
      return [];
    }
    return parseSubtitles(track.rawContent, stageFilm.annotations);
  }, [stageFilm, activeSubtitleTrackId, customSubtitleRaw]);

  // AI: translate the active subtitle track to Persian via petros-ai-api.
  const handleAiTranslate = useCallback(async () => {
    if (aiBusy) {
      return;
    }
    const source = parsedCues;
    if (!source.length) {
      showFeedback('No subtitles to translate');
      return;
    }
    const total = source.length;
    // Session guard: if the media changes while translating, discard the
    // result instead of attaching another film's subtitles.
    const sessionKey = `${localVideoUrl ?? ''}|${activeFilmId}`;
    setAiBusy({ done: 0, total });
    try {
      const translations = await translateCues(
        aiConfig,
        source.map((cue, index) => ({ index, text: cue.text })),
        'Persian (فارسی)',
        (done, t) => setAiBusy({ done, total: t }),
      );
      if (`${localVideoUrl ?? ''}|${activeFilmId}` !== sessionKey) {
        showFeedback('Translation discarded — media changed');
        return;
      }
      const handoffCues: HandoffCue[] = source.map((cue, index) => ({
        start: cue.startSec,
        end: cue.endSec,
        text: translations.get(index) ?? cue.text,
      }));
      const track: SubtitleTrackOption = {
        id: `ai-fa-${Date.now()}`,
        label: 'فارسی (AI)',
        language: 'FA',
        format: 'SRT',
        rawContent: cuesToSrt(handoffCues),
      };
      setAiSubtitleTracks((prev) => [
        ...prev.filter((t) => t.label !== track.label),
        track,
      ]);
      setActiveSubtitleTrackId(track.id);
      setCustomSubtitleRaw(null);
      setSubtitlesEnabled(true);
      showFeedback('AI Persian subtitles ready');
    } catch (error) {
      showFeedback(error instanceof Error ? error.message : 'AI translation failed');
    } finally {
      setAiBusy(null);
    }
  }, [aiBusy, parsedCues, aiConfig, showFeedback, localVideoUrl, activeFilmId]);

  // AI: explain a tapped dialogue word, cached per word.
  const askAiAboutWord = useCallback(
    (word: string, context: string) => explainWord(aiConfig, word, context),
    [aiConfig],
  );

  // The delay shifts cue timing: +0.5s shows each cue half a second later.
  const activeCue = useMemo(
    () => findActiveCue(parsedCues, currentTimeSec - subtitleDelaySec),
    [parsedCues, currentTimeSec, subtitleDelaySec],
  );

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, []);

  // Cleanup local object URL on unmount or replace
  useEffect(() => {
    return () => {
      if (localVideoUrl) {
        URL.revokeObjectURL(localVideoUrl);
      }
    };
  }, [localVideoUrl]);

  // Wake controls on any pointer or key input (throttled)
  useEffect(() => {
    const onActivity = () => {
      const now = Date.now();
      if (now - activityBumpRef.current > 300) {
        activityBumpRef.current = now;
        wakeControls();
      }
    };
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('pointermove', onActivity);
    window.addEventListener('keydown', onActivity);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('pointermove', onActivity);
      window.removeEventListener('keydown', onActivity);
    };
  }, [wakeControls]);

  // Auto-hide after three quiet seconds — never while paused, a panel is
  // open, a slider is being dragged, an input is focused, or a 2× hold is on.
  useEffect(() => {
    if (!controlsVisible) {
      return;
    }
    if (!isPlaying || scrubbing || activeMenu !== 'none' || activeLayer !== 'none') {
      return;
    }
    const timer = window.setTimeout(() => {
      // Re-checked at fire time: typing focus and the temporary 2× hold
      // both keep the controls on screen.
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        return;
      }
      if (longPressFiredRef.current) {
        return;
      }
      setControlsVisible(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [controlsVisible, isPlaying, scrubbing, activeMenu, activeLayer, activityTick]);

  // Layer switching helpers (word inspector & quiz remain interrupt layers)
  const dismissActiveLayer = useCallback(() => {
    if (activeLayer === 'identity-quiz') {
      setActiveQuizQuestion(null);
      setQuizEvaluation(null);
      setActiveLayer('none');
      if (wasPlayingBeforeInterrupt) {
        setIsPlaying(true);
      }
      return;
    }
    if (activeLayer === 'token-inspector') {
      setSelectedToken(null);
      setActiveLayer('none');
      if (wasPlayingBeforeInterrupt) {
        setIsPlaying(true);
      }
      return;
    }
    setActiveLayer('none');
  }, [activeLayer, wasPlayingBeforeInterrupt]);

  const handleSelectToken = useCallback(
    (token: SubtitleToken, cue: SubtitleCue) => {
      setWasPlayingBeforeInterrupt(isPlaying);
      setIsPlaying(false);
      setActiveQuizQuestion(null);
      setQuizEvaluation(null);
      setSelectedToken({ token, cue });
      setActiveLayer('token-inspector');
      showFeedback(`Inspecting "${token.word}"`);
    },
    [isPlaying, showFeedback],
  );

  const handleTriggerQuiz = useCallback(
    (explicitQuestion?: IdentityQuestion) => {
      const nextQuestion =
        explicitQuestion ??
        presentationFilm.quizQuestions.find((q) => !completedQuizIds.has(q.id)) ??
        presentationFilm.quizQuestions[0];

      if (!nextQuestion) {
        showFeedback('No identity quiz cues on this reel');
        return;
      }

      setWasPlayingBeforeInterrupt(isPlaying);
      setIsPlaying(false);
      setSelectedToken(null);
      setActiveQuizQuestion(nextQuestion);
      setQuizEvaluation(null);
      setActiveLayer('identity-quiz');
    },
    [presentationFilm.quizQuestions, completedQuizIds, isPlaying, showFeedback],
  );

  // Playback clock updates, A–B loop, position persistence & quiz trigger
  const handleTimeUpdate = useCallback(
    (nextTimeSec: number) => {
      const prevTimeSec = previousTimeRef.current;
      previousTimeRef.current = nextTimeSec;
      setCurrentTimeSec(nextTimeSec);

      // A big jump (resume from a saved position, a seek, a source switch)
      // must never fire a checkpoint quiz — otherwise reopening the player
      // mid-film instantly opens a quiz.
      const jumped = nextTimeSec < prevTimeSec || nextTimeSec - prevTimeSec > 2.5;

      // A–B loop: jump back to A whenever playback reaches B.
      if (loopA !== null && loopB !== null && loopB > loopA && nextTimeSec >= loopB) {
        previousTimeRef.current = loopA;
        setCurrentTimeSec(loopA);
        seekCommandRef.current?.(loopA);
        return;
      }

      // Remember where the film is, so PETROS -ART continues from the same
      // second. Only writes once the engine reports time at or past the
      // resume baseline, and only while the handoff media is on the stage.
      if (activeHandoffSrc) {
        const second = Math.floor(nextTimeSec);
        if (
          second !== lastSavedSecondRef.current &&
          nextTimeSec >= resumeBaselineRef.current
        ) {
          lastSavedSecondRef.current = second;
          resumeBaselineRef.current = 0;
          savePosition(activeHandoffSrc, nextTimeSec, durationSec);
        }
      }

      if (
        !jumped &&
        activeLayer === 'none' &&
        isPlaying &&
        autoQuizzes
      ) {
        const triggered = findTriggeredQuizCue(
          presentationFilm.quizQuestions,
          prevTimeSec,
          nextTimeSec,
          completedQuizIds,
        );
        if (triggered) {
          setWasPlayingBeforeInterrupt(true);
          setIsPlaying(false);
          setSelectedToken(null);
          setActiveQuizQuestion(triggered);
          setQuizEvaluation(null);
          setActiveLayer('identity-quiz');
        }
      }
    },
    [
      loopA,
      loopB,
      activeHandoffSrc,
      durationSec,
      activeLayer,
      isPlaying,
      autoQuizzes,
      presentationFilm.quizQuestions,
      completedQuizIds,
    ],
  );

  const handleSeek = useCallback(
    (targetSec: number) => {
      const clamped = Math.max(0, Math.min(targetSec, durationSec));
      previousTimeRef.current = clamped;
      setCurrentTimeSec(clamped);
      seekCommandRef.current?.(clamped);
    },
    [durationSec],
  );

  const togglePlay = useCallback(() => {
    setIsPlaying((prev) => {
      showFeedback(!prev ? 'Playing' : 'Paused');
      return !prev;
    });
    wakeControls();
  }, [showFeedback, wakeControls]);

  const handleStepSeek = useCallback(
    (deltaSec: number) => {
      handleSeek(currentTimeSec + deltaSec);
      wakeControls();
      showFeedback(deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`);
    },
    [currentTimeSec, handleSeek, wakeControls, showFeedback],
  );

  const handleToggleFullscreen = useCallback(async () => {
    const container = stageContainerRef.current;
    if (!container) {
      return;
    }
    const lockableOrientation = screen.orientation as
      | (ScreenOrientation & {
          lock?: (orientation: 'landscape') => Promise<void>;
          unlock?: () => void;
        })
      | undefined;
    try {
      if (!document.fullscreenElement && container.requestFullscreen) {
        // Cinema mode: video only, landscape where the device allows it.
        setActiveMenu('none');
        setActiveLayer('none');
        await container.requestFullscreen();
        void lockableOrientation?.lock?.('landscape').catch(() => {
          /* orientation lock is a progressive enhancement */
        });
        showFeedback('Fullscreen');
      } else if (document.fullscreenElement && document.exitFullscreen) {
        lockableOrientation?.unlock?.();
        await document.exitFullscreen();
        showFeedback('Windowed');
      } else {
        setCleanModeDimmed((d) => {
          showFeedback(!d ? 'Clean Cinema Mode' : 'Standard Mode');
          return !d;
        });
      }
    } catch {
      // Graceful fallback when iframe blocks Fullscreen API
      setCleanModeDimmed((d) => {
        showFeedback(!d ? 'Clean Cinema Mode' : 'Standard Mode');
        return !d;
      });
    }
  }, [showFeedback]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          (e.target as HTMLElement).blur();
          closeMenu();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (activeMenu !== 'none') {
          e.preventDefault();
          closeMenu();
          return;
        }
        if (activeLayer !== 'none') {
          e.preventDefault();
          dismissActiveLayer();
        }
        // Fullscreen exit is handled natively by the browser.
        return;
      }

      if (activeLayer === 'identity-quiz') {
        return;
      }

      if (screenLocked) {
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepSeek(-10);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepSeek(10);
      } else if (e.key.toLowerCase() === 'm') {
        setIsMuted((m) => {
          showFeedback(!m ? 'Muted' : 'Audio Restored');
          return !m;
        });
      } else if (e.key.toLowerCase() === 'c') {
        setSubtitlesEnabled((s) => {
          showFeedback(!s ? 'Subtitles On' : 'Subtitles Off');
          return !s;
        });
      } else if (e.key.toLowerCase() === 'f') {
        void handleToggleFullscreen();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeMenu,
    activeLayer,
    screenLocked,
    closeMenu,
    dismissActiveLayer,
    togglePlay,
    handleStepSeek,
    handleToggleFullscreen,
    showFeedback,
  ]);

  const handleSelectFilm = useCallback(
    (filmId: string) => {
      const next = DEMO_CINEMA_FILMS.find((f) => f.id === filmId);
      if (!next) {
        return;
      }
      if (localVideoUrl) {
        // The blob stays alive in the playlist queue; it is revoked when the
        // user loads a different file or the app unmounts.
        setLocalVideoUrl(null);
        setLocalVideoName(null);
      }
      setRealAudio(null);
      setActiveRealAudioId(null);
      setMediaError(null);
      setVideoInfo(null);
      setCustomSubtitleRaw(null);
      setActiveFilmId(next.id);
      setActiveAudioTrackId(next.audioTracks[0]?.id ?? '');
      setActiveSubtitleTrackId(next.subtitleTracks[0]?.id ?? '');
      setDurationSec(next.identity.runtimeSec);
      previousTimeRef.current = 0;
      setCurrentTimeSec(0);
      seekCommandRef.current?.(0);
      setCompletedQuizIds(new Set());
      setActiveMenu('none');
      setAmbientColor({
        r: next.basePalette.r,
        g: next.basePalette.g,
        b: next.basePalette.b,
      });
      setIsPlaying(true);
      wakeControls();
      showFeedback(`Loaded ${next.identity.title}`);
    },
    [localVideoUrl, showFeedback, wakeControls],
  );

  const handleSelectQuizAnswer = useCallback(
    (optionIndex: number) => {
      if (!activeQuizQuestion) {
        return;
      }
      const evalResult = evaluateQuizAnswer(activeQuizQuestion, optionIndex);
      setQuizEvaluation(evalResult);
      setCompletedQuizIds((prev) => {
        const next = new Set(prev);
        next.add(activeQuizQuestion.id);
        return next;
      });
      showFeedback(
        evalResult.isCorrect ? 'Identity verified' : 'Identity note revealed',
      );
    },
    [activeQuizQuestion, showFeedback],
  );

  const handleNextQuizQuestion = useCallback(() => {
    if (!activeQuizQuestion) {
      return;
    }
    const idx = presentationFilm.quizQuestions.findIndex(
      (q) => q.id === activeQuizQuestion.id,
    );
    const nextQ =
      presentationFilm.quizQuestions[idx + 1] ?? presentationFilm.quizQuestions[0];
    if (nextQ) {
      setActiveQuizQuestion(nextQ);
      setQuizEvaluation(null);
    }
  }, [presentationFilm.quizQuestions, activeQuizQuestion]);

  // --- Local media, queue & extras -------------------------------------------

  // Activate a local file that is already a blob URL (queue entries keep
  // their URL alive even while a demo reel plays).
  const activateLocalMedia = useCallback(
    (url: string, name: string) => {
      // A fresh session: nothing from the demo reel or a previous film carries
      // over into the user's own media.
      setLocalVideoUrl(url);
      setLocalVideoName(name);
      setCustomSubtitleRaw(null);
      setDurationSec(0);
      previousTimeRef.current = 0;
      setCurrentTimeSec(0);
      lastSavedSecondRef.current = -1;
      resumeBaselineRef.current = 0;
      setCompletedQuizIds(new Set());
      setSelectedToken(null);
      setActiveQuizQuestion(null);
      setQuizEvaluation(null);
      setActiveAudioTrackId('session-default-audio');
      setActiveSubtitleTrackId('');
      setSubtitlesEnabled(true);
      setRealAudio(null);
      setActiveRealAudioId(null);
      setMediaError(null);
      setVideoInfo(null);
      setAmbientColor({ r: NEUTRAL_PALETTE.r, g: NEUTRAL_PALETTE.g, b: NEUTRAL_PALETTE.b });
      setActiveMenu('none');
      setIsPlaying(true);
      wakeControls();
      // Duration and play state are confirmed by the engine via metadata
      // events, so nothing is announced as playing before it plays.
      showFeedback(`Playing ${name}`);
    },
    [showFeedback, wakeControls],
  );

  const handleUploadLocalVideo = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      // Retire the previous local blob, if the queue holds a different one.
      setQueue((prev) => {
        const oldLocal = prev.find((q) => q.kind === 'local');
        if (oldLocal?.localUrl && oldLocal.localUrl !== url) {
          URL.revokeObjectURL(oldLocal.localUrl);
        }
        const withoutLocal = prev.filter((q) => q.kind !== 'local');
        return [
          ...withoutLocal,
          { key: 'local', kind: 'local' as const, name: file.name, localUrl: url },
        ];
      });
      activateLocalMedia(url, file.name);
    },
    [activateLocalMedia],
  );

  // Queue playback: switch to a demo reel or restore a queued local file.
  const playQueueItem = useCallback(
    (key: string) => {
      const item = queue.find((q) => q.key === key);
      if (!item) {
        return;
      }
      if (item.kind === 'demo' && item.demoId) {
        handleSelectFilm(item.demoId);
      } else if (item.localUrl) {
        activateLocalMedia(item.localUrl, item.name);
      }
    },
    [queue, handleSelectFilm, activateLocalMedia],
  );

  const currentQueueIndex = useMemo(
    () =>
      isDemoReel
        ? queue.findIndex((q) => q.demoId === activeFilmId)
        : queue.findIndex((q) => q.kind === 'local'),
    [queue, isDemoReel, activeFilmId],
  );

  // Sleep timer: pause playback when the countdown ends.
  useEffect(() => {
    if (sleepMinutes === null) {
      setSleepEndsAt(null);
      return;
    }
    const end = Date.now() + sleepMinutes * 60000;
    setSleepEndsAt(end);
    const interval = window.setInterval(() => {
      if (Date.now() >= end) {
        window.clearInterval(interval);
        setSleepMinutes(null);
        setSleepEndsAt(null);
        setIsPlaying(false);
        wakeControls();
        showFeedback('Sleep timer · playback paused');
      }
    }, 1000);
    return () => window.clearInterval(interval);
  }, [sleepMinutes, wakeControls, showFeedback]);

  const sleepRemainingLabel = sleepEndsAt
    ? `${Math.max(1, Math.ceil((sleepEndsAt - Date.now()) / 60000))}m left`
    : null;

  // Screen lock: first tap hints, second tap within 3s unlocks.
  const handleLockedTap = useCallback(() => {
    const now = Date.now();
    if (now - unlockGraceRef.current < 3000) {
      unlockGraceRef.current = 0;
      setScreenLocked(false);
      wakeControls();
      showFeedback('Unlocked');
    } else {
      unlockGraceRef.current = now;
      showFeedback('Screen locked · tap again to unlock');
    }
  }, [showFeedback, wakeControls]);

  const handleSnapshot = useCallback(() => {
    const data = trackControlsRef.current?.captureFrame() ?? null;
    if (!data) {
      showFeedback('Snapshot unavailable here');
      return;
    }
    const link = document.createElement('a');
    link.href = data;
    link.download = `${(localVideoName ?? presentationFilm.identity.title).replace(/[^\w-]+/g, '_')}-${Math.floor(currentTimeSec)}s.png`;
    link.click();
    showFeedback('Snapshot saved');
  }, [localVideoName, presentationFilm.identity.title, currentTimeSec, showFeedback]);

  const handleEnterPip = useCallback(async () => {
    try {
      await trackControlsRef.current?.requestPip();
      showFeedback('Picture in Picture');
    } catch {
      showFeedback('Picture in Picture unavailable here');
    }
  }, [showFeedback]);

  // Radial orbit actions → the focused menus and panels.
  const handleRadialAction = useCallback(
    (action: RadialActionId) => {
      setRadialOpen(false);
      switch (action) {
        case 'identity':
          handleTriggerQuiz();
          return;
        case 'studio':
          setSettingsPage('video');
          setActiveMenu('settings');
          return;
        case 'subtitles':
          setActiveMenu('subtitles');
          return;
        case 'audio':
          setSettingsPage('audio');
          setActiveMenu('settings');
          return;
        case 'chapters':
          setActiveMenu('chapters');
          return;
        case 'fullscreen':
          void handleToggleFullscreen();
          return;
        case 'more':
          setActiveMenu('more');
          return;
      }
    },
    [handleTriggerQuiz, handleToggleFullscreen],
  );

  const handleUploadLocalSubtitle = useCallback(
    async (file: File) => {
      const text = await file.text();
      setCustomSubtitleRaw(text);
      setSubtitlesEnabled(true);
      setActiveMenu('none');
      wakeControls();
      showFeedback(`Loaded ${file.name}`);
    },
    [showFeedback, wakeControls],
  );

  // --- Stage gestures -------------------------------------------------------

  const handleStagePointerDown = useCallback(
    (zone: StageZone, event: React.PointerEvent<HTMLButtonElement>) => {
      // Capture the decision inputs at touch start: visibility now, and where
      // the finger landed (so movement can cancel a tap).
      touchStartedVisibleRef.current = controlsVisibleRef.current;
      pointerDownPosRef.current = { x: event.clientX, y: event.clientY };
      longPressFiredRef.current = false;
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
      }
      longPressTimerRef.current = window.setTimeout(() => {
        if (!isPlaying) {
          return;
        }
        longPressFiredRef.current = true;
        prevSpeedRef.current = playbackSpeed;
        setPlaybackSpeed(2);
        showFeedback('2× speed');
      }, 450);
    },
    [isPlaying, playbackSpeed, showFeedback],
  );

  const restoreTempSpeed = useCallback(() => {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      setPlaybackSpeed(prevSpeedRef.current || 1);
      showFeedback('Speed restored');
      return true;
    }
    return false;
  }, [showFeedback]);

  const handleStagePointerCancel = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    // Cancelled or interrupted touches restore the temporary 2× speed.
    restoreTempSpeed();
    pointerDownPosRef.current = null;
  }, [restoreTempSpeed]);

  const handleStagePointerUp = useCallback(
    (zone: StageZone, event: React.PointerEvent<HTMLButtonElement>) => {
      if (longPressTimerRef.current !== null) {
        window.clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      if (restoreTempSpeed()) {
        pointerDownPosRef.current = null;
        return;
      }

      // Finger movement cancels a tap — it was a swipe, not a command.
      const down = pointerDownPosRef.current;
      pointerDownPosRef.current = null;
      if (
        down &&
        Math.hypot(event.clientX - down.x, event.clientY - down.y) > 12
      ) {
        return;
      }

      const now = Date.now();
      const last = lastTapRef.current;
      if (last.zone === zone && now - last.t < 300) {
        lastTapRef.current = { zone: 'center', t: 0 };
        wakeControls();
        if (zone === 'left') {
          handleStepSeek(-10);
        } else if (zone === 'right') {
          handleStepSeek(10);
        } else {
          togglePlay();
        }
        return;
      }

      lastTapRef.current = { zone, t: now };
      // Single tap: decided by the visibility state at touch start, so the
      // wake caused by this very touch cannot flip the outcome.
      if (touchStartedVisibleRef.current) {
        setControlsVisible(false);
      } else {
        wakeControls();
      }
    },
    [handleStepSeek, togglePlay, wakeControls, restoreTempSpeed],
  );

  const sidePanelOpen = false;
  const uiHidden = !controlsVisible || screenLocked;
  // Whenever the control bar is on screen, subtitles must clear it.
  const effectiveSubtitleOffset =
    controlsVisible ? Math.max(subtitleOffsetPx, 148) : subtitleOffsetPx;

  return (
    <main
      ref={stageContainerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#080612] select-none"
      data-active-menu={activeMenu}
      data-playing={isPlaying ? 'true' : 'false'}
      data-controls={controlsVisible ? 'visible' : 'hidden'}
      data-clean-dimmed={cleanModeDimmed ? 'true' : 'false'}
    >
      {/* Layer 0: Full-Bleed Cinema Canvas */}
      <CinemaCanvasLayer
        film={stageFilm}
        localVideoUrl={localVideoUrl}
        embedUrl={embedUrl}
        isPlaying={isPlaying}
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        playbackSpeed={playbackSpeed}
        volume={volume}
        isMuted={isMuted}
        framingPreset={framingPreset}
        ambientGlowEnabled={ambientGlowEnabled}
        ambientIntensity={ambientIntensity}
        cinemaLookEnabled={cinemaLookEnabled}
        aspectMode={aspectMode}
        // Only the handoff's own media resumes (direct file or embed); a
        // user-loaded file starts at zero.
        resumeAtSec={
          embedUrl || localVideoUrl === handoff?.src ? handoff?.startAt ?? 0 : 0
        }
        resilience={resilience}
        onTimeUpdate={handleTimeUpdate}
        onDurationResolved={(dur) => {
          setDurationSec(dur);
          // A resume point past the real duration cannot be honored; start
          // over and let fresh progress overwrite the stale record.
          if (dur > 0 && resumeBaselineRef.current >= dur) {
            resumeBaselineRef.current = 0;
          }
        }}
        onAmbientColorChange={setAmbientColor}
        onAudioTracksResolved={(resolution) => {
          setRealAudio(resolution);
          if (resolution.supported && resolution.tracks.length > 0) {
            setActiveRealAudioId((cur) =>
              cur !== null && resolution.tracks.some((t) => t.id === cur)
                ? cur
                : resolution.tracks[0].id,
            );
          } else {
            setActiveRealAudioId(null);
          }
        }}
        trackControlsRef={trackControlsRef}
        onVideoInfoResolved={(info) => setVideoInfo(info)}
        onBufferedReport={(endSec) => setBufferedEndSec(endSec)}
        onFirstFrame={(ms) => {
          setLastFirstFrameMs(ms);
          showFeedback(`First frame · ${Math.round(ms)} ms`);
        }}
        onAutoplayBlocked={() => {
          setIsPlaying(false);
          wakeControls();
          showFeedback('Tap ▶ to start playback');
        }}
        onMediaError={(diagnosis) => {
          setMediaError(diagnosis);
          setIsPlaying(false);
          wakeControls();
        }}
        onPlaybackEnded={() => {
          if (repeatMode === 'one') {
            handleSeek(0);
            setIsPlaying(true);
            showFeedback('Repeating');
            return;
          }
          const next =
            currentQueueIndex >= 0 ? queue[currentQueueIndex + 1] : undefined;
          if (next) {
            playQueueItem(next.key);
            return;
          }
          if (repeatMode === 'all' && queue.length > 0) {
            playQueueItem(queue[0].key);
            return;
          }
          setIsPlaying(false);
          wakeControls();
          showFeedback('Playback finished');
        }}
        seekCommandRef={seekCommandRef}
      />

      {/* Floating glass top bar */}
      {!uiHidden ? (
        <TopBar
          title={localVideoName ?? presentationFilm.identity.title}
          onClose={leavePlayer}
          onMore={() => openMenu('more')}
          showFullscreen={Boolean(embedUrl)}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void handleToggleFullscreen()}
        />
      ) : null}

      {/* Centered transport controls */}
      {!embedUrl && !uiHidden ? (
        <CenterTransport
          isPlaying={isPlaying}
          onTogglePlay={togglePlay}
          onStepSeek={handleStepSeek}
        />
      ) : null}

      {/* The radial orbit menu — the signature AIPETROS control: one tap fans
          out seven glass nodes from the thumb zone. In fullscreen cinema mode
          it hides with the rest of the controls and returns on tap. */}
      {!screenLocked && !uiHidden ? (
        <RadialOrbitMenu
          isOpen={radialOpen}
          isCleanDimmed={cleanModeDimmed}
          isFullscreen={isFullscreen}
          ambientColor={ambientColor}
          useBlur={resilience.shouldUseBlur}
          reducedMotion={resilience.prefersReducedMotion}
          onToggle={() => setRadialOpen((v) => !v)}
          onClose={() => setRadialOpen(false)}
          onSelectAction={handleRadialAction}
        />
      ) : null}

      {/* Standard bottom control bar */}
      {!embedUrl && !uiHidden ? (
        <BottomControlBar
          currentTimeSec={currentTimeSec}
          durationSec={durationSec}
          bufferedEndSec={bufferedEndSec}
          onScrubActiveChange={setScrubbing}
          volume={volume}
          isMuted={isMuted}
          playbackSpeed={playbackSpeed}
          subtitlesOn={subtitlesEnabled && parsedCues.length > 0}
          isFullscreen={isFullscreen}
          onSeek={handleSeek}
          onVolumeMenu={() => openMenu('volume')}
          onSubtitlesMenu={() => openMenu('subtitles')}
          onSpeedMenu={() => openMenu('speed')}
          onSettings={() => openMenu('settings')}
          onToggleFullscreen={() => void handleToggleFullscreen()}
        />
      ) : null}

      {/* Stage tap zones (single tap reveals/hides controls; double taps seek; long-press 2×) */}
      {!embedUrl && !screenLocked && activeMenu === 'none' && activeLayer === 'none' ? (
        <div className="absolute inset-0 z-10 grid grid-cols-3">
          {(['left', 'center', 'right'] as const).map((zone) => (
            <button
              key={zone}
              type="button"
              aria-label={
                zone === 'center'
                  ? 'Toggle playback or controls'
                  : zone === 'left'
                    ? 'Double tap to seek back'
                    : 'Double tap to seek forward'
              }
              className="h-full cursor-pointer focus:outline-none"
              onPointerDown={(e) => handleStagePointerDown(zone, e)}
              onPointerUp={(e) => handleStagePointerUp(zone, e)}
              onPointerCancel={handleStagePointerCancel}
              onContextMenu={(e) => e.preventDefault()}
            />
          ))}
        </div>
      ) : null}

      {/* Screen lock catcher: whole stage, tap twice to unlock */}
      {screenLocked && activeLayer === 'none' ? (
        <button
          type="button"
          aria-label="Screen locked — tap twice to unlock"
          onClick={handleLockedTap}
          className="absolute inset-0 z-10 cursor-pointer"
        />
      ) : null}

      {/* Ultra-Clean Optional Interactive Subtitles */}
      <InteractiveSubtitleBar
        cue={activeCue}
        visible={
          subtitlesEnabled &&
          !cleanModeDimmed &&
          activeLayer !== 'identity-quiz'
        }
        drawerOpen={sidePanelOpen}
        selectedTokenId={selectedToken?.token.id ?? null}
        onSelectToken={handleSelectToken}
        scale={subtitleScale}
        bottomOffsetPx={effectiveSubtitleOffset}
        backgroundOpacity={subtitleBgOpacity}
      />

      {/* Focused glass menus */}
      <VolumeMenu
        open={activeMenu === 'volume'}
        volume={volume}
        isMuted={isMuted}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) {
            setIsMuted(false);
          }
        }}
        onToggleMute={() =>
          setIsMuted((m) => {
            showFeedback(!m ? 'Muted' : 'Audio Restored');
            return !m;
          })
        }
        onClose={closeMenu}
      />

      {activeMenu === 'subtitles' ? (
        <SubtitlesMenu
          tracks={stageFilm.subtitleTracks}
          customActive={Boolean(customSubtitleRaw)}
          subtitlesEnabled={subtitlesEnabled}
          activeSubtitleTrackId={activeSubtitleTrackId}
          aiBusy={aiBusy}
          onAiTranslate={() => void handleAiTranslate()}
          onSelectTrack={(trackId) => {
            if (trackId === 'custom') {
              setSubtitlesEnabled(true);
            } else {
              setCustomSubtitleRaw(null);
              setActiveSubtitleTrackId(trackId);
              setSubtitlesEnabled(true);
            }
            closeMenu();
            wakeControls();
          }}
          onDisable={() => {
            setSubtitlesEnabled(false);
            closeMenu();
            wakeControls();
          }}
          onAddFile={() => subInputRef.current?.click()}
          onOpenSettings={() => {
            setSettingsPage('subtitles');
            setActiveMenu('settings');
          }}
          onClose={closeMenu}
        />
      ) : null}

      {activeMenu === 'speed' ? (
        <SpeedMenu
          open
          playbackSpeed={playbackSpeed}
          onSelectSpeed={(speed) => {
            setPlaybackSpeed(speed);
            showFeedback(`Speed · ${speed}x`);
            closeMenu();
          }}
          onCustomSpeed={setPlaybackSpeed}
          onClose={closeMenu}
        />
      ) : null}

      <MoreMenu
        open={activeMenu === 'more'}
        isDemoReel={isDemoReel}
        demoFilms={DEMO_CINEMA_FILMS}
        activeFilmId={activeFilmId}
        repeatMode={repeatMode}
        loopA={loopA}
        loopB={loopB}
        currentTimeSec={currentTimeSec}
        sleepMinutes={sleepMinutes}
        sleepRemainingLabel={sleepRemainingLabel}
        screenLocked={screenLocked}
        pipAvailable={pipSupported && Boolean(localVideoUrl)}
        autoQuizzes={autoQuizzes}
        onToggleAutoQuizzes={() => {
          setAutoQuizzes((prev) => {
            showFeedback(!prev ? 'Auto checkpoints on' : 'Auto checkpoints off');
            return !prev;
          });
        }}
        onSelectFilm={handleSelectFilm}
        onOpenPlaylist={() => openMenu('playlist')}
        onOpenChapters={() => openMenu('chapters')}
        onOpenTranscript={() => openMenu('transcript')}
        onOpenInfo={() => openMenu('info')}
        onSetRepeat={(mode) => {
          setRepeatMode(mode);
          showFeedback(
            mode === 'off' ? 'Repeat Off' : mode === 'one' ? 'Repeat One' : 'Repeat All',
          );
        }}
        onSetLoopA={() => {
          setLoopA(currentTimeSec);
          showFeedback(`Loop A · ${formatSmpteTimecode(currentTimeSec)}`);
        }}
        onSetLoopB={() => {
          if (loopA !== null && currentTimeSec <= loopA) {
            showFeedback('Loop B must be after A');
            return;
          }
          setLoopB(currentTimeSec);
          showFeedback(`Loop B · ${formatSmpteTimecode(currentTimeSec)}`);
        }}
        onClearLoop={() => {
          setLoopA(null);
          setLoopB(null);
          showFeedback('A–B loop cleared');
        }}
        onSetSleep={(minutes) => {
          setSleepMinutes(minutes);
          showFeedback(
            minutes === null
              ? 'Sleep timer off'
              : `Sleep timer · ${minutes} min`,
          );
        }}
        onSnapshot={handleSnapshot}
        onToggleScreenLock={() => {
          setScreenLocked((prev) => {
            showFeedback(!prev ? 'Screen locked' : 'Unlocked');
            return !prev;
          });
        }}
        onEnterPip={() => void handleEnterPip()}
        onLoadVideo={() => videoInputRef.current?.click()}
        onLoadSubtitle={() => subInputRef.current?.click()}
        onClose={closeMenu}
      />

      <PlaylistPanel
        open={activeMenu === 'playlist'}
        items={queue}
        currentIndex={currentQueueIndex}
        onPlay={playQueueItem}
        onRemove={(key) => {
          setQueue((prev) => prev.filter((q) => q.key !== key));
          showFeedback('Removed from playlist');
        }}
        onClose={closeMenu}
      />

      <SettingsPanel
        open={activeMenu === 'settings'}
        page={settingsPage}
        onPage={setSettingsPage}
        onClose={closeMenu}
        playbackSpeed={playbackSpeed}
        framingPreset={framingPreset}
        ambientGlowEnabled={ambientGlowEnabled}
        ambientIntensity={ambientIntensity}
        cinemaLookEnabled={cinemaLookEnabled}
        lowSpecOverride={lowSpecOverride}
        aspectMode={aspectMode}
        volume={volume}
        isMuted={isMuted}
        audioTracks={presentationFilm.audioTracks}
        activeAudioTrackId={activeAudioTrackId}
        isDemoReel={isDemoReel}
        realAudioTracks={realAudio}
        activeRealAudioId={activeRealAudioId}
        subtitleTracks={stageFilm.subtitleTracks}
        customActive={Boolean(customSubtitleRaw)}
        activeSubtitleTrackId={activeSubtitleTrackId}
        subtitlesEnabled={subtitlesEnabled}
        subtitleScale={subtitleScale}
        subtitleOffsetPx={subtitleOffsetPx}
        subtitleBgOpacity={subtitleBgOpacity}
        subtitleDelaySec={subtitleDelaySec}
        repeatMode={repeatMode}
        onSelectSpeed={(speed) => {
          setPlaybackSpeed(speed);
          showFeedback(`Speed · ${speed}x`);
        }}
        onOpenSpeedMenu={() => openMenu('speed')}
        onSelectFraming={(preset) => {
          setFramingPreset(preset);
          showFeedback(
            preset === 'off'
              ? 'Framing · Original'
              : `Framing · ${preset.replace('-', ' ')}`,
          );
        }}
        onToggleAmbientGlow={() => {
          setAmbientGlowEnabled((prev) => {
            showFeedback(!prev ? 'Ambient Glow On' : 'Ambient Glow Off');
            return !prev;
          });
        }}
        onAmbientIntensity={setAmbientIntensity}
        onToggleCinemaLook={() => {
          setCinemaLookEnabled((prev) => {
            showFeedback(!prev ? 'Cinema Look On' : 'Cinema Look Off');
            return !prev;
          });
        }}
        onToggleLowSpec={() => {
          setLowSpecOverride((prev) => {
            showFeedback(!prev ? 'Performance Mode On' : 'Auto Hardware Mode');
            return !prev;
          });
        }}
        onSelectAspect={(mode) => {
          setAspectMode(mode);
          showFeedback(mode === 'fit' ? 'Aspect · Fit' : 'Aspect · Fill');
        }}
        onVolumeChange={(v) => {
          setVolume(v);
          if (v > 0 && isMuted) {
            setIsMuted(false);
          }
        }}
        onToggleMute={() =>
          setIsMuted((m) => {
            showFeedback(!m ? 'Muted' : 'Audio Restored');
            return !m;
          })
        }
        onSelectAudioTrack={(trackId) => {
          setActiveAudioTrackId(trackId);
          const found = presentationFilm.audioTracks.find((t) => t.id === trackId);
          if (found) {
            showFeedback(`Audio · ${found.label}`);
          }
        }}
        onSelectRealAudioTrack={(id) => {
          trackControlsRef.current?.selectAudioTrack(id);
          setActiveRealAudioId(id);
          const found = realAudio?.tracks.find((t) => t.id === id);
          if (found) {
            showFeedback(`Audio · ${found.label}`);
          }
        }}
        onSelectSubtitleTrack={(trackId) => {
          if (trackId === 'custom') {
            setSubtitlesEnabled(true);
          } else {
            setCustomSubtitleRaw(null);
            setActiveSubtitleTrackId(trackId);
            setSubtitlesEnabled(true);
          }
          const found = presentationFilm.subtitleTracks.find(
            (t) => t.id === trackId,
          );
          if (found) {
            showFeedback(`Subtitles · ${found.label}`);
          }
        }}
        onDisableSubtitles={() => {
          setSubtitlesEnabled(false);
          showFeedback('Subtitles Off');
        }}
        onAddSubtitleFile={() => subInputRef.current?.click()}
        aiConfig={aiConfig}
        onAiConfigChange={setAiConfig}
        onSubtitleScale={setSubtitleScale}
        onSubtitleOffset={setSubtitleOffsetPx}
        onSubtitleBg={setSubtitleBgOpacity}
        onSubtitleDelay={setSubtitleDelaySec}
        onResetSubtitleStyle={() => {
          setSubtitleScale(1);
          setSubtitleOffsetPx(96);
          setSubtitleBgOpacity(0);
          setSubtitleDelaySec(0);
          showFeedback('Subtitle settings reset');
        }}
        onSetRepeat={(mode) => {
          setRepeatMode(mode);
          showFeedback(
            mode === 'off' ? 'Repeat Off' : mode === 'one' ? 'Repeat One' : 'Repeat All',
          );
        }}
      />

      <TranscriptPanel
        open={activeMenu === 'transcript'}
        cues={parsedCues}
        currentTimeSec={currentTimeSec}
        onJump={(sec) => {
          handleSeek(sec);
          closeMenu();
          showFeedback(`Jumped to ${formatSmpteTimecode(sec)}`);
        }}
        onInspectToken={handleSelectToken}
        onClose={closeMenu}
      />

      <ChaptersPanel
        open={activeMenu === 'chapters'}
        cues={parsedCues}
        quizQuestions={presentationFilm.quizQuestions}
        completedQuizIds={completedQuizIds}
        currentTimeSec={currentTimeSec}
        onSeek={(sec) => {
          handleSeek(sec);
          closeMenu();
          showFeedback(`Seek ${formatSmpteTimecode(sec)}`);
        }}
        onTriggerQuiz={(q) => {
          setActiveMenu('none');
          handleTriggerQuiz(q);
        }}
        onClose={closeMenu}
      />

      <FilmInfoPanel
        open={activeMenu === 'info'}
        film={stageFilm}
        coreStatus={coreStatus}
        engine={engine}
        videoInfo={videoInfo}
        onClose={closeMenu}
      />

      {/* Exclusive interrupt layers: word inspector & شناسنامه quiz */}
      <TokenInspectorCard
        selected={activeLayer === 'token-inspector' ? selectedToken : null}
        ambientColor={ambientColor}
        useBlur={resilience.shouldUseBlur}
        onAskAi={askAiAboutWord}
        onJumpToCue={(sec) => {
          handleSeek(sec);
          setSelectedToken(null);
          setActiveLayer('none');
          setIsPlaying(true);
          showFeedback(`Jumped to ${formatSmpteTimecode(sec)}`);
        }}
        onResume={dismissActiveLayer}
        onClose={dismissActiveLayer}
      />

      <IdentityQuizOverlay
        question={activeLayer === 'identity-quiz' ? activeQuizQuestion : null}
        identity={presentationFilm.identity}
        evaluation={quizEvaluation}
        ambientColor={ambientColor}
        useBlur={resilience.shouldUseBlur}
        hasNextQuestion={presentationFilm.quizQuestions.length > 1}
        onSelectAnswer={handleSelectQuizAnswer}
        onNextQuestion={handleNextQuizQuestion}
        onResume={dismissActiveLayer}
      />

      {/* Honest playback-engine error dialog */}
      {mediaError ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="glass-floating glass-enter w-full max-w-sm rounded-[22px] p-5">
            <h3 className="font-editorial text-xl font-semibold text-[#26282e]">
              {mediaError.title}
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#4a4e57]">
              {mediaError.detail}
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => openMenu('info')}
                className="glass-btn-secondary glass-focus min-h-[42px] flex-1 text-xs"
              >
                Playback Engine
              </button>
              <button
                type="button"
                onClick={() => setMediaError(null)}
                className="glass-btn-primary glass-focus min-h-[42px] flex-1 text-xs"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Subtle Non-Stealing Micro-Feedback Confirmation */}
      <MicroFeedbackBadge
        message={feedbackMessage}
        lowSpec={!resilience.shouldUseBlur}
      />

      {/* Hidden file inputs for Load Video / Load Subtitle */}
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleUploadLocalVideo(file);
          }
          e.target.value = '';
        }}
      />
      <input
        ref={subInputRef}
        type="file"
        accept=".srt,.vtt,text/vtt,text/plain"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleUploadLocalSubtitle(file);
          }
          e.target.value = '';
        }}
      />
    </main>
  );
}
