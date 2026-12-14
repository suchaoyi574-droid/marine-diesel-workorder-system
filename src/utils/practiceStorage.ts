import type { PracticeQuestion, PracticeTextbook } from '../data/practiceBank';
import { formatTimestamp } from './stateMachine';

export interface QuestionAttemptRecord {
  questionId: string;
  selectedKeys: string[];
  isCorrect: boolean;
  attemptsCount: number;
  wrongCount: number;
  lastAnsweredAt: string;
}

export interface ExamAttemptSummary {
  id: string;
  completedAt: string;
  scopeLabel: string;
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  score: number;
  passed: boolean;
  durationSeconds: number;
  timedOut?: boolean;
}

export interface UserPracticeProgress {
  userId: string;
  attempts: Record<string, QuestionAttemptRecord>;
  wrongIds: string[];
  examHistory: ExamAttemptSummary[];
  updatedAt: string;
}

export const PRACTICE_STORAGE_PREFIX = 'marine_diesel_woms_practice_v1_';

export function createEmptyPracticeProgress(userId: string): UserPracticeProgress {
  return {
    userId,
    attempts: {},
    wrongIds: [],
    examHistory: [],
    updatedAt: formatTimestamp(),
  };
}

export function loadUserPracticeProgress(userId: string): UserPracticeProgress {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createEmptyPracticeProgress(userId);
  }
  try {
    const raw = window.localStorage.getItem(`${PRACTICE_STORAGE_PREFIX}${userId}`);
    if (!raw) return createEmptyPracticeProgress(userId);
    const parsed = JSON.parse(raw) as UserPracticeProgress;
    if (!parsed || typeof parsed.attempts !== 'object') {
      return createEmptyPracticeProgress(userId);
    }
    return {
      userId,
      attempts: parsed.attempts || {},
      wrongIds: Array.isArray(parsed.wrongIds) ? parsed.wrongIds : [],
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      updatedAt: parsed.updatedAt || formatTimestamp(),
    };
  } catch {
    return createEmptyPracticeProgress(userId);
  }
}

