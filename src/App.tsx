/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize2, Minimize2, X } from 'lucide-react';
import { DEMO_CINEMA_FILMS } from './data/demoCinema';
import type {
  ActiveControlLayer,
  AmbientColor,
  CinemaFilm,
  DrawerTab,
  FilmIdentityCard,
  FramingPreset,
  IdentityQuestion,
  SelectedTokenState,
  SubtitleCue,
  SubtitleToken,
} from './types/player';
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
import { CinemaCanvasLayer } from './components/CinemaCanvasLayer';
import { InteractiveSubtitleBar } from './components/InteractiveSubtitleBar';
import { MinimalTimelineBar } from './components/MinimalTimelineBar';
import {
  RadialOrbitMenu,
  type RadialActionId,
} from './components/RadialOrbitMenu';
import { SpatialDrawer } from './components/SpatialDrawer';
import { ChaptersSeekPanel } from './components/ChaptersSeekPanel';
import { TokenInspectorCard } from './components/TokenInspectorCard';
import { IdentityQuizOverlay } from './components/IdentityQuizOverlay';
import { MicroFeedbackBadge } from './components/MicroFeedbackBadge';
import { cuesToSrt, leavePlayer, readHandoff, savePosition } from './utils/handoff';
import { GlassIconButton } from './components/glass/Glass';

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

