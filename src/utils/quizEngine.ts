import type { IdentityQuestion } from '../types/player';

export interface QuizEvaluation {
  isCorrect: boolean;
  selectedIndex: number;
  correctIndex: number;
  explanation: string;
}

/**
 * Finds the next unanswered Identity Quiz (`شناسنامه` Check) whose timestamp window
 * has just been entered during continuous playback.
 */
export function findTriggeredQuizCue(
  questions: IdentityQuestion[],
  previousSec: number,
  currentSec: number,
  completedIds: ReadonlySet<string>,
): IdentityQuestion | null {
  if (currentSec <= previousSec || currentSec - previousSec > 2.5) {
    // Ignore backward seeks or large manual scrubs so seeking doesn't ambush the user
    return null;
  }

  for (const question of questions) {
    if (completedIds.has(question.id)) {
      continue;
    }
    if (previousSec < question.triggerSec && currentSec >= question.triggerSec) {
      return question;
    }
  }

  return null;
}

export function evaluateQuizAnswer(
  question: IdentityQuestion,
  selectedIndex: number,
): QuizEvaluation {
  return {
    isCorrect: selectedIndex === question.correctIndex,
    selectedIndex,
    correctIndex: question.correctIndex,
    explanation: question.explanation,
  };
}
