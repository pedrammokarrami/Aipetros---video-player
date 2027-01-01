import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseTimestampToSeconds,
  parseSubtitles,
  findActiveCue,
} from './subtitleParser';
import {
  computeFramingTransform,
  formatSmpteTimecode,
  getDeviceResilienceProfile,
} from './framingMath';
import { findTriggeredQuizCue, evaluateQuizAnswer } from './quizEngine';
import { blendAmbientColor } from './ambientSampler';
import { computeOrbitalArcPositions } from './radialMath';
import type { IdentityQuestion, TokenAnnotation } from '../types/player';

test('parseTimestampToSeconds handles SRT commas and WebVTT dots', () => {
  assert.equal(parseTimestampToSeconds('00:01:12,500'), 72.5);
  assert.equal(parseTimestampToSeconds('00:00:04.250'), 4.25);
  assert.equal(parseTimestampToSeconds('02:05.500'), 125.5);
  assert.equal(parseTimestampToSeconds('invalid'), null);
});

test('parseSubtitles parses SRT & WebVTT into clickable annotated tokens', () => {
  const sampleSrt = `1
00:00:02,000 --> 00:00:06,500
Kaveh: The courtyard remembers every twilight step.

2
00:00:07,000 --> 00:00:11,000
<i>Wait beneath the travertine arch.</i>
`;

  const lexicon: Record<string, TokenAnnotation> = {
    courtyard: {
      term: 'Courtyard',
      normalized: 'courtyard',
      translation: 'حیاط مرکزی (Hayat)',
      meaning: 'Traditional enclosed stone garden anchor.',
      sceneContext: 'Act I opening walk across wet stone.',
    },
  };

  const cues = parseSubtitles(sampleSrt, lexicon);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].speaker, 'Kaveh');
  assert.equal(cues[0].startSec, 2);
  assert.equal(cues[0].endSec, 6.5);

  const courtyardToken = cues[0].tokens.find((t) => t.normalized === 'courtyard');
  assert.ok(courtyardToken);
  assert.equal(courtyardToken.annotation?.translation, 'حیاط مرکزی (Hayat)');

  // HTML italic tags stripped cleanly
  assert.equal(cues[1].text, 'Wait beneath the travertine arch.');
});

test('findActiveCue resolves active cue via binary search', () => {
  const vtt = `WEBVTT

00:00:01.000 --> 00:00:04.000
First line.

00:00:05.000 --> 00:00:08.000
Second line.
`;
  const cues = parseSubtitles(vtt);
  assert.equal(findActiveCue(cues, 0.5), null);
  assert.equal(findActiveCue(cues, 2.5)?.text, 'First line.');
  assert.equal(findActiveCue(cues, 4.5), null);
  assert.equal(findActiveCue(cues, 6.0)?.text, 'Second line.');
});

test('computeFramingTransform clamps translations within zoomed frame bounds', () => {
  const normalDevice = getDeviceResilienceProfile({
    prefersReducedMotion: false,
    userLowSpecOverride: false,
    hardwareConcurrency: 8,
    deviceMemoryGb: 8,
  });

  const subject = computeFramingTransform('subject', { x: 0.05, y: 0.95 }, 10, normalDevice);
  const maxOffset = ((subject.scale - 1) / (2 * subject.scale)) * 100;
  assert.ok(Math.abs(subject.translateXPercent) <= maxOffset + 0.01);
  assert.ok(Math.abs(subject.translateYPercent) <= maxOffset + 0.01);

  const reducedDevice = getDeviceResilienceProfile({
    prefersReducedMotion: true,
    userLowSpecOverride: false,
  });
  const frozen = computeFramingTransform('smooth-pan', { x: 0.3, y: 0.4 }, 10, reducedDevice);
  assert.equal(frozen.scale, 1);
  assert.equal(frozen.translateXPercent, 0);
});

test('formatSmpteTimecode formats mm:ss and hh:mm:ss cleanly', () => {
  assert.equal(formatSmpteTimecode(0), '00:00');
  assert.equal(formatSmpteTimecode(75.8), '01:15');
  assert.equal(formatSmpteTimecode(3665), '01:01:05');
});

test('quizEngine triggers only on forward cue crossings and evaluates answers', () => {
  const questions: IdentityQuestion[] = [
    {
      id: 'q1',
      triggerSec: 18,
      category: 'Identity',
      prompt: 'Who directed Tehran Nocturne?',
      options: ['Dariush Farhadi', 'Asghar Naderi', 'Bahram Beyzaie'],
      correctIndex: 0,
      explanation: 'Directed by Dariush Farhadi in 2026.',
    },
  ];

  // Crossed 18s during forward playback
  const triggered = findTriggeredQuizCue(questions, 17.8, 18.1, new Set());
  assert.equal(triggered?.id, 'q1');

  // Ignored on manual scrub jump
  const scrubbed = findTriggeredQuizCue(questions, 5, 22, new Set());
  assert.equal(scrubbed, null);

  // Ignored once completed
  const done = findTriggeredQuizCue(questions, 17.8, 18.1, new Set(['q1']));
  assert.equal(done, null);

  const result = evaluateQuizAnswer(questions[0], 0);
  assert.equal(result.isCorrect, true);
});

test('blendAmbientColor interpolates smoothly toward target color', () => {
  const blended = blendAmbientColor({ r: 0, g: 0, b: 0 }, { r: 200, g: 100, b: 50 }, 0.5);
  assert.deepEqual(blended, { r: 100, g: 50, b: 25 });
});

test('computeOrbitalArcPositions fans 6 nodes with >= 50px chord spacing inside top-left arc', () => {
  const nodes = computeOrbitalArcPositions(6, 168, 186, 84, false);
  assert.equal(nodes.length, 6);
  // All nodes fan upward/leftward within safe bounds
  assert.ok(nodes[0].x < -150);
  assert.ok(nodes[5].y < -150);
  // Verify adjacent chord distance clears 44px touch target diameter
  for (let i = 1; i < nodes.length; i++) {
    const dx = nodes[i].x - nodes[i - 1].x;
    const dy = nodes[i].y - nodes[i - 1].y;
    const dist = Math.hypot(dx, dy);
    assert.ok(dist >= 50, `Expected spacing >= 50px, got ${dist}`);
  }
  const reduced = computeOrbitalArcPositions(6, 168, 186, 84, true);
  assert.ok(reduced.every((n) => n.delayMs === 0));
});

