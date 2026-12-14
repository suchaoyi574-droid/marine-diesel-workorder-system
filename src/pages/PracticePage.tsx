import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookMarked,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileCheck2,
  GraduationCap,
  HelpCircle,
  Play,
  RotateCcw,
  Sparkles,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { FaultLevel } from '../types';
import { FaultLevelBadge } from '../components/Badges';
import {
  PRACTICE_QUESTIONS,
  PRACTICE_TEXTBOOKS,
  type PracticeQuestion,
  type QuestionType,
} from '../data/practiceBank';
import {
  buildExamPaper,
  computePracticeStats,
  createEmptyPracticeProgress,
  loadUserPracticeProgress,
  recordPracticeAttempt,
  removeQuestionFromWrongBook,
  saveUserPracticeProgress,
  submitExamPaper,
  type ExamAttemptSummary,
  type UserPracticeProgress,
} from '../utils/practiceStorage';

type PracticeTab = 'books' | 'practice' | 'exam' | 'wrongbook';

const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  single: '单选题',
  multiple: '多选题',
  boolean: '判断题',
};

const QUESTION_TYPE_CLASSES: Record<QuestionType, string> = {
  single: 'bg-sky-50 text-sky-800 border-sky-200',
  multiple: 'bg-purple-50 text-purple-800 border-purple-200',
  boolean: 'bg-teal-50 text-teal-800 border-teal-200',
};

const BOOK_SPINE_STYLES: Record<
  string,
  { bar: string; badge: string; tint: string }