export function saveUserPracticeProgress(progress: UserPracticeProgress): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    window.localStorage.setItem(
      `${PRACTICE_STORAGE_PREFIX}${progress.userId}`,
      JSON.stringify(progress)
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * 判题函数：支持单选、多选（顺序无关完全匹配）、判断
 */
export function gradePracticeAnswer(
  question: PracticeQuestion,
  selectedKeys: string[]
): boolean {
  if (selectedKeys.length !== question.correctKeys.length) return false;
  const expected = [...question.correctKeys].sort();
  const actual = Array.from(new Set(selectedKeys)).sort();
  if (expected.length !== actual.length) return false;
  return expected.every((k, idx) => k === actual[idx]);
}

/**
 * 记录一次单题练习作答，并自动维护个人错题本
 */
export function recordPracticeAttempt(
  progress: UserPracticeProgress,
  question: PracticeQuestion,
  selectedKeys: string[]
): { next: UserPracticeProgress; isCorrect: boolean } {
  const isCorrect = gradePracticeAnswer(question, selectedKeys);
  const now = formatTimestamp();
  const prev = progress.attempts[question.id];

  const nextRecord: QuestionAttemptRecord = {
    questionId: question.id,
    selectedKeys: [...selectedKeys].sort(),
    isCorrect,
    attemptsCount: (prev?.attemptsCount || 0) + 1,
    wrongCount: (prev?.wrongCount || 0) + (isCorrect ? 0 : 1),
    lastAnsweredAt: now,
  };

  const nextWrongIds = isCorrect
    ? progress.wrongIds
    : Array.from(new Set([question.id, ...progress.wrongIds]));

  return {
    isCorrect,
    next: {
      ...progress,
      attempts: {
        ...progress.attempts,
        [question.id]: nextRecord,
      },
      wrongIds: nextWrongIds,
      updatedAt: now,
    },
  };
}

/**
 * 从错题本移出已掌握的题目
 */
export function removeQuestionFromWrongBook(
  progress: UserPracticeProgress,
  questionId: string
): UserPracticeProgress {
  return {
    ...progress,
    wrongIds: progress.wrongIds.filter((id) => id !== questionId),
    updatedAt: formatTimestamp(),
  };
}

/**
 * 交卷评分：
 * - 仅已作答题目写入个人刷题进度与错题本；未作答（交白卷/空题）记 0 分，不虚增刷题进度也不污染错题本
 * - 分开精确统计 已答 / 答对 / 答错 / 未作答 题数
 */
export function submitExamPaper(params: {
  progress: UserPracticeProgress;
  paperQuestions: PracticeQuestion[];
  answersMap: Record<string, string[]>;
  scopeLabel: string;
  durationSeconds: number;
  timedOut?: boolean;
}): {
  next: UserPracticeProgress;
  summary: ExamAttemptSummary;
  details: Array<{
    question: PracticeQuestion;
    selectedKeys: string[];
    isCorrect: boolean;
    isUnanswered: boolean;
  }>;
} {
  const {
    progress,
    paperQuestions,
    answersMap,
    scopeLabel,
    durationSeconds,
    timedOut,
  } = params;

  let current = progress;
  let answeredCount = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const details = paperQuestions.map((q) => {
    const selected = answersMap[q.id] || [];
    if (selected.length === 0) {
      unansweredCount += 1;
      return {
        question: q,
        selectedKeys: [],
        isCorrect: false,
        isUnanswered: true,
      };
    }
    answeredCount += 1;
    const { next, isCorrect } = recordPracticeAttempt(current, q, selected);
    current = next;
    if (isCorrect) correctCount += 1;
    else wrongCount += 1;
    return {
      question: q,
      selectedKeys: selected,
      isCorrect,
      isUnanswered: false,
    };
  });

  const totalQuestions = paperQuestions.length || 1;
  const score = Math.round((correctCount / totalQuestions) * 100);
  const summary: ExamAttemptSummary = {
    id: `EXAM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    completedAt: formatTimestamp(),
    scopeLabel,
    totalQuestions: paperQuestions.length,
    answeredCount,
    correctCount,
    wrongCount,
    unansweredCount,
    score,
    passed: score >= 80,
    durationSeconds: Math.max(1, durationSeconds),
    timedOut,
  };

  return {
    summary,
    details,
    next: {
      ...current,
      examHistory: [summary, ...current.examHistory].slice(0, 20),
      updatedAt: summary.completedAt,
    },
  };
}

/**
 * 计算当前登录用户的刷题总体统计与每本教材掌握进度
 */
export function computePracticeStats(
  progress: UserPracticeProgress,
  textbooks: PracticeTextbook[],
  questions: PracticeQuestion[]
) {
  const totalQuestions = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  for (const q of questions) {
    const rec = progress.attempts[q.id];
    if (rec) {
      answeredCount += 1;
      if (rec.isCorrect) correctCount += 1;
    }
  }

  const accuracyPercent =
    answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;

  const bestExamScore =
    progress.examHistory.length > 0
      ? Math.max(...progress.examHistory.map((e) => e.score))
      : null;

  const perTextbook = textbooks.map((tb) => {
    const tbQuestions = questions.filter((q) => q.textbookId === tb.id);
    let tbAnswered = 0;
    let tbCorrect = 0;
    for (const q of tbQuestions) {
      const rec = progress.attempts[q.id];
      if (rec) {
        tbAnswered += 1;
        if (rec.isCorrect) tbCorrect += 1;
      }
    }
    return {
      textbookId: tb.id,
      total: tbQuestions.length,
      answered: tbAnswered,
      correct: tbCorrect,
      completionPercent:
        tbQuestions.length > 0
          ? Math.round((tbAnswered / tbQuestions.length) * 100)
          : 0,
      accuracyPercent:
        tbAnswered > 0 ? Math.round((tbCorrect / tbAnswered) * 100) : 0,
    };
  });

  return {
    totalQuestions,
    answeredCount,
    correctCount,
    accuracyPercent,
    wrongCount: progress.wrongIds.length,
    examCount: progress.examHistory.length,
    bestExamScore,
    perTextbook,
  };
}

/**
 * 抽卷算法：支持全教材综合抽卷或单教材/按难度抽卷
 */
export function buildExamPaper(
  questions: PracticeQuestion[],
  options: {
    textbookId?: string;
    difficulty?: PracticeQuestion['difficulty'] | 'ALL';
    count: number;
  }
): PracticeQuestion[] {
  const pool = questions.filter((q) => {
    if (options.textbookId && options.textbookId !== 'ALL' && q.textbookId !== options.textbookId) {
      return false;
    }
    if (options.difficulty && options.difficulty !== 'ALL' && q.difficulty !== options.difficulty) {
      return false;
    }
    return true;
  });

  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(options.count, shuffled.length));
}