export default function App() {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const seekCommandRef = useRef<((targetSec: number) => void) | null>(null);
  const previousTimeRef = useRef(0);
  const lastSavedSecondRef = useRef(-1);
  const timelineTimerRef = useRef<number | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);
  const fullscreenControlsTimerRef = useRef<number | null>(null);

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
  // Fullscreen cinema mode: every control fades away after 3 seconds of
  // stillness; a tap on the picture brings them back for 3 seconds.
  const [fullscreenControlsVisible, setFullscreenControlsVisible] = useState(true);

  // Auto-hidden ultra-thin timeline state (hidden by default during idle playback)
  const [timelineRevealed, setTimelineRevealed] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [edgeHovering, setEdgeHovering] = useState(false);

  // Smart player capabilities
  const [framingPreset, setFramingPreset] = useState<FramingPreset>('off');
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

  // Exclusive control layer architecture: only one control layer active at any time
  const [activeLayer, setActiveLayer] = useState<ActiveControlLayer>('none');
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('framing');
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

  const revealTimelineBriefly = useCallback(() => {
    setTimelineRevealed(true);
    if (timelineTimerRef.current !== null) {
      window.clearTimeout(timelineTimerRef.current);
    }
    timelineTimerRef.current = window.setTimeout(() => {
      setTimelineRevealed(false);
    }, 2400);
  }, []);

  // Detect OS reduced-motion preference & hardware concurrency
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resilience = useMemo(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return getDeviceResilienceProfile({
      prefersReducedMotion,
      userLowSpecOverride: lowSpecOverride,
      hardwareConcurrency: navigator.hardwareConcurrency,
      deviceMemoryGb: nav.deviceMemory,
    });
  }, [prefersReducedMotion, lowSpecOverride]);

  // Parse active SRT/VTT subtitle cues cleanly
  const parsedCues = useMemo(() => {
    if (customSubtitleRaw) {
      return parseSubtitles(customSubtitleRaw, presentationFilm.annotations);
    }
    const track =
      presentationFilm.subtitleTracks.find((t) => t.id === activeSubtitleTrackId) ??
      presentationFilm.subtitleTracks[0];
    if (!track) {
      return [];
    }
    return parseSubtitles(track.rawContent, presentationFilm.annotations);
  }, [presentationFilm, activeSubtitleTrackId, customSubtitleRaw]);

  const activeCue = useMemo(
    () => findActiveCue(parsedCues, currentTimeSec),
    [parsedCues, currentTimeSec],
  );

  useEffect(() => {
    return () => {
      if (timelineTimerRef.current !== null) {
        window.clearTimeout(timelineTimerRef.current);
      }
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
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

  // Layer switching helpers enforcing strict single-active-layer rule
  const openDrawer = useCallback((tab: DrawerTab) => {
    setSelectedToken(null);
    setActiveQuizQuestion(null);
    setQuizEvaluation(null);
    setDrawerTab(tab);
    setActiveLayer('drawer');
  }, []);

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

  // Playback clock updates & automatic mid-playback شناسنامه Check cue trigger
  const handleTimeUpdate = useCallback(
    (nextTimeSec: number) => {
      const prevTimeSec = previousTimeRef.current;
      previousTimeRef.current = nextTimeSec;
      setCurrentTimeSec(nextTimeSec);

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

      if (!external && activeLayer === 'none' && isPlaying) {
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
      presentationFilm.quizQuestions,
      activeLayer,
      completedQuizIds,
      isPlaying,
      external,
      activeHandoffSrc,
      durationSec,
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

  // Fullscreen cinema mode: controls wake on any input and fade away after
  // three quiet seconds so only the film remains.
  const wakeFullscreenControls = useCallback(() => {
    setFullscreenControlsVisible(true);
    if (fullscreenControlsTimerRef.current !== null) {
      window.clearTimeout(fullscreenControlsTimerRef.current);
    }
    fullscreenControlsTimerRef.current = window.setTimeout(() => {
      setFullscreenControlsVisible(false);
    }, 3000);
  }, []);

  const handleStepSeek = useCallback(
    (deltaSec: number) => {
      handleSeek(currentTimeSec + deltaSec);
      revealTimelineBriefly();
      showFeedback(deltaSec > 0 ? `+${deltaSec}s` : `${deltaSec}s`);
    },
    [currentTimeSec, handleSeek, revealTimelineBriefly, showFeedback],
  );

  const handleStageTap = useCallback(() => {
    // In fullscreen with controls hidden, a tap first brings the controls
    // back for 3 seconds instead of pausing the film.
    if (isFullscreen && !fullscreenControlsVisible) {
      wakeFullscreenControls();
      return;
    }
    setIsPlaying((prev) => {
      const next = !prev;
      showFeedback(next ? 'Playing' : 'Paused');
      return next;
    });
    revealTimelineBriefly();
    if (isFullscreen) {
      wakeFullscreenControls();
    }
  }, [
    isFullscreen,
    fullscreenControlsVisible,
    revealTimelineBriefly,
    showFeedback,
    wakeFullscreenControls,
  ]);

  const handleToggleFullscreenOrClean = useCallback(async () => {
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

  // Fullscreen cinema mode: keep listeners in sync with fullscreen state.
  useEffect(() => {
    if (!isFullscreen) {
      setFullscreenControlsVisible(true);
      if (fullscreenControlsTimerRef.current !== null) {
        window.clearTimeout(fullscreenControlsTimerRef.current);
        fullscreenControlsTimerRef.current = null;
      }
      return;
    }
    wakeFullscreenControls();
    const onActivity = () => wakeFullscreenControls();
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('pointermove', onActivity);
    window.addEventListener('keydown', onActivity);
    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('pointermove', onActivity);
      window.removeEventListener('keydown', onActivity);
      if (fullscreenControlsTimerRef.current !== null) {
        window.clearTimeout(fullscreenControlsTimerRef.current);
        fullscreenControlsTimerRef.current = null;
      }
    };
  }, [isFullscreen, wakeFullscreenControls]);

  // Wire the 6 Radial Arc actions cleanly
  const handleSelectRadialAction = useCallback(
    (action: RadialActionId) => {
      if (action === 'identity') {
        handleTriggerQuiz();
        return;
      }
      if (action === 'studio') {
        openDrawer('framing');
        return;
      }
      if (action === 'subtitles') {
        openDrawer('subtitles');
        return;
      }
      if (action === 'audio') {
        openDrawer('tracks');
        return;
      }
      if (action === 'chapters') {
        setSelectedToken(null);
        setActiveQuizQuestion(null);
        setActiveLayer('chapters');
        return;
      }
      if (action === 'fullscreen') {
        setActiveLayer('none');
        void handleToggleFullscreenOrClean();
      }
    },
    [handleToggleFullscreenOrClean, handleTriggerQuiz, openDrawer],
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          dismissActiveLayer();
        }
        return;
      }

      if (e.key === 'Escape') {
        if (activeLayer !== 'none') {
          e.preventDefault();
          dismissActiveLayer();
        }
        return;
      }

      if (activeLayer === 'identity-quiz') {
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        handleStageTap();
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
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeLayer, dismissActiveLayer, handleStageTap, handleStepSeek, showFeedback]);

  const handleSelectFilm = useCallback(
    (filmId: string) => {
      const next = DEMO_CINEMA_FILMS.find((f) => f.id === filmId);
      if (!next) {
        return;
      }
      if (localVideoUrl) {
        URL.revokeObjectURL(localVideoUrl);
        setLocalVideoUrl(null);
        setLocalVideoName(null);
      }
      setCustomSubtitleRaw(null);
      setActiveFilmId(next.id);
      setActiveAudioTrackId(next.audioTracks[0]?.id ?? '');
      setActiveSubtitleTrackId(next.subtitleTracks[0]?.id ?? '');
      setDurationSec(next.identity.runtimeSec);
      previousTimeRef.current = 0;
      setCurrentTimeSec(0);
      seekCommandRef.current?.(0);
      setCompletedQuizIds(new Set());
      setAmbientColor({
        r: next.basePalette.r,
        g: next.basePalette.g,
        b: next.basePalette.b,
      });
      setIsPlaying(true);
      showFeedback(`Loaded ${next.identity.title}`);
    },
    [localVideoUrl, showFeedback],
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

  const handleUploadLocalVideo = useCallback(
    (file: File) => {
      if (localVideoUrl) {
        URL.revokeObjectURL(localVideoUrl);
      }
      const url = URL.createObjectURL(file);
      // A fresh session: nothing from the demo reel or a previous film carries
      // over into the user's own media.
      setLocalVideoUrl(url);
      setLocalVideoName(file.name);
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
      setAmbientColor({ r: NEUTRAL_PALETTE.r, g: NEUTRAL_PALETTE.g, b: NEUTRAL_PALETTE.b });
      setIsPlaying(true);
      // Duration and play state are confirmed by the engine via metadata
      // events, so nothing is announced as playing before it plays.
      showFeedback(`Loading ${file.name}`);
    },
    [localVideoUrl, showFeedback],
  );

  const handleUploadLocalSubtitle = useCallback(
    async (file: File) => {
      const text = await file.text();
      setCustomSubtitleRaw(text);
      setSubtitlesEnabled(true);
      showFeedback(`Loaded ${file.name}`);
    },
    [showFeedback],
  );

  const sidePanelOpen = activeLayer === 'drawer' || activeLayer === 'chapters';
  const showTimeline = timelineRevealed || isScrubbing || edgeHovering;
  // In fullscreen cinema mode everything but the film disappears after 3s.
  const fullscreenControlsHidden = isFullscreen && !fullscreenControlsVisible;

  return (
    <main
      ref={stageContainerRef}
      className="relative h-screen w-screen overflow-hidden bg-[#060608] select-none"
      data-active-layer={activeLayer}
      data-playing={isPlaying ? 'true' : 'false'}
      data-clean-dimmed={cleanModeDimmed ? 'true' : 'false'}
    >
      {/* Layer 0: Decoupled 100% Full-Bleed Cinema Canvas (Zero top bar, zero bottom bar) */}
      <CinemaCanvasLayer
        film={presentationFilm}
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
        onPlaybackEnded={() => {
          handleSeek(0);
          setIsPlaying(true);
        }}
        seekCommandRef={seekCommandRef}
      />

      {/* Close the player and return where it was opened from (icon only) */}
      {!fullscreenControlsHidden ? (
        <button
          type="button"
          onClick={leavePlayer}
          aria-label="Close player"
          className="glass-liquid glass-focus glass-enter fixed left-3 top-3 z-40 flex h-11 w-11 items-center justify-center rounded-full text-[#F5F4F0] transition active:scale-95"
          style={{ top: 'max(12px, env(safe-area-inset-top))', left: 'max(12px, env(safe-area-inset-left))' }}
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      ) : null}

      {/* Fullscreen toggle — floating in the top-right corner (enter / exit) */}
      {!fullscreenControlsHidden ? (
        <GlassIconButton
          label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          onClick={() => {
            setActiveLayer('none');
            void handleToggleFullscreenOrClean();
          }}
          className="glass-enter fixed right-3 top-3 rounded-full!"
        >
          {isFullscreen ? (
            <Minimize2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Maximize2 className="h-4 w-4" aria-hidden="true" />
          )}
        </GlassIconButton>
      ) : null}

      {/* Tap-stage to play/pause & briefly reveal ultra-thin playhead */}
      {activeLayer === 'none' && !embedUrl ? (
        <button
          type="button"
          aria-label={isPlaying ? 'Pause playback on canvas' : 'Resume playback on canvas'}
          onClick={handleStageTap}
          className="absolute inset-0 z-10 cursor-pointer bg-transparent focus:outline-none"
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
      />

      {/* Ultra-Thin Auto-Hidden Edge Timeline (hidden during idle playback) */}
      <MinimalTimelineBar
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        visible={showTimeline && activeLayer === 'none' && !fullscreenControlsHidden}
        drawerOpen={sidePanelOpen}
        onSeek={(sec) => {
          handleSeek(sec);
          revealTimelineBriefly();
        }}
        onScrubStart={() => setIsScrubbing(true)}
        onScrubEnd={() => {
          setIsScrubbing(false);
          revealTimelineBriefly();
        }}
        onEdgeHover={setEdgeHovering}
      />

      {/* Single Floating Glassmorphic FAB + Radial/Orbital 6-Node Menu */}
      {!fullscreenControlsHidden && (activeLayer === 'none' || activeLayer === 'radial') ? (
        <RadialOrbitMenu
          isOpen={activeLayer === 'radial'}
          isCleanDimmed={cleanModeDimmed}
          isFullscreen={isFullscreen}
          ambientColor={ambientColor}
          useBlur={resilience.shouldUseBlur}
          reducedMotion={resilience.prefersReducedMotion}
          onToggle={() =>
            setActiveLayer((cur) => (cur === 'radial' ? 'none' : 'radial'))
          }
          onClose={() => setActiveLayer('none')}
          onSelectAction={handleSelectRadialAction}
        />
      ) : null}

      {/* Exclusive Active Tool Layer: Docked Spatial Studio / Subtitles / Tracks / Identity Drawer */}
      <SpatialDrawer
        isOpen={activeLayer === 'drawer'}
        activeTab={drawerTab}
        films={DEMO_CINEMA_FILMS}
        activeFilm={presentationFilm}
        isDemoReel={!localVideoUrl && !embedUrl}
        localVideoName={localVideoName}
        cues={parsedCues}
        currentTimeSec={currentTimeSec}
        framingPreset={framingPreset}
        ambientGlowEnabled={ambientGlowEnabled}
        ambientIntensity={ambientIntensity}
        ambientColor={ambientColor}
        cinemaLookEnabled={cinemaLookEnabled}
        lowSpecOverride={lowSpecOverride}
        resilience={resilience}
        playbackSpeed={playbackSpeed}
        subtitlesEnabled={subtitlesEnabled}
        activeAudioTrackId={activeAudioTrackId}
        activeSubtitleTrackId={activeSubtitleTrackId}
        completedQuizIds={completedQuizIds}
        onSelectTab={setDrawerTab}
        onClose={dismissActiveLayer}
        onSelectFilm={handleSelectFilm}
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
        onAmbientIntensityChange={setAmbientIntensity}
        onToggleCinemaLook={() => {
          setCinemaLookEnabled((prev) => {
            showFeedback(!prev ? 'Cinema Look On' : 'Cinema Look Off');
            return !prev;
          });
        }}
        onToggleLowSpec={() => {
          setLowSpecOverride((prev) => {
            showFeedback(!prev ? 'Low-Spec Eco Mode On' : 'Auto Hardware Mode');
            return !prev;
          });
        }}
        onToggleSubtitles={() => {
          setSubtitlesEnabled((prev) => {
            showFeedback(!prev ? 'Subtitles Visible' : 'Subtitles Hidden');
            return !prev;
          });
        }}
        onSelectSpeed={(speed) => {
          setPlaybackSpeed(speed);
          showFeedback(`Speed · ${speed}x`);
        }}
        onSelectAudioTrack={(trackId) => {
          setActiveAudioTrackId(trackId);
          const found = presentationFilm.audioTracks.find((t) => t.id === trackId);
          if (found) {
            showFeedback(`Audio · ${found.label}`);
          }
        }}
        onSelectSubtitleTrack={(trackId) => {
          setCustomSubtitleRaw(null);
          setActiveSubtitleTrackId(trackId);
          setSubtitlesEnabled(true);
          const found = presentationFilm.subtitleTracks.find(
            (t) => t.id === trackId,
          );
          if (found) {
            showFeedback(`Subtitles · ${found.label}`);
          }
        }}
        onJumpToTime={(sec) => {
          handleSeek(sec);
          showFeedback(`Jumped to ${formatSmpteTimecode(sec)}`);
        }}
        onInspectToken={handleSelectToken}
        onTriggerManualQuiz={handleTriggerQuiz}
        onUploadLocalVideo={handleUploadLocalVideo}
        onUploadLocalSubtitle={handleUploadLocalSubtitle}
        onApplyCustomSubtitleText={(raw) => {
          setCustomSubtitleRaw(raw);
          setSubtitlesEnabled(true);
          showFeedback('Applied custom SRT/VTT track');
        }}
        onClearLocalMedia={() => {
          if (localVideoUrl) {
            URL.revokeObjectURL(localVideoUrl);
          }
          setLocalVideoUrl(null);
          setLocalVideoName(null);
          setCustomSubtitleRaw(null);
          setDurationSec(activeFilm.identity.runtimeSec);
          lastSavedSecondRef.current = -1;
          resumeBaselineRef.current = 0;
          setCompletedQuizIds(new Set());
          setActiveAudioTrackId(activeFilm.audioTracks[0]?.id ?? '');
          setActiveSubtitleTrackId(activeFilm.subtitleTracks[0]?.id ?? '');
          setAmbientColor({
            r: activeFilm.basePalette.r,
            g: activeFilm.basePalette.g,
            b: activeFilm.basePalette.b,
          });
          handleSeek(0);
          showFeedback(`Restored ${activeFilm.identity.title}`);
        }}
      />

      {/* Exclusive Active Tool Layer: Chapters & Seek Docked Panel */}
      <ChaptersSeekPanel
        isOpen={activeLayer === 'chapters'}
        filmTitle={localVideoName ?? presentationFilm.identity.title}
        isPlaying={isPlaying}
        currentTimeSec={currentTimeSec}
        durationSec={durationSec}
        volume={volume}
        isMuted={isMuted}
        cues={parsedCues}
        quizQuestions={presentationFilm.quizQuestions}
        ambientColor={ambientColor}
        useBlur={resilience.shouldUseBlur}
        onTogglePlay={() =>
          setIsPlaying((p) => {
            showFeedback(!p ? 'Playing' : 'Paused');
            return !p;
          })
        }
        onStepSeek={handleStepSeek}
        onSeek={(sec) => {
          handleSeek(sec);
          showFeedback(`Seek ${formatSmpteTimecode(sec)}`);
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
        onTriggerQuiz={(q) => handleTriggerQuiz(q)}
        onClose={dismissActiveLayer}
      />

      {/* Exclusive Active Tool Layer: Interactive Word/Phrase Inspector */}
      <TokenInspectorCard
        selected={activeLayer === 'token-inspector' ? selectedToken : null}
        ambientColor={ambientColor}
        useBlur={resilience.shouldUseBlur}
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

      {/* Exclusive Active Tool Layer: Mid-Playback شناسنامه Identity Quiz */}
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

      {/* Subtle Non-Stealing Micro-Feedback Confirmation */}
      <MicroFeedbackBadge
        message={feedbackMessage}
        lowSpec={!resilience.shouldUseBlur}
      />
    </main>
  );
}