> = {
  'TB-01': {
    bar: 'from-sky-500 to-cyan-400',
    badge: 'bg-sky-600 text-white',
    tint: 'bg-sky-50/45',
  },
  'TB-02': {
    bar: 'from-emerald-500 to-teal-400',
    badge: 'bg-emerald-600 text-white',
    tint: 'bg-emerald-50/40',
  },
  'TB-03': {
    bar: 'from-indigo-600 to-blue-500',
    badge: 'bg-indigo-600 text-white',
    tint: 'bg-indigo-50/40',
  },
  'TB-04': {
    bar: 'from-amber-500 to-orange-400',
    badge: 'bg-amber-600 text-white',
    tint: 'bg-amber-50/40',
  },
  'TB-05': {
    bar: 'from-cyan-600 to-teal-500',
    badge: 'bg-cyan-700 text-white',
    tint: 'bg-cyan-50/40',
  },
};

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PracticePage: React.FC = () => {
  const { currentUser, pushToast } = useApp();

  const [activeTab, setActiveTab] = useState<PracticeTab>('books');
  const [progress, setProgress] = useState<UserPracticeProgress>(() =>
    loadUserPracticeProgress(currentUser.id)
  );

  // 切换登录账号时加载各自独立的刷题进度与错题本
  useEffect(() => {
    setProgress(loadUserPracticeProgress(currentUser.id));
  }, [currentUser.id]);

  const updateProgress = (next: UserPracticeProgress) => {
    setProgress(next);
    saveUserPracticeProgress(next);
  };

  // ==================== 教材精讲展开状态 ====================
  const [expandedBookIds, setExpandedBookIds] = useState<string[]>(['TB-01']);

  const toggleBookExpand = (bookId: string) => {
    setExpandedBookIds((prev) =>
      prev.includes(bookId)
        ? prev.filter((id) => id !== bookId)
        : [...prev, bookId]
    );
  };

  // ==================== 在线刷题状态 ====================
  const [bookFilter, setBookFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<'ALL' | FaultLevel>('ALL');
  const [typeFilter, setTypeFilter] = useState<'ALL' | QuestionType>('ALL');
  const [onlyUnanswered, setOnlyUnanswered] = useState(false);
  const [wrongOnlyMode, setWrongOnlyMode] = useState(false);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [draftSelection, setDraftSelection] = useState<string[]>([]);
  const [revealedResult, setRevealedResult] = useState<{
    questionId: string;
    selectedKeys: string[];
    isCorrect: boolean;
  } | null>(null);

  // ==================== 模拟考核状态 ====================
  const [examPhase, setExamPhase] = useState<'setup' | 'running' | 'result'>(
    'setup'
  );
  const [examBookScope, setExamBookScope] = useState<string>('ALL');
  const [examPaper, setExamPaper] = useState<PracticeQuestion[]>([]);
  const [examScopeLabel, setExamScopeLabel] = useState<string>('');
  const [examIdx, setExamIdx] = useState<number>(0);
  const [examAnswers, setExamAnswers] = useState<Record<string, string[]>>({});
  const [examElapsedSec, setExamElapsedSec] = useState<number>(0);
  const [examLimitSec, setExamLimitSec] = useState<number>(900);
  const [showExamSubmitConfirm, setShowExamSubmitConfirm] = useState(false);
  const [examOnlyWrongReview, setExamOnlyWrongReview] = useState(false);
  const [examResult, setExamResult] = useState<{
    summary: ExamAttemptSummary;
    details: Array<{
      question: PracticeQuestion;
      selectedKeys: string[];
      isCorrect: boolean;
      isUnanswered: boolean;
    }>;
  } | null>(null);

  // 限时模拟考核倒计时器（剩余时间实时递减，归零自动交卷）
  useEffect(() => {
    if (examPhase !== 'running') return undefined;
    const timer = window.setInterval(() => {
      setExamElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examPhase]);

  const examRemainingSec = Math.max(0, examLimitSec - examElapsedSec);

  useEffect(() => {
    if (examPhase === 'running' && examRemainingSec === 0 && examPaper.length > 0) {
      executeFinishExam(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examPhase, examRemainingSec]);

  const textbookMap = useMemo(
    () => new Map(PRACTICE_TEXTBOOKS.map((b) => [b.id, b])),
    []
  );

  const stats = useMemo(
    () =>
      computePracticeStats(progress, PRACTICE_TEXTBOOKS, PRACTICE_QUESTIONS),
    [progress]
  );

  const filteredQuestions = useMemo(() => {
    return PRACTICE_QUESTIONS.filter((q) => {
      if (wrongOnlyMode && !progress.wrongIds.includes(q.id)) return false;
      if (bookFilter !== 'ALL' && q.textbookId !== bookFilter) return false;
      if (levelFilter !== 'ALL' && q.difficulty !== levelFilter) return false;
      if (typeFilter !== 'ALL' && q.type !== typeFilter) return false;
      if (onlyUnanswered && progress.attempts[q.id]) return false;
      return true;
    });
  }, [
    wrongOnlyMode,
    progress.wrongIds,
    progress.attempts,
    bookFilter,
    levelFilter,
    typeFilter,
    onlyUnanswered,
  ]);

  const safeIdx =
    filteredQuestions.length > 0
      ? Math.min(currentIdx, filteredQuestions.length - 1)
      : 0;
  const activeQuestion: PracticeQuestion | undefined =
    filteredQuestions[safeIdx];

  // 切换题目时清空未提交草稿，如果之前已做过则允许直接重做或查看历史
  useEffect(() => {
    setDraftSelection([]);
    setRevealedResult(null);
  }, [activeQuestion?.id]);

  const jumpToBookPractice = (bookId: string) => {
    setWrongOnlyMode(false);
    setOnlyUnanswered(false);
    setLevelFilter('ALL');
    setTypeFilter('ALL');
    setBookFilter(bookId);
    setCurrentIdx(0);
    setActiveTab('practice');
  };

  const startWrongBookPractice = () => {
    if (progress.wrongIds.length === 0) {
      pushToast('info', '错题本为空', '当前没有需要重做的错题。');
      return;
    }
    setBookFilter('ALL');
    setLevelFilter('ALL');
    setTypeFilter('ALL');
    setOnlyUnanswered(false);
    setWrongOnlyMode(true);
    setCurrentIdx(0);
    setActiveTab('practice');
  };

  const toggleDraftOption = (key: string, type: QuestionType) => {
    if (revealedResult && revealedResult.questionId === activeQuestion?.id) {
      return;
    }
    if (type === 'multiple') {
      setDraftSelection((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
      );
    } else {
      setDraftSelection([key]);
    }
  };

  const handleSubmitSinglePractice = () => {
    if (!activeQuestion) return;
    if (draftSelection.length === 0) {
      pushToast('warning', '请先选择答案', '请至少勾选一个选项后再提交判分。');
      return;
    }
    const { next, isCorrect } = recordPracticeAttempt(
      progress,
      activeQuestion,
      draftSelection
    );
    updateProgress(next);
    setRevealedResult({
      questionId: activeQuestion.id,
      selectedKeys: [...draftSelection].sort(),
      isCorrect,
    });
    if (isCorrect) {
      pushToast('success', '回答正确！', `已掌握考点：${activeQuestion.knowledgeTag}`);
    } else {
      pushToast(
        'warning',
        '回答有误，已收入错题本',
        `正确答案：${activeQuestion.correctKeys.join('、')}`
      );
    }
  };

  const handleRetryCurrent = () => {
    setDraftSelection([]);
    setRevealedResult(null);
  };

  const handleResetAllPractice = () => {
    const empty = createEmptyPracticeProgress(currentUser.id);
    updateProgress(empty);
    setDraftSelection([]);
    setRevealedResult(null);
    setWrongOnlyMode(false);
    pushToast('info', '练习记录已清空', `已重置【${currentUser.name}】的刷题与错题档案。`);
  };

  // ==================== 模拟考核控制 ====================
  const launchExam = (mode: 'comprehensive' | 'skill' | 'book', bookId?: string) => {
    let paper: PracticeQuestion[] = [];
    let label = '';
    if (mode === 'comprehensive') {
      paper = buildExamPaper(PRACTICE_QUESTIONS, { count: 10 });
      label = '全 5 本教材综合模拟考（10 题）';
    } else if (mode === 'skill') {
      paper = buildExamPaper(PRACTICE_QUESTIONS, {
        difficulty: currentUser.skillLevel,
        count: 10,
      });
      label = `【${currentUser.skillLevel}资质】专项能力考核（${paper.length} 题）`;
    } else {
      const targetBookId = bookId || examBookScope;
      const tb = textbookMap.get(targetBookId);
      paper = buildExamPaper(PRACTICE_QUESTIONS, {
        textbookId: targetBookId,
        count: 10,
      });
      label = tb
        ? `${tb.title} 单元测试（${paper.length} 题）`
        : `全教材综合测验（${paper.length} 题）`;
    }

    if (paper.length === 0) {
      pushToast('warning', '无可抽题目', '当前条件下题库为空，请更换考卷范围。');
      return;
    }

    setExamPaper(paper);
    setExamScopeLabel(label);
    setExamIdx(0);
    setExamAnswers({});
    setExamElapsedSec(0);
    setExamLimitSec(Math.max(300, paper.length * 90));
    setShowExamSubmitConfirm(false);
    setExamResult(null);
    setExamOnlyWrongReview(false);
    setExamPhase('running');
    setActiveTab('exam');
  };

  const toggleExamOption = (q: PracticeQuestion, key: string) => {
    setExamAnswers((prev) => {
      const curr = prev[q.id] || [];
      if (q.type === 'multiple') {
        const nextArr = curr.includes(key)
          ? curr.filter((k) => k !== key)
          : [...curr, key];
        return { ...prev, [q.id]: nextArr };
      }
      return { ...prev, [q.id]: [key] };
    });
  };

  const executeFinishExam = (timedOut = false) => {
    setShowExamSubmitConfirm(false);
    const res = submitExamPaper({
      progress,
      paperQuestions: examPaper,
      answersMap: examAnswers,
      scopeLabel: examScopeLabel,
      durationSeconds: examElapsedSec,
      timedOut,
    });
    updateProgress(res.next);
    setExamResult({ summary: res.summary, details: res.details });
    setExamPhase('result');
    pushToast(
      res.summary.passed ? 'success' : 'warning',
      `${timedOut ? '考试时间到已自动交卷' : '模拟考交卷完成'}：${res.summary.score} 分`,
      `已答 ${res.summary.answeredCount} 题（答对 ${res.summary.correctCount} / 答错 ${res.summary.wrongCount}），未作答 ${res.summary.unansweredCount} 题`
    );
  };

  const handleFinishExam = () => {
    const unanswered = examPaper.filter(
      (q) => (examAnswers[q.id]?.length || 0) === 0
    ).length;
    if (unanswered > 0) {
      setShowExamSubmitConfirm(true);
      return;
    }
    executeFinishExam(false);
  };

  const wrongQuestions = useMemo(
    () =>
      progress.wrongIds
        .map((id) => PRACTICE_QUESTIONS.find((q) => q.id === id))
        .filter((q): q is PracticeQuestion => Boolean(q)),
    [progress.wrongIds]
  );

  return (
    <div className="space-y-5">
      {/* 顶部标题区 */}
      <div className="rounded-2xl surface-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900 flex items-center gap-2.5 tracking-tight">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-navy-800 to-sky-600 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-4 h-4" />
            </span>
            船用柴油机维修教材精讲与在线练习中心
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            同步 5 本权威船用柴油机教材与原厂维修手册（MAN / Wärtsilä / MTU），支持章节精讲、即做即判刷题、限时模拟考核与个人错题本
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-600">
            当前学员：<strong className="text-navy-900">{currentUser.name}</strong>（
            {currentUser.skillLevel}资质）
          </span>
          {stats.answeredCount > 0 && (
            <button
              type="button"
              onClick={handleResetAllPractice}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-rose-600 hover:border-rose-200 transition"
              title="清空本人刷题与错题记录"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              重置进度
            </button>
          )}
        </div>
      </div>

      {/* 4 项个人练习统计 KPI 卡片 */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl surface-card surface-card-hover p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-navy-800 to-sky-500" />
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>累计刷题进度</span>
            <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <div
            data-testid="practice-stat-answered"
            className="text-2xl font-extrabold font-mono text-navy-900 mt-1.5"
          >
            {stats.answeredCount}
            <span className="text-sm font-normal text-slate-400">
              {' '}
              / {stats.totalQuestions} 题
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-600 to-cyan-400 rounded-full transition-all"
              style={{
                width: `${Math.round((stats.answeredCount / stats.totalQuestions) * 100)}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl surface-card surface-card-hover p-4 relative overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>个人综合正确率</span>
            <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </span>
          </div>
          <div
            data-testid="practice-stat-accuracy"
            className="text-2xl font-extrabold font-mono text-emerald-600 mt-1.5"
          >
            {stats.accuracyPercent}%
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            累计答对 {stats.correctCount} 题
          </div>
        </div>

        <div
          onClick={() => setActiveTab('wrongbook')}
          className="cursor-pointer rounded-2xl surface-card surface-card-hover p-4 relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-rose-500 to-pink-400" />
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>个人错题本</span>
            <span className="w-8 h-8 rounded-xl bg-rose-50 text-rose-500 flex items-center justify-center">
              <XCircle className="w-4 h-4" />
            </span>
          </div>
          <div
            data-testid="practice-stat-wrong"
            className="text-2xl font-extrabold font-mono text-rose-600 mt-1.5"
          >
            {stats.wrongCount}
            <span className="text-sm font-normal text-slate-400"> 题待攻克</span>
          </div>
          <div className="text-[11px] text-rose-600 font-medium mt-1">
            点击查看错题解析与重做 →
          </div>
        </div>

        <div
          onClick={() => setActiveTab('exam')}
          className="cursor-pointer rounded-2xl surface-card surface-card-hover p-4 relative overflow-hidden"
        >
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-500 to-orange-400" />
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>模拟考最高分</span>
            <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-500 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <div
            data-testid="practice-stat-best-score"
            className="text-2xl font-extrabold font-mono text-amber-600 mt-1.5"
          >
            {stats.bestExamScore !== null ? `${stats.bestExamScore} 分` : '--'}
          </div>
          <div className="text-[11px] text-slate-400 mt-1">
            已参加模拟考核 {stats.examCount} 次（80 分合格）
          </div>
        </div>
      </div>

      {/* 四大功能模块 Tab 导航 */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 text-xs">
        <button
          type="button"
          data-testid="practice-tab-books"
          onClick={() => setActiveTab('books')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold border transition ${
            activeTab === 'books'
              ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          <BookMarked className="w-4 h-4" />
          教材精讲与目录 ({PRACTICE_TEXTBOOKS.length} 本)
        </button>

        <button
          type="button"
          data-testid="practice-tab-practice"
          onClick={() => setActiveTab('practice')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold border transition ${
            activeTab === 'practice'
              ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-sky-50'
          }`}
        >
          <Play className="w-4 h-4" />
          在线刷题练习 ({PRACTICE_QUESTIONS.length} 题)
        </button>

        <button
          type="button"
          data-testid="practice-tab-exam"
          onClick={() => setActiveTab('exam')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold border transition ${
            activeTab === 'exam'
              ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50'
          }`}
        >
          <FileCheck2 className="w-4 h-4" />
          限时模拟考核
          {examPhase === 'running' && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-navy-950 text-[10px] font-bold">
              考试中
            </span>
          )}
        </button>

        <button
          type="button"
          data-testid="practice-tab-wrongbook"
          onClick={() => setActiveTab('wrongbook')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg font-semibold border transition ${
            activeTab === 'wrongbook'
              ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-rose-50'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          个人错题本与成绩单
          {stats.wrongCount > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'wrongbook'
                  ? 'bg-white/25 text-white'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {stats.wrongCount}
            </span>
          )}
        </button>
      </div>

      {/* ==================== TAB 1：权威教材精讲与目录 ==================== */}
      {activeTab === 'books' && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-gradient-to-r from-[#061327] via-[#0c2345] to-[#113663] text-white p-5 flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-navy-900/15 relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 marine-hero-grid opacity-80" />
            <div className="relative z-10 space-y-1">
              <div className="text-sm font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-300" />
                先学教材重点，再刷配套习题，最后参加模拟考核
              </div>
              <p className="text-xs text-sky-100/90">
                题库全面对标大连海事大学/人民交通出版社统编教材、交通运输部海事局《主推进动力装置》船员适任考纲，以及本系统在管 MAN / Wärtsilä / MTU 三型机原厂维修手册。
              </p>
            </div>
            <button
              type="button"
              onClick={() => launchExam('comprehensive')}
              className="relative z-10 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 text-navy-950 font-extrabold text-xs hover:from-amber-300 hover:to-yellow-200 shadow-lg transition hover:-translate-y-0.5 whitespace-nowrap"
            >
              立即开始 10 题综合模拟考 →
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {PRACTICE_TEXTBOOKS.map((book) => {
              const tbStat = stats.perTextbook.find(
                (s) => s.textbookId === book.id
              )!;
              const isOpen = expandedBookIds.includes(book.id);
              const spine = BOOK_SPINE_STYLES[book.id] || BOOK_SPINE_STYLES['TB-01'];

              return (
                <div
                  key={book.id}
                  data-testid={`textbook-card-${book.id}`}
                  className="rounded-2xl surface-card surface-card-hover overflow-hidden relative"
                >
                  <div className={`absolute inset-y-0 left-0 w-1.5 bg-gradient-to-b ${spine.bar}`} />
                  <div className="p-4 pl-6 sm:p-5 sm:pl-6 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-[260px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold shadow-xs ${spine.badge}`}>
                          {book.code}
                        </span>
                        <h3 className="text-base font-bold text-navy-900">
                          {book.title}
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-[11px] font-medium">
                          {book.category}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        出处：{book.publisher} ｜ 适用范围：{book.applicableScope}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        {book.summary}
                      </p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {book.chapters.map((ch) => (
                          <span
                            key={ch}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[11px]"
                          >
                            {ch}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="w-full sm:w-64 shrink-0 rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">配套习题进度</span>
                        <span className="font-mono font-bold text-navy-900">
                          {tbStat.answered} / {tbStat.total} 题
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-sky-600 rounded-full transition-all"
                          style={{ width: `${tbStat.completionPercent}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span>本教材正确率</span>
                        <strong className="text-emerald-700 font-mono">
                          {tbStat.answered > 0 ? `${tbStat.accuracyPercent}%` : '未作答'}
                        </strong>
                      </div>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          type="button"
                          data-testid={`btn-practice-book-${book.id}`}
                          onClick={() => jumpToBookPractice(book.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-sky-600 text-white hover:bg-sky-700 text-xs font-semibold text-center"
                        >
                          按教材刷题
                        </button>
                        <button
                          type="button"
                          onClick={() => launchExam('book', book.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold text-center"
                        >
                          单元测验
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleBookExpand(book.id)}
                        className="w-full flex items-center justify-center gap-1 pt-1 text-[11px] font-semibold text-sky-700 hover:underline"
                      >
                        {isOpen ? '收起章节核心精讲' : '展开章节核心精讲笔记'}
                        {isOpen ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* 章节知识点精讲卡片 */}
                  {isOpen && (
                    <div className={`px-6 py-4 ${spine.tint} border-t border-slate-200/80 grid grid-cols-1 md:grid-cols-3 gap-3`}>
                      {book.keyPoints.map((kp) => (
                        <div
                          key={kp.title}
                          className="rounded-lg bg-white border border-sky-200/80 p-3 space-y-1.5"
                        >
                          <div className="text-xs font-bold text-navy-900 flex items-center gap-1.5">
                            <BookOpen className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                            {kp.title}
                          </div>
                          <p className="text-[11px] text-slate-600 leading-relaxed">
                            {kp.content}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2：在线刷题练习（即做即判 + 答题卡） ==================== */}
      {activeTab === 'practice' && (
        <div className="space-y-4">
          {/* 题库条件筛选栏 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 flex flex-wrap items-center gap-3 text-xs">
            <select
              aria-label="按参考教材筛选"
              value={bookFilter}
              onChange={(e) => {
                setBookFilter(e.target.value);
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white max-w-xs"
            >
              <option value="ALL">全部 5 本教材 ({PRACTICE_QUESTIONS.length} 题)</option>
              {PRACTICE_TEXTBOOKS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} · {b.title}
                </option>
              ))}
            </select>

            <select
              aria-label="按难度筛选"
              value={levelFilter}
              onChange={(e) => {
                setLevelFilter(e.target.value as 'ALL' | FaultLevel);
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">全部难度</option>
              <option value="初级">初级难度</option>
              <option value="中级">中级难度</option>
              <option value="高级">高级难度</option>
            </select>

            <select
              aria-label="按题型筛选"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as 'ALL' | QuestionType);
                setCurrentIdx(0);
              }}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
            >
              <option value="ALL">全部题型</option>
              <option value="single">单选题</option>
              <option value="multiple">多选题</option>
              <option value="boolean">判断题</option>
            </select>

            <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyUnanswered}
                onChange={(e) => {
                  setOnlyUnanswered(e.target.checked);
                  setCurrentIdx(0);
                }}
                className="rounded border-slate-300 text-sky-600"
              />
              仅看未做题
            </label>

            {wrongOnlyMode && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 font-semibold">
                正在重做错题本
                <button
                  type="button"
                  onClick={() => {
                    setWrongOnlyMode(false);
                    setCurrentIdx(0);
                  }}
                  className="underline ml-1"
                >
                  退出
                </button>
              </span>
            )}

            <span className="ml-auto text-slate-500">
              当前题组共 <strong className="text-navy-900">{filteredQuestions.length}</strong> 题
            </span>
          </div>

          {!activeQuestion ? (
            <div className="bg-white rounded-xl border border-slate-200 py-14 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <div className="text-sm font-bold text-slate-700">
                当前筛选条件下暂无题目
              </div>
              <p className="text-xs text-slate-400">
                您可以取消“仅看未做题”或切换其他参考教材继续练习。
              </p>
              <button
                type="button"
                onClick={() => {
                  setBookFilter('ALL');
                  setLevelFilter('ALL');
                  setTypeFilter('ALL');
                  setOnlyUnanswered(false);
                  setWrongOnlyMode(false);
                  setCurrentIdx(0);
                }}
                className="mt-2 px-4 py-1.5 rounded-lg bg-navy-800 text-white text-xs font-semibold"
              >
                显示全部 36 题
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* 左侧：做题主区域 */}
              <div
                data-testid="practice-question-card"
                className="lg:col-span-8 rounded-2xl surface-card overflow-hidden"
              >
                {/* 题目元信息条 */}
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-navy-900 bg-white border border-slate-200 px-2 py-0.5 rounded">
                      第 {safeIdx + 1} / {filteredQuestions.length} 题
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${QUESTION_TYPE_CLASSES[activeQuestion.type]}`}
                    >
                      {QUESTION_TYPE_LABELS[activeQuestion.type]}
                    </span>
                    <FaultLevelBadge level={activeQuestion.difficulty} />
                    <span className="px-2 py-0.5 rounded bg-navy-900/5 text-navy-800 text-[11px] font-medium">
                      {activeQuestion.engineTag}
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-500">
                    {textbookMap.get(activeQuestion.textbookId)?.title} ·{' '}
                    {activeQuestion.chapter}
                  </span>
                </div>

                {/* 题干与选项 */}
                <div className="p-5 space-y-4">
                  <div className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                    {activeQuestion.prompt}
                  </div>
                  {activeQuestion.type === 'multiple' && (
                    <div className="text-[11px] text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-3 py-1.5">
                      提示：本题为多选题，须选全所有正确选项方可得分。
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {activeQuestion.options.map((opt) => {
                      const isSubmitted =
                        revealedResult?.questionId === activeQuestion.id;
                      const isSelected = isSubmitted
                        ? revealedResult.selectedKeys.includes(opt.key)
                        : draftSelection.includes(opt.key);
                      const isCorrectOpt = activeQuestion.correctKeys.includes(
                        opt.key
                      );

                      let optClass =
                        'border-slate-200 bg-white hover:border-sky-400 hover:bg-sky-50/40 text-slate-800';
                      if (isSubmitted) {
                        if (isCorrectOpt) {
                          optClass =
                            'border-emerald-500 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-500/30';
                        } else if (isSelected && !isCorrectOpt) {
                          optClass =
                            'border-rose-500 bg-rose-50 text-rose-950 ring-1 ring-rose-500/30';
                        } else {
                          optClass = 'border-slate-200 bg-slate-50/60 text-slate-500';
                        }
                      } else if (isSelected) {
                        optClass =
                          'border-sky-600 bg-sky-50 text-navy-950 ring-2 ring-sky-500/25';
                      }

                      return (
                        <button
                          key={opt.key}
                          type="button"
                          data-testid={`practice-option-${opt.key}`}
                          disabled={isSubmitted}
                          onClick={() =>
                            toggleDraftOption(opt.key, activeQuestion.type)
                          }
                          className={`w-full text-left rounded-xl border px-4 py-3 transition flex items-start gap-3 ${optClass}`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border ${
                              isSubmitted && isCorrectOpt
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : isSubmitted && isSelected && !isCorrectOpt
                                  ? 'bg-rose-600 text-white border-rose-600'
                                  : isSelected
                                    ? 'bg-sky-600 text-white border-sky-600'
                                    : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                          >
                            {opt.key}
                          </span>
                          <span className="text-xs sm:text-sm leading-relaxed flex-1 pt-0.5">
                            {opt.text}
                          </span>
                          {isSubmitted && isCorrectOpt && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-1" />
                          )}
                          {isSubmitted && isSelected && !isCorrectOpt && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-1" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* 提交与切题按钮 */}
                  <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      disabled={safeIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      上一题
                    </button>

                    <div className="flex items-center gap-2">
                      {revealedResult?.questionId === activeQuestion.id ? (
                        <button
                          type="button"
                          onClick={handleRetryCurrent}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          重做本题
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="btn-submit-practice-answer"
                          onClick={handleSubmitSinglePractice}
                          className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-navy-800 text-white hover:bg-navy-700 text-xs font-semibold shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          提交本题并查看解析
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      data-testid="btn-next-practice-question"
                      disabled={safeIdx >= filteredQuestions.length - 1}
                      onClick={() =>
                        setCurrentIdx((i) =>
                          Math.min(filteredQuestions.length - 1, i + 1)
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      下一题
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* 判分与教材出处解析区 */}
                  {revealedResult?.questionId === activeQuestion.id && (
                    <div
                      data-testid="practice-explanation-box"
                      className={`rounded-xl border p-4 space-y-2 text-xs ${
                        revealedResult.isCorrect
                          ? 'bg-emerald-50/70 border-emerald-300 text-emerald-950'
                          : 'bg-rose-50/70 border-rose-300 text-rose-950'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-sm flex items-center gap-1.5">
                          {revealedResult.isCorrect ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                              回答正确！
                            </>
                          ) : (
                            <>
                              <XCircle className="w-4 h-4 text-rose-600" />
                              回答有误，已自动加入个人错题本
                            </>
                          )}
                        </div>
                        <div className="font-mono text-xs">
                          正确答案：
                          <strong className="text-emerald-700">
                            {activeQuestion.correctKeys.join('、')}
                          </strong>
                          <span className="mx-2 text-slate-300">|</span>
                          您的选择：
                          <strong>{revealedResult.selectedKeys.join('、')}</strong>
                        </div>
                      </div>
                      <div className="text-[11px] font-semibold text-navy-800">
                        教材出处：{textbookMap.get(activeQuestion.textbookId)?.title} —{' '}
                        {activeQuestion.chapter}（考点：{activeQuestion.knowledgeTag}）
                      </div>
                      <p className="leading-relaxed text-slate-700">
                        <strong>专业解析：</strong>
                        {activeQuestion.explanation}
                      </p>
                      {revealedResult.isCorrect &&
                        progress.wrongIds.includes(activeQuestion.id) && (
                          <div className="pt-1 flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                updateProgress(
                                  removeQuestionFromWrongBook(
                                    progress,
                                    activeQuestion.id
                                  )
                                );
                                pushToast(
                                  'success',
                                  '已从错题本移出',
                                  '该题已标记为掌握'
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 text-white hover:bg-emerald-700 text-[11px] font-semibold"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              已掌握 · 从错题本移出
                            </button>
                          </div>
                        )}
                    </div>
                  )}
                </div>
              </div>

              {/* 右侧：交互式答题卡 & 教材参考信息 */}
              <div className="lg:col-span-4 space-y-4">
                <div className="rounded-2xl surface-card p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">交互式答题卡</span>
                    <span className="text-[11px] text-slate-400">
                      点击题号快速跳转
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-1.5">
                    {filteredQuestions.map((q, idx) => {
                      const rec = progress.attempts[q.id];
                      const isCurrent = idx === safeIdx;
                      let cls =
                        'bg-white text-slate-600 border-slate-200 hover:border-sky-400';
                      if (rec?.isCorrect) {
                        cls = 'bg-emerald-500 text-white border-emerald-500';
                      } else if (rec && !rec.isCorrect) {
                        cls = 'bg-rose-500 text-white border-rose-500';
                      }
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setCurrentIdx(idx)}
                          className={`h-8 rounded-lg border text-xs font-mono font-bold transition ${cls} ${
                            isCurrent ? 'ring-2 ring-navy-900 ring-offset-1' : ''
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[10px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                      已答对
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                      已答错
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-sm bg-white border border-slate-300" />
                      未作答
                    </span>
                  </div>
                </div>

                {/* 当前题目所属教材速查卡片 */}
                {textbookMap.get(activeQuestion.textbookId) && (
                  <div className="bg-sky-50/70 rounded-xl border border-sky-200 p-4 space-y-2 text-xs">
                    <div className="font-bold text-navy-900 flex items-center gap-1.5">
                      <BookMarked className="w-4 h-4 text-sky-600" />
                      本题对应参考教材
                    </div>
                    <div className="font-semibold text-sky-950">
                      {textbookMap.get(activeQuestion.textbookId)!.title}
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {textbookMap.get(activeQuestion.textbookId)!.publisher}
                    </div>
                    <div className="text-[11px] text-slate-600 pt-1 border-t border-sky-200/70">
                      对应章节：<strong>{activeQuestion.chapter}</strong>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3：限时模拟考核 ==================== */}
      {activeTab === 'exam' && (
        <div className="space-y-4">
          {examPhase === 'setup' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border-2 border-sky-200 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 rounded bg-sky-600 text-white text-[10px] font-bold">
                    推荐 · 综合机考
                  </span>
                  <h3 className="text-base font-bold text-navy-900">
                    全教材综合模拟考核
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    从全部 5 本权威教材与三型主机手册中随机抽取 10 题（单选/多选/判断混合），满分为 100 分，80 分及以上合格。
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="btn-start-comprehensive-exam"
                  onClick={() => launchExam('comprehensive')}
                  className="w-full py-2.5 rounded-lg bg-navy-800 text-white hover:bg-navy-700 text-xs font-bold shadow-sm"
                >
                  开始 10 题综合模拟考 →
                </button>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    岗位定级匹配
                  </span>
                  <h3 className="text-base font-bold text-navy-900">
                    【{currentUser.skillLevel}资质】专项测验
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    针对当前账号【{currentUser.name} · {currentUser.skillLevel}资质】精准抽取对应难度维修考题，检验本级别派工胜任力。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => launchExam('skill')}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-bold shadow-sm"
                >
                  开始【{currentUser.skillLevel}】专项测验 →
                </button>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                    单本教材验收
                  </span>
                  <h3 className="text-base font-bold text-navy-900">
                    指定教材单元测试
                  </h3>
                  <select
                    aria-label="选择单元测试教材"
                    value={examBookScope}
                    onChange={(e) => setExamBookScope(e.target.value)}
                    className="w-full px-2.5 py-2 border border-slate-300 rounded-lg text-xs bg-white"
                  >
                    <option value="ALL">全部教材随机 10 题</option>
                    {PRACTICE_TEXTBOOKS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.title}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => launchExam('book', examBookScope)}
                  className="w-full py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 text-xs font-bold shadow-sm"
                >
                  生成所选教材试卷 →
                </button>
              </div>
            </div>
          )}

          {examPhase === 'running' && examPaper[examIdx] && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {/* 考场状态栏 */}
              <div className="px-5 py-3.5 bg-navy-900 text-white flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <FileCheck2 className="w-4 h-4 text-sky-300" />
                  <span>{examScopeLabel}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs">
                  <span
                    data-testid="exam-countdown-timer"
                    className={`inline-flex items-center gap-1 font-mono font-bold px-2 py-0.5 rounded ${
                      examRemainingSec <= 120
                        ? 'bg-rose-500/30 text-rose-200 animate-pulse'
                        : 'bg-white/10 text-amber-300'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    剩余 {formatDuration(examRemainingSec)}
                  </span>
                  <span className="text-sky-200 font-mono">
                    已答{' '}
                    {
                      examPaper.filter((q) => (examAnswers[q.id]?.length || 0) > 0)
                        .length
                    }{' '}
                    / {examPaper.length}
                  </span>
                  <button
                    type="button"
                    data-testid="btn-finish-exam"
                    onClick={handleFinishExam}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-white font-bold shadow-sm"
                  >
                    交卷评分
                  </button>
                </div>
              </div>

              {/* 交卷前未作答提醒确认条 */}
              {showExamSubmitConfirm && (
                <div
                  role="alert"
                  data-testid="exam-unanswered-confirm"
                  className="px-5 py-3 bg-amber-50 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950"
                >
                  <div>
                    <strong>交卷提醒：</strong>您还有{' '}
                    <strong className="text-rose-700 font-mono">
                      {
                        examPaper.filter(
                          (q) => (examAnswers[q.id]?.length || 0) === 0
                        ).length
                      }
                    </strong>{' '}
                    题未作答！未作答题目本次记 0 分，且<strong>不会</strong>计入刷题进度或错题本。确认立即交卷吗？
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowExamSubmitConfirm(false)}
                      className="px-3 py-1 rounded-lg border border-amber-300 bg-white text-amber-900 font-semibold hover:bg-amber-100"
                    >
                      继续答题
                    </button>
                    <button
                      type="button"
                      data-testid="btn-confirm-finish-exam"
                      onClick={() => executeFinishExam(false)}
                      className="px-3.5 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700"
                    >
                      确认交卷
                    </button>
                  </div>
                </div>
              )}

              <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-slate-100 text-navy-900">
                      第 {examIdx + 1} / {examPaper.length} 题
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${QUESTION_TYPE_CLASSES[examPaper[examIdx].type]}`}
                    >
                      {QUESTION_TYPE_LABELS[examPaper[examIdx].type]}
                    </span>
                    <FaultLevelBadge level={examPaper[examIdx].difficulty} />
                    <span className="text-[11px] text-slate-400">
                      {textbookMap.get(examPaper[examIdx].textbookId)?.title}
                    </span>
                  </div>

                  <div className="text-sm sm:text-base font-bold text-slate-900 leading-relaxed">
                    {examPaper[examIdx].prompt}
                  </div>

                  <div className="space-y-2.5">
                    {examPaper[examIdx].options.map((opt) => {
                      const q = examPaper[examIdx];
                      const selected = (examAnswers[q.id] || []).includes(
                        opt.key
                      );
                      return (
                        <button
                          key={opt.key}
                          type="button"
                          data-testid={`exam-option-${opt.key}`}
                          onClick={() => toggleExamOption(q, opt.key)}
                          className={`w-full text-left rounded-xl border px-4 py-3 transition flex items-start gap-3 ${
                            selected
                              ? 'border-indigo-600 bg-indigo-50 text-navy-950 ring-2 ring-indigo-500/25'
                              : 'border-slate-200 bg-white hover:border-indigo-400'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border ${
                              selected
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-slate-100 text-slate-600 border-slate-300'
                            }`}
                          >
                            {opt.key}
                          </span>
                          <span className="text-xs sm:text-sm leading-relaxed pt-0.5">
                            {opt.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                    <button
                      type="button"
                      disabled={examIdx === 0}
                      onClick={() => setExamIdx((i) => Math.max(0, i - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      上一题
                    </button>
                    <button
                      type="button"
                      disabled={examIdx >= examPaper.length - 1}
                      onClick={() =>
                        setExamIdx((i) => Math.min(examPaper.length - 1, i + 1))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold disabled:opacity-40"
                    >
                      下一题
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 考场题号导航 */}
                <div className="lg:col-span-4 rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3 h-fit">
                  <div className="text-xs font-bold text-slate-800">
                    考卷答题进度卡
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {examPaper.map((q, idx) => {
                      const answered = (examAnswers[q.id]?.length || 0) > 0;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setExamIdx(idx)}
                          className={`h-9 rounded-lg border text-xs font-mono font-bold transition ${
                            answered
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-400'
                          } ${idx === examIdx ? 'ring-2 ring-navy-900 ring-offset-1' : ''}`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => setExamPhase('setup')}
                    className="w-full py-1.5 rounded-lg border border-slate-300 text-[11px] text-slate-500 hover:bg-white"
                  >
                    放弃本次考试并返回选题
                  </button>
                </div>
              </div>
            </div>
          )}

          {examPhase === 'result' && examResult && (
            <div data-testid="exam-result-card" className="space-y-4">
              <div
                className={`rounded-xl border-2 p-5 flex flex-wrap items-center justify-between gap-4 ${
                  examResult.summary.passed
                    ? 'bg-emerald-50/70 border-emerald-300'
                    : 'bg-amber-50/70 border-amber-300'
                }`}
              >
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-600">
                    {examResult.summary.scopeLabel}
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span
                      data-testid="exam-final-score"
                      className={`text-4xl font-bold font-mono ${
                        examResult.summary.passed
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {examResult.summary.score} 分
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        examResult.summary.passed
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-600 text-white'
                      }`}
                    >
                      {examResult.summary.passed ? '考核合格' : '未达 80 分合格线'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1">
                    <span>
                      已答 <strong>{examResult.summary.answeredCount}</strong> /{' '}
                      {examResult.summary.totalQuestions} 题
                    </span>
                    <span className="text-emerald-700">
                      答对 <strong>{examResult.summary.correctCount}</strong> 题
                    </span>
                    <span className="text-rose-700">
                      答错 <strong>{examResult.summary.wrongCount}</strong> 题
                    </span>
                    <span className="text-slate-500">
                      未作答 <strong>{examResult.summary.unansweredCount}</strong> 题（不计入刷题进度与错题本）
                    </span>
                    <span>
                      用时{' '}
                      <strong>{formatDuration(examResult.summary.durationSeconds)}</strong>
                      {examResult.summary.timedOut ? '（到时自动交卷）' : ''}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setExamPhase('setup')}
                    className="px-4 py-2 rounded-lg bg-navy-800 text-white hover:bg-navy-700 text-xs font-semibold"
                  >
                    再考一套试卷
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('wrongbook')}
                    className="px-4 py-2 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-semibold"
                  >
                    前往个人错题本
                  </button>
                </div>
              </div>

              {/* 试卷逐题复盘 */}
              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    试卷逐题解析复盘
                  </span>
                  <label className="inline-flex items-center gap-1.5 text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examOnlyWrongReview}
                      onChange={(e) => setExamOnlyWrongReview(e.target.checked)}
                    />
                    仅看本次错题
                  </label>
                </div>
                <div className="divide-y divide-slate-100">
                  {examResult.details
                    .filter((d) => (!examOnlyWrongReview ? true : !d.isCorrect))
                    .map((d, i) => (
                      <div key={d.question.id} className="p-4 space-y-1.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-bold text-slate-900">
                            {i + 1}. {d.question.prompt}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              d.isCorrect
                                ? 'bg-emerald-100 text-emerald-800'
                                : d.isUnanswered
                                  ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                  : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {d.isCorrect ? '正确' : d.isUnanswered ? '未作答' : '错误'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          您的选择：
                          <strong className="text-slate-800">
                            {d.selectedKeys.length > 0
                              ? d.selectedKeys.join('、')
                              : '未作答'}
                          </strong>{' '}
                          ｜ 正确答案：
                          <strong className="text-emerald-700">
                            {d.question.correctKeys.join('、')}
                          </strong>{' '}
                          ｜ 出处：{textbookMap.get(d.question.textbookId)?.title} ·{' '}
                          {d.question.chapter}
                        </div>
                        <p className="text-slate-600 bg-slate-50 rounded-lg p-2.5 leading-relaxed">
                          {d.question.explanation}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 4：个人错题本与历次考核成绩单 ==================== */}
      {activeTab === 'wrongbook' && (
        <div className="space-y-5">
          {/* 错题本列表 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                <XCircle className="w-4 h-4 text-rose-500" />
                【{currentUser.name}】个人错题本（共 {wrongQuestions.length} 题）
              </div>
              {wrongQuestions.length > 0 && (
                <button
                  type="button"
                  onClick={startWrongBookPractice}
                  className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white hover:bg-rose-700 text-xs font-semibold"
                >
                  一键重做全部错题 →
                </button>
              )}
            </div>

            {wrongQuestions.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">
                太棒了！当前个人错题本为空。刷题或模拟考答错的题目会自动汇总到这里方便复盘。
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {wrongQuestions.map((q) => {
                  const rec = progress.attempts[q.id];
                  return (
                    <div key={q.id} className="p-4 space-y-2 text-xs">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-semibold ${QUESTION_TYPE_CLASSES[q.type]}`}
                          >
                            {QUESTION_TYPE_LABELS[q.type]}
                          </span>
                          <FaultLevelBadge level={q.difficulty} />
                          <span className="text-[11px] text-slate-500">
                            {textbookMap.get(q.textbookId)?.title} · {q.chapter}
                          </span>
                          {rec && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 text-[10px] font-semibold">
                              累计错 {rec.wrongCount} 次
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateProgress(
                              removeQuestionFromWrongBook(progress, q.id)
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          已掌握 · 移出
                        </button>
                      </div>
                      <div className="font-bold text-slate-900 leading-relaxed">
                        {q.prompt}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {q.options.map((opt) => (
                          <div
                            key={opt.key}
                            className={`px-2.5 py-1.5 rounded border text-[11px] ${
                              q.correctKeys.includes(opt.key)
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                          >
                            {opt.key}. {opt.text}
                          </div>
                        ))}
                      </div>
                      <div className="rounded-lg bg-amber-50/70 border border-amber-200 px-3 py-2 text-slate-700 leading-relaxed">
                        <strong>正确答案：{q.correctKeys.join('、')}</strong> —{' '}
                        {q.explanation}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 历史模拟考核成绩档案 */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-bold text-slate-800 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-500" />
              历次模拟考核成绩档案 ({progress.examHistory.length})
            </div>
            {progress.examHistory.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                暂无模拟考核记录，可前往「限时模拟考核」体验 10 题综合机考。
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">交卷时间</th>
                      <th className="py-2.5 px-3">考核范围</th>
                      <th className="py-2.5 px-3 text-center">正确 / 总题数</th>
                      <th className="py-2.5 px-3 text-center">用时</th>
                      <th className="py-2.5 px-3 text-center">得分</th>
                      <th className="py-2.5 px-4 text-right">考核结论</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {progress.examHistory.map((ex) => (
                      <tr key={ex.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-4 font-mono text-slate-500">
                          {ex.completedAt}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-800">
                          {ex.scopeLabel}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono">
                          {ex.correctCount} / {ex.totalQuestions}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-500">
                          {formatDuration(ex.durationSeconds)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-navy-900">
                          {ex.score} 分
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ex.passed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ex.passed ? '合格' : '需巩固'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
