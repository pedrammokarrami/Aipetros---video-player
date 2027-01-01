import React, { useEffect, useMemo, useRef, useState } from 'react';
import type {
  AmbientColor,
  CinemaFilm,
  DeviceResilienceProfile,
  FramingPreset,
} from '../types/player';
import { computeFramingTransform } from '../utils/framingMath';
import { blendAmbientColor, sampleEdgeAmbientColor } from '../utils/ambientSampler';
import { describeVideoError } from '../utils/mediaCapabilities';

interface CinemaCanvasLayerProps {
  film: CinemaFilm;
  localVideoUrl: string | null;
  /** An embedded player (YouTube, Dailymotion, Archive) when the source is not a direct file. */
  embedUrl?: string | null;
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  playbackSpeed: number;
  volume: number;
  isMuted: boolean;
  framingPreset: FramingPreset;
  ambientGlowEnabled: boolean;
  ambientIntensity: number;
  /** A picture look (contrast/saturation), not an HDR pipeline. */
  cinemaLookEnabled: boolean;
  /** Position to seek to once the engine resolves the media, if any. */
  resumeAtSec?: number;
  /** 'fit' shows the complete picture (contain); 'fill' crops edges (cover). */
  aspectMode?: 'fit' | 'fill';
  resilience: DeviceResilienceProfile;
  onTimeUpdate: (timeSec: number) => void;
  onDurationResolved: (durationSec: number) => void;
  onAmbientColorChange: (color: AmbientColor) => void;
  onPlaybackEnded: () => void;
  /** Real audio tracks reported by the media element, where the browser exposes them. */
  onAudioTracksResolved?: (resolution: {
    supported: boolean;
    tracks: Array<{ id: number; label: string }>;
  }) => void;
  /** Decoded video dimensions, once metadata resolves. */
  onVideoInfoResolved?: (info: { width: number; height: number }) => void;
  /** The media engine reported an error for the active local file. */
  onMediaError?: (diagnosis: { title: string; detail: string }) => void;
  /** Autoplay was refused — the user must tap play. */
  onAutoplayBlocked?: () => void;
  /** Time from source selection to the first rendered frame, in ms. */
  onFirstFrame?: (elapsedMs: number) => void;
  /** Buffered range end of the active video, reported ~2×/s. */
  onBufferedReport?: (bufferedEndSec: number) => void;
  seekCommandRef: React.MutableRefObject<((targetSec: number) => void) | null>;
  /** Engine capabilities exposed to the app layer (audio tracks, PiP, snapshot). */
  trackControlsRef: React.MutableRefObject<TrackControls | null>;
}

interface AudioTrackLike {
  id?: number;
  label?: string;
  language?: string;
  enabled: boolean;
}

interface AudioTrackListLike {
  length: number;
  [index: number]: AudioTrackLike;
}

export interface RealAudioResolution {
  supported: boolean;
  tracks: Array<{ id: number; label: string }>;
}

/** Capabilities of the active media surface, set once metadata resolves. */
export interface TrackControls {
  audio: RealAudioResolution;
  selectAudioTrack: (id: number) => void;
  requestPip: () => Promise<void>;
  captureFrame: () => string | null;
}

/**
 * Decoupled Video + Procedural Cinema Canvas & Adaptive Ambient Glow Layer.
 * Isolated from React HUD/drawer re-renders via mutable refs so UI interactions never drop frames.
 */
