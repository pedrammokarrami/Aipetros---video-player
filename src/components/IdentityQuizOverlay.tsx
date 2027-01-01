import React from 'react';
import { ArrowRight, CheckCircle2, Play, X, XCircle } from 'lucide-react';
import type {
  AmbientColor,
  FilmIdentityCard,
  IdentityQuestion,
} from '../types/player';
import type { QuizEvaluation } from '../utils/quizEngine';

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

      <div
        className={`relative z-10 w-full max-w-lg rounded-2xl p-6 transition-all duration-200 ${
          useBlur ? 'spatial-glass' : 'spatial-glass-lowspec'
        }`}
        style={{
          backgroundImage: `linear-gradient(155deg, rgba(${ambientColor.r}, ${ambientColor.g}, ${ambientColor.b}, 0.16) 0%, rgba(12, 13, 17, 0) 60%)`,
        }}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#E2C17D]">
              شناسنامه Check · {question.category}
            </p>
            <h2 className="font-editorial mt-1 text-2xl font-semibold text-[#F5F4F0]">
              {identity.title}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              {identity.nativeTitle} · Directed by {identity.director} ({identity.year})
            </p>
          </div>

          <button
            type="button"
            onClick={onResume}
            aria-label="Close identity check"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition-colors hover:bg-white/10 hover:text-[#F5F4F0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="my-4 h-px bg-white/10" />

        <p className="text-base font-medium leading-relaxed text-[#F5F4F0]">
          {question.prompt}
        </p>

        <div className="mt-4 space-y-2.5">
          {question.options.map((option, idx) => {
            const isSelected = evaluation?.selectedIndex === idx;
            const isCorrectOption = question.correctIndex === idx;

            let optionClasses =
              'border-white/12 bg-white/[0.04] text-zinc-200 hover:bg-white/[0.09]';

            if (evaluation) {
              if (isCorrectOption) {
                optionClasses =
                  'border-emerald-400/50 bg-emerald-500/15 text-[#F5F4F0]';
              } else if (isSelected && !evaluation.isCorrect) {
                optionClasses =
                  'border-rose-400/50 bg-rose-500/15 text-zinc-200';
              } else {
                optionClasses =
                  'border-white/8 bg-white/[0.02] text-zinc-400 opacity-70';
              }
            }

            return (
              <button
                key={option}
                type="button"
                disabled={Boolean(evaluation)}
                onClick={() => onSelectAnswer(idx)}
                className={`flex min-h-[46px] w-full items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${optionClasses}`}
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
          <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.04] p-3.5 text-sm">
            <p
              className={`text-xs font-semibold ${
                evaluation.isCorrect ? 'text-emerald-300' : 'text-[#E2C17D]'
              }`}
            >
              {evaluation.isCorrect ? 'Verified against Identity Card' : 'Identity Card Note'}
            </p>
            <p className="mt-1 leading-relaxed text-zinc-300">
              {evaluation.explanation}
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex items-center justify-between gap-3">
          {evaluation && hasNextQuestion ? (
            <button
              type="button"
              onClick={onNextQuestion}
              className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 text-xs font-medium text-[#F5F4F0] transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]"
            >
              <span className="whitespace-nowrap">Next Question</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <span className="text-xs text-zinc-400">
              Playback softly paused
            </span>
          )}

          <button
            type="button"
            onClick={onResume}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 text-xs font-semibold text-[#060608] transition-colors hover:bg-[#E2C17D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5F4F0]"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span className="whitespace-nowrap">Resume Playback</span>
          </button>
        </div>
      </div>
    </div>
  );
};
