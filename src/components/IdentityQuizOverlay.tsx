import React from 'react';
import { ArrowRight, CheckCircle2, Play, X, XCircle } from 'lucide-react';
import type {
  AmbientColor,
  FilmIdentityCard,
  IdentityQuestion,
} from '../types/player';
import type { QuizEvaluation } from '../utils/quizEngine';
import {
  GlassButton,
  GlassIconButton,
  GlassScrim,
  GlassSurface,
} from './glass/Glass';

interface IdentityQuizOverlayProps {
  question: IdentityQuestion | null;
  identity: FilmIdentityCard;
  evaluation: QuizEvaluation | null;
  ambientColor: AmbientColor;
  useBlur: boolean;
  hasNextQuestion: boolean;
  onSelectAnswer: (optionIndex: number) => void;
  onNextQuestion: () => void;
  onResume: () => void;
}

/** Floating glass شناسنامه identity-check dialog. */
export const IdentityQuizOverlay: React.FC<IdentityQuizOverlayProps> = ({
  question,
  identity,
  evaluation,
  ambientColor,
  useBlur,
  hasNextQuestion,
  onSelectAnswer,
  onNextQuestion,
  onResume,
}) => {
  if (!question) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Film identity quiz check"
      data-testid="identity-quiz-overlay"
    >
      {/* Softly dimmed cinema backdrop */}
      <button
        type="button"
        aria-label="Dismiss identity check and resume playback"
        onClick={onResume}
        className="absolute inset-0 cursor-default bg-black/55 backdrop-blur-[2px]"
      />

      <GlassSurface
        material="floating"
        lowSpec={!useBlur}
        ambient={ambientColor}
        className="relative z-10 w-full max-w-lg rounded-[26px] p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#8a6d1f]">
              شناسنامه Check · {question.category}
            </p>
            <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#26282e]">
              {identity.title}
            </h2>
            <p className="mt-0.5 text-xs text-[#7a7f89]">
              {identity.nativeTitle} · Directed by {identity.director} ({identity.year})
            </p>
          </div>

          <GlassIconButton label="Close identity check" onClick={onResume}>
            <X className="h-4 w-4" aria-hidden="true" />
          </GlassIconButton>
        </div>

        <div className="my-4 h-px bg-white/10" />

        <p className="text-base font-medium leading-relaxed text-[#26282e]">
          {question.prompt}
        </p>

        <div className="mt-4 space-y-2.5">
          {question.options.map((option, idx) => {
            const isSelected = evaluation?.selectedIndex === idx;
            const isCorrectOption = question.correctIndex === idx;

            let optionClasses = 'glass-row';

            if (evaluation) {
              if (isCorrectOption) {
                optionClasses =
                  'glass-row border-emerald-400/55! bg-emerald-500/15! text-[#26282e]!';
              } else if (isSelected && !evaluation.isCorrect) {
                optionClasses =
                  'glass-row border-rose-400/55! bg-rose-500/15! text-[#3d4047]!';
              } else {
                optionClasses = 'glass-row opacity-60';
              }
            }

            return (
              <button
                key={option}
                type="button"
                disabled={Boolean(evaluation)}
                onClick={() => onSelectAnswer(idx)}
                className={`flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm glass-focus ${optionClasses} ${
                  evaluation ? 'glass-disabled' : ''
                }`}
              >
                <span>{option}</span>
                {evaluation && isCorrectOption ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-400"
                    aria-hidden="true"
                  />
                ) : null}
                {evaluation && isSelected && !evaluation.isCorrect ? (
                  <XCircle
                    className="h-4 w-4 shrink-0 text-rose-400"
                    aria-hidden="true"
                  />
                ) : null}
              </button>
            );
          })}
        </div>

        {evaluation ? (
          <div className="glass-row mt-4 items-start p-3.5 text-sm">
            <div>
              <p
                className={`text-xs font-semibold ${
                  evaluation.isCorrect ? 'text-emerald-300' : 'text-[#8a6d1f]'
                }`}
              >
                {evaluation.isCorrect ? 'Verified against Identity Card' : 'Identity Card Note'}
              </p>
              <p className="mt-1 leading-relaxed text-[#4a4e57]">
                {evaluation.explanation}
              </p>
            </div>
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-between gap-3">
          {evaluation && hasNextQuestion ? (
            <GlassButton variant="secondary" onClick={onNextQuestion}>
              <span className="whitespace-nowrap">Next Question</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </GlassButton>
          ) : (
            <span className="text-xs text-[#7a7f89]">
              Playback softly paused
            </span>
          )}

          <GlassButton variant="primary" onClick={onResume}>
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span className="whitespace-nowrap">Resume Playback</span>
          </GlassButton>
        </div>
      </GlassSurface>
    </div>
  );
};