export const CinemaCanvasLayer: React.FC<CinemaCanvasLayerProps> = ({
  film,
  localVideoUrl,
  embedUrl = null,
  isPlaying,
  currentTimeSec,
  durationSec,
  playbackSpeed,
  volume,
  isMuted,
  framingPreset,
  ambientGlowEnabled,
  ambientIntensity,
  cinemaLookEnabled,
  resumeAtSec = 0,
  aspectMode = 'fit',
  resilience,
  onTimeUpdate,
  onDurationResolved,
  onAmbientColorChange,
  onPlaybackEnded,
  onAudioTracksResolved,
  onVideoInfoResolved,
  onMediaError,
  onAutoplayBlocked,
  onFirstFrame,
  onBufferedReport,
  seekCommandRef,
  trackControlsRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scratchCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientBackdropRef = useRef<HTMLDivElement | null>(null);
  const posterImageRef = useRef<HTMLImageElement | null>(null);

  const [posterReady, setPosterReady] = useState(false);

  // Mutable refs keep the 60fps RAF loop completely decoupled from React renders
  const stateRef = useRef({
    isPlaying,
    playbackSpeed,
    cinemaLookEnabled,
    framingPreset,
    ambientGlowEnabled,
    ambientIntensity,
    resilience,
    durationSec,
    film,
    localVideoUrl,
  });
  stateRef.current = {
    isPlaying,
    playbackSpeed,
    cinemaLookEnabled,
    framingPreset,
    ambientGlowEnabled,
    ambientIntensity,
    resilience,
    durationSec,
    film,
    localVideoUrl,
  };

  // Real audio tracks reported by the media element (Safari exposes these).
  const audioInfoRef = useRef<RealAudioResolution>({ supported: false, tracks: [] });
  const audioTrackListRef = useRef<AudioTrackListLike | null>(null);
  // First-frame timing: when the active source was set, and which source has
  // already reported its first playing frame.
  const sourceSetAtRef = useRef(0);
  const firstFrameSourceRef = useRef<string | null>(null);
  const lastBufferedReportRef = useRef(0);

  const callbacksRef = useRef({
    onTimeUpdate,
    onDurationResolved,
    onAmbientColorChange,
    onPlaybackEnded,
    onAutoplayBlocked,
    onFirstFrame,
    onBufferedReport,
  });
  callbacksRef.current = {
    onTimeUpdate,
    onDurationResolved,
    onAmbientColorChange,
    onPlaybackEnded,
    onAutoplayBlocked,
    onFirstFrame,
    onBufferedReport,
  };

  // Engine capabilities for the app layer, refreshed every render so closures
  // stay current without resubscribing effects.
  const selectAudioTrack = (id: number) => {
    const list = audioTrackListRef.current;
    if (!list) {
      return;
    }
    for (let i = 0; i < list.length; i++) {
      const track = list[i];
      const trackId = typeof track.id === 'number' ? track.id : i;
      track.enabled = trackId === id;
    }
  };

  const requestPip = async () => {
    const video = videoRef.current;
    if (!video) {
      throw new Error('picture-in-picture needs a direct video');
    }
    const webkitVideo = video as HTMLVideoElement & {
      webkitSupportsPresentationMode?: (mode: string) => boolean;
      webkitSetPresentationMode?: (mode: string) => void;
    };
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
      return;
    }
    if (typeof video.requestPictureInPicture === 'function') {
      await video.requestPictureInPicture();
      return;
    }
    if (
      typeof webkitVideo.webkitSupportsPresentationMode === 'function' &&
      webkitVideo.webkitSupportsPresentationMode('picture-in-picture') &&
      typeof webkitVideo.webkitSetPresentationMode === 'function'
    ) {
      webkitVideo.webkitSetPresentationMode('picture-in-picture');
      return;
    }
    throw new Error('picture-in-picture is not supported here');
  };

  const captureFrame = () => {
    const video = videoRef.current;
    if (stateRef.current.localVideoUrl && video && video.videoWidth > 0) {
      const capture = document.createElement('canvas');
      capture.width = video.videoWidth;
      capture.height = video.videoHeight;
      capture.getContext('2d')?.drawImage(video, 0, 0);
      return capture.toDataURL('image/png');
    }
    const canvas = canvasRef.current;
    if (canvas && canvas.width > 0) {
      return canvas.toDataURL('image/png');
    }
    return null;
  };

  trackControlsRef.current = {
    audio: audioInfoRef.current,
    selectAudioTrack,
    requestPip,
    captureFrame,
  };

  const internalTimeRef = useRef(currentTimeSec);
  // Latest resume position, readable inside long-lived effects without
  // re-subscribing them.
  const resumeAtRef = useRef(resumeAtSec);
  resumeAtRef.current = resumeAtSec;
  // Marks which source has already had its resume seek applied, so a new
  // local file starts from zero while a resumed one starts where it stopped.
  const videoResumeAppliedRef = useRef<string | null>(null);
  const ambientColorRef = useRef<AmbientColor>({
    r: film.basePalette.r,
    g: film.basePalette.g,
    b: film.basePalette.b,
  });

  // Expose imperative seek without forcing canvas remount
  useEffect(() => {
    seekCommandRef.current = (targetSec: number) => {
      const clamped = Math.max(0, Math.min(targetSec, stateRef.current.durationSec));
      internalTimeRef.current = clamped;
      if (stateRef.current.localVideoUrl && videoRef.current) {
        videoRef.current.currentTime = clamped;
      }
      callbacksRef.current.onTimeUpdate(clamped);
    };
  }, [seekCommandRef]);

  // Preload film poster plate for procedural cinema renderer
  useEffect(() => {
    setPosterReady(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      posterImageRef.current = img;
      setPosterReady(true);
    };
    img.src = film.posterUrl;
    ambientColorRef.current = {
      r: film.basePalette.r,
      g: film.basePalette.g,
      b: film.basePalette.b,
    };
    // Start the procedural clock at the resume point instead of resetting it
    // to zero whenever the poster plate changes.
    internalTimeRef.current = resumeAtRef.current;
  }, [film]);

  // Synchronize HTML5 <video> element when playing a local file
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !localVideoUrl) {
      return;
    }
    video.playbackRate = playbackSpeed;
    video.volume = volume;
    video.muted = isMuted;
  }, [localVideoUrl, playbackSpeed, volume, isMuted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !localVideoUrl) {
      return;
    }
    if (isPlaying) {
      void video.play().catch(() => {
        // Autoplay was refused — surface it instead of silently pausing.
        onAutoplayBlocked?.();
      });
    } else {
      video.pause();
    }
  }, [localVideoUrl, isPlaying, onAutoplayBlocked]);

  // Record when a new source is set, for first-frame timing.
  useEffect(() => {
    sourceSetAtRef.current = performance.now();
    firstFrameSourceRef.current = null;
  }, [localVideoUrl]);

  // Single long-lived RAF loop mounted once; never tears down on UI state changes
  useEffect(() => {
    if (!scratchCanvasRef.current) {
      scratchCanvasRef.current = document.createElement('canvas');
    }

    let rafId = 0;
    let lastTimestamp = performance.now();
    let lastHudEmitTime = 0;
    let lastSampleTime = 0;
    let lastAmbientEmitTime = 0;

    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 0.173) % 1,
      y: (i * 0.319) % 1,
      speed: 0.04 + ((i * 19) % 10) * 0.008,
      size: 0.8 + (i % 3) * 0.55,
      alpha: 0.12 + (i % 5) * 0.05,
    }));

    const drawProceduralCinemaFrame = (now: number, elapsedSec: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }

      const dpr = stateRef.current.resilience.isLowSpecHardware
        ? 1
        : Math.min(window.devicePixelRatio || 1, 1.5);
      const targetW = Math.max(640, Math.floor(canvas.clientWidth * dpr));
      const targetH = Math.max(360, Math.floor(canvas.clientHeight * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = canvas.width;
      const h = canvas.height;
      const activeFilm = stateRef.current.film;
      const img = posterImageRef.current;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#060608';
      ctx.fillRect(0, 0, w, h);

      if (img && img.complete && img.naturalWidth > 0) {
        const imgAspect = img.naturalWidth / img.naturalHeight;
        const canvasAspect = w / h;
        let drawW = w;
        let drawH = h;
        let offsetX = 0;
        let offsetY = 0;

        if (canvasAspect > imgAspect) {
          drawW = w;
          drawH = w / imgAspect;
          offsetY = (h - drawH) * 0.5;
        } else {
          drawH = h;
          drawW = h * imgAspect;
          offsetX = (w - drawW) * 0.5;
        }

        // Subtle organic breath / optical drift inside frame
        const breath = stateRef.current.resilience.prefersReducedMotion
          ? 1
          : 1.02 + Math.sin(elapsedSec * 0.18) * 0.008;
        const driftX = stateRef.current.resilience.prefersReducedMotion
          ? 0
          : Math.sin(elapsedSec * 0.14) * (w * 0.006);
        const driftY = stateRef.current.resilience.prefersReducedMotion
          ? 0
          : Math.cos(elapsedSec * 0.11) * (h * 0.004);

        ctx.save();
        ctx.translate(w / 2 + driftX, h / 2 + driftY);
        ctx.scale(breath, breath);
        ctx.translate(-w / 2, -h / 2);

        if (stateRef.current.cinemaLookEnabled) {
          ctx.filter = 'contrast(1.06) saturate(1.08) brightness(1.02)';
        } else {
          ctx.filter = 'contrast(0.96) saturate(0.90) brightness(0.96)';
        }

        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        ctx.restore();
        ctx.filter = 'none';
      }

      // Film-specific subtle atmospheric overlay (rain / dust / mist shimmer)
      if (!stateRef.current.resilience.prefersReducedMotion) {
        ctx.save();
        if (activeFilm.id === 'tehran-nocturne') {
          ctx.strokeStyle = 'rgba(205, 222, 244, 0.13)';
          ctx.lineWidth = Math.max(1, w * 0.0008);
          for (const p of particles) {
            const px = ((p.x + elapsedSec * 0.012) % 1) * w;
            const py = ((p.y + elapsedSec * p.speed * 3.8) % 1) * h;
            ctx.globalAlpha = p.alpha * 0.7;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(px - 3, py + 18 * p.size);
            ctx.stroke();
          }
        } else if (activeFilm.id === 'kyoto-glassworks') {
          for (const p of particles) {
            const px = ((p.x + Math.sin(elapsedSec * 0.25 + p.y * 8) * 0.02) % 1) * w;
            const py = ((p.y - elapsedSec * p.speed * 0.25 + 10) % 1) * h;
            ctx.globalAlpha = p.alpha * 0.8;
            ctx.fillStyle = `rgba(${activeFilm.basePalette.accentR}, ${activeFilm.basePalette.accentG}, ${activeFilm.basePalette.accentB}, 0.75)`;
            ctx.beginPath();
            ctx.arc(px, py, p.size * 1.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // Meridian Drift: soft coastal mist drift
          const mistGrad = ctx.createLinearGradient(0, h * 0.4, w, h * 0.85);
          const shift = (Math.sin(elapsedSec * 0.2) + 1) * 0.04;
          mistGrad.addColorStop(0, `rgba(180, 200, 224, ${0.02 + shift})`);
          mistGrad.addColorStop(0.5, `rgba(210, 222, 238, ${0.06 + shift})`);
          mistGrad.addColorStop(1, 'rgba(180, 200, 224, 0.01)');
          ctx.fillStyle = mistGrad;
          ctx.fillRect(0, h * 0.35, w, h * 0.55);
        }
        ctx.restore();
      }

      // Subtle cinema edge vignette (keeps center completely unobstructed)
      const vignette = ctx.createRadialGradient(
        w * 0.5,
        h * 0.48,
        w * 0.24,
        w * 0.5,
        h * 0.5,
        w * 0.74,
      );
      vignette.addColorStop(0, 'rgba(6, 6, 8, 0)');
      vignette.addColorStop(1, 'rgba(6, 6, 8, 0.42)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, w, h);

      // Update CSS transform on smooth-pan mode smoothly without React state churn
      if (stateRef.current.framingPreset === 'smooth-pan') {
        const tf = computeFramingTransform(
          'smooth-pan',
          activeFilm.focalPoint,
          elapsedSec,
          stateRef.current.resilience,
        );
        canvas.style.transform = `scale(${tf.scale}) translate3d(${tf.translateXPercent}%, ${tf.translateYPercent}%, 0)`;
      }

      // Suppress unused param lint
      void now;
    };

    const tick = (now: number) => {
      const dtSec = Math.min(0.1, (now - lastTimestamp) / 1000);
      lastTimestamp = now;

      const s = stateRef.current;

      if (!s.localVideoUrl) {
        if (s.isPlaying) {
          const next = internalTimeRef.current + dtSec * s.playbackSpeed;
          if (next >= s.durationSec) {
            internalTimeRef.current = s.durationSec;
            callbacksRef.current.onTimeUpdate(s.durationSec);
            callbacksRef.current.onPlaybackEnded();
          } else {
            internalTimeRef.current = next;
          }
        }
        drawProceduralCinemaFrame(now, internalTimeRef.current);

        if (now - lastHudEmitTime >= 110) {
          lastHudEmitTime = now;
          callbacksRef.current.onTimeUpdate(internalTimeRef.current);
        }
      } else if (videoRef.current) {
        internalTimeRef.current = videoRef.current.currentTime;
        if (now - lastHudEmitTime >= 110) {
          lastHudEmitTime = now;
          callbacksRef.current.onTimeUpdate(videoRef.current.currentTime);
        }
        // Buffered range for the timeline's buffer indicator (~2×/s).
        if (now - lastBufferedReportRef.current >= 500) {
          lastBufferedReportRef.current = now;
          const buffered = videoRef.current.buffered;
          if (buffered.length > 0) {
            callbacksRef.current.onBufferedReport?.(buffered.end(buffered.length - 1));
          }
        }
      }

      // Throttled ambient edge sampler (~5 Hz) — only while actually playing,
      // so paused and background states cost nothing.
      if (
        s.isPlaying &&
        s.ambientGlowEnabled &&
        s.resilience.shouldSampleAmbient &&
        now - lastSampleTime >= 200
      ) {
        lastSampleTime = now;
        const source = s.localVideoUrl ? videoRef.current : canvasRef.current;
        if (source && scratchCanvasRef.current) {
          const sampled = sampleEdgeAmbientColor(source, scratchCanvasRef.current);
          if (sampled) {
            const blended = blendAmbientColor(ambientColorRef.current, sampled, 0.25);
            ambientColorRef.current = blended;

            if (ambientBackdropRef.current) {
              const alpha = Math.min(0.42, (s.ambientIntensity / 100) * 0.36);
              ambientBackdropRef.current.style.background = `radial-gradient(ellipse 85% 70% at 50% 45%, rgba(${blended.r}, ${blended.g}, ${blended.b}, ${alpha}) 0%, rgba(6, 6, 8, 0.94) 80%)`;
            }

            if (now - lastAmbientEmitTime >= 500) {
              lastAmbientEmitTime = now;
              callbacksRef.current.onAmbientColorChange(blended);
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [posterReady]);

  // Declarative framing transform for static presets ('off' | 'wide' | 'subject')
  const staticFramingStyle = useMemo(() => {
    const tf = computeFramingTransform(
      framingPreset,
      film.focalPoint,
      currentTimeSec,
      resilience,
    );
    return {
      transform: `scale(${tf.scale}) translate3d(${tf.translateXPercent}%, ${tf.translateYPercent}%, 0)`,
      transition:
        framingPreset === 'smooth-pan'
          ? 'transform 240ms linear'
          : 'transform 800ms cubic-bezier(0.16, 1, 0.3, 1)',
    };
  }, [framingPreset, film.focalPoint, resilience, currentTimeSec]);

  const activeAlpha = ambientGlowEnabled
    ? Math.min(0.42, (ambientIntensity / 100) * 0.36)
    : 0;

  return (
    <div
      className="absolute inset-0 overflow-hidden bg-[#060608]"
      data-testid="cinema-stage"
      data-framing={framingPreset}
      data-ambient={ambientGlowEnabled ? 'on' : 'off'}
    >
      {/* Adaptive Edge Ambient Glow Backdrop */}
      <div
        ref={ambientBackdropRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-500"
        style={{
          opacity: ambientGlowEnabled ? 1 : 0,
          background: `radial-gradient(ellipse 85% 70% at 50% 45%, rgba(${film.basePalette.r}, ${film.basePalette.g}, ${film.basePalette.b}, ${activeAlpha}) 0%, rgba(6, 6, 8, 0.96) 80%)`,
        }}
      />

      {/* Full-bleed Video / Embedded / Procedural Cinema Frame */}
      <div className="relative h-full w-full overflow-hidden">
        {embedUrl ? (
          <iframe
            src={embedUrl}
            title="Cinema player"
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0 bg-[#060608]"
          />
        ) : localVideoUrl ? (
          <video
            ref={videoRef}
            src={localVideoUrl}
            playsInline
            className={`h-full w-full will-change-transform ${
              aspectMode === 'fit' ? 'object-contain' : 'object-cover'
            }`}
            style={{
              ...staticFramingStyle,
              filter: cinemaLookEnabled
                ? 'contrast(1.06) saturate(1.08)'
                : 'contrast(0.96) saturate(0.92)',
            }}
            onLoadedMetadata={(e) => {
              const el = e.currentTarget;
              const dur = el.duration;
              if (Number.isFinite(dur) && dur > 0) {
                onDurationResolved(dur);
              }
              if (el.videoWidth > 0 && el.videoHeight > 0) {
                onVideoInfoResolved?.({ width: el.videoWidth, height: el.videoHeight });
              }
              // Real audio tracks, where the browser exposes the list.
              const list = (el as HTMLVideoElement & { audioTracks?: AudioTrackListLike })
                .audioTracks ?? null;
              if (list && list.length > 0) {
                const tracks: Array<{ id: number; label: string }> = [];
                for (let i = 0; i < list.length; i++) {
                  const track = list[i];
                  tracks.push({
                    id: typeof track.id === 'number' ? track.id : i,
                    label:
                      track.label || track.language || `Track ${i + 1}`,
                  });
                }
                audioInfoRef.current = { supported: true, tracks };
                audioTrackListRef.current = list;
              } else {
                audioInfoRef.current = { supported: false, tracks: [] };
                audioTrackListRef.current = null;
              }
              onAudioTracksResolved?.(audioInfoRef.current);
              // Resume exactly once per source, after the engine reports real
              // duration — before this, the element is still at zero and a
              // premature write could erase the saved position.
              const src = stateRef.current.localVideoUrl;
              if (src && videoResumeAppliedRef.current !== src) {
                videoResumeAppliedRef.current = src;
                const target = resumeAtRef.current;
                if (
                  target > 0.5 &&
                  Number.isFinite(dur) &&
                  target < dur - 0.5
                ) {
                  el.currentTime = target;
                }
              }
            }}
            onEnded={onPlaybackEnded}
            onPlaying={(e) => {
              // First rendered frame for this source → report the latency.
              const src = stateRef.current.localVideoUrl;
              if (src && firstFrameSourceRef.current !== src) {
                firstFrameSourceRef.current = src;
                onFirstFrame?.(Math.max(0, performance.now() - sourceSetAtRef.current));
              }
            }}
            onError={(e) => {
              const code = e.currentTarget.error?.code ?? null;
              onMediaError?.(describeVideoError(code));
            }}
          />
        ) : (
          <canvas
            ref={canvasRef}
            data-testid="cinema-canvas"
            className="block h-full w-full will-change-transform"
            style={framingPreset === 'smooth-pan' ? undefined : staticFramingStyle}
          />
        )}

        {/* Measured subtle edge scrims only at top & bottom borders so center frame stays untouched */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/55 via-black/15 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/80 via-black/35 to-transparent"
        />
      </div>
    </div>
  );
};
