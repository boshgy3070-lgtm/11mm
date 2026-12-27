import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Lock,
  Play,
  XCircle,
} from 'lucide-react';
import {
  MAX_POINTS,
  POINTS_PER_CORRECT,
  STAGE_COMPLETION_BONUS,
  TOTAL_QUESTIONS,
  UNIT_STAGES,
  getQuestionsByStage,
} from '../data/questions';
import { getStudentPoints } from '../lib/arabic';
import { saveStudentAnswer } from '../lib/firebase';
import type { AnswerRecord, StageId, StudentRecord } from '../types/curriculum';
import { InteractiveStageLab } from './InteractiveStageLab';
import { SafeImage } from './SafeImage';

interface StudentJourneyProps {
  student: StudentRecord;
  answers: Record<string, AnswerRecord>;
  onStudentUpdate: (nextStudent: StudentRecord, nextAnswer: AnswerRecord) => void;
  onOpenCertificate: () => void;
  onExitStudent: () => void;
  initialStageId?: StageId | null;
}

export function StudentJourney({
  student,
  answers,
  onStudentUpdate,
  onOpenCertificate,
  onExitStudent,
  initialStageId = null,
}: StudentJourneyProps) {
  const [activeStageId, setActiveStageId] = useState<StageId | null>(initialStageId);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [rewardBanner, setRewardBanner] = useState('');
  const [showLab, setShowLab] = useState(true);

  const stageQuestions = useMemo(
    () => (activeStageId ? getQuestionsByStage(activeStageId) : []),
    [activeStageId]
  );

  const activeStage = useMemo(
    () => UNIT_STAGES.find((s) => s.id === activeStageId) ?? null,
    [activeStageId]
  );

  // Jump to first unanswered question whenever opening a stage
  useEffect(() => {
    if (!activeStageId) return;
    const qs = getQuestionsByStage(activeStageId);
    const firstUnanswered = qs.findIndex((q) => !answers[q.id]);
    setQuestionIndex(firstUnanswered === -1 ? 0 : firstUnanswered);
    setErrorMsg('');
    setRewardBanner('');
  }, [activeStageId]); // Intentionally only on stage open

  const isStageUnlocked = (stageIdx: number) => {
    if (student.status === 'completed') return true;
    return stageIdx <= student.currentStage;
  };

  const getStageStats = (stageId: StageId) => {
    const qs = getQuestionsByStage(stageId);
    let answered = 0;
    let correct = 0;
    for (const q of qs) {
      const a = answers[q.id];
      if (a) {
        answered += 1;
        if (a.isCorrect) correct += 1;
      }
    }
    return { total: qs.length, answered, correct, done: answered === qs.length };
  };

  const overallPercent = Math.round((student.answeredCount / TOTAL_QUESTIONS) * 100);

  const handleSelectOption = async (optionIdx: number) => {
    if (!activeStage || !stageQuestions[questionIndex] || saving) return;
    const question = stageQuestions[questionIndex];
    if (student.status === 'completed' || answers[question.id]) return;

    const prevStagesCount = student.completedStages.length;
    setSaving(true);
    setErrorMsg('');
    setRewardBanner('');
    try {
      const { updatedStudent, answer } = await saveStudentAnswer(
        student,
        question,
        optionIdx,
        answers
      );
      const finishedStageNow = updatedStudent.completedStages.length > prevStagesCount;
      if (answer.isCorrect && finishedStageNow) {
        setRewardBanner(
          `رائعة! حصلتِ على +${POINTS_PER_CORRECT} نقاط لإجابتك الصحيحة + ${STAGE_COMPLETION_BONUS} نقطة مكافأة إتمام المرحلة.`
        );
      } else if (finishedStageNow) {
        setRewardBanner(
          `أحسنتِ! أتممتِ جميع أسئلة المرحلة وحصلتِ على +${STAGE_COMPLETION_BONUS} نقطة مكافأة إتمام.`
        );
      } else if (answer.isCorrect) {
        setRewardBanner(`ممتازة! أُضيفت +${POINTS_PER_CORRECT} نقاط إلى رصيدك.`);
      }
      onStudentUpdate(updatedStudent, answer);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message.includes('{')
            ? 'تعذّر حفظ الإجابة الآن. تحققي من الاتصال بالإنترنت ثم حاولي مجدداً.'
            : err.message
          : 'حدث خطأ أثناء حفظ الإجابة.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleNextQuestionOrStage = () => {
    if (!activeStage) return;
    if (questionIndex < stageQuestions.length - 1) {
      setQuestionIndex((i) => i + 1);
      return;
    }
    // At end of stage: move to next unlocked stage or completion overview
    if (activeStage.index < UNIT_STAGES.length - 1) {
      const nextStage = UNIT_STAGES[activeStage.index + 1];
      if (isStageUnlocked(nextStage.index)) {
        setActiveStageId(nextStage.id);
        return;
      }
    }
    setActiveStageId(null);
  };

  // ================= JOURNEY MAP VIEW =================
  if (!activeStage || !activeStageId) {
    const suggestedStageIdx = Math.min(student.currentStage, UNIT_STAGES.length - 1);
    const suggestedStage = UNIT_STAGES[suggestedStageIdx];

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 animate-settle space-y-8">
        {/* Student Header Summary */}
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-2">
                <span>{student.className}</span>
                <span aria-hidden="true">·</span>
                <span>{student.status === 'completed' ? 'رحلة مكتملة ومقفلة' : 'جاري التقدم'}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{student.answeredCount} / {TOTAL_QUESTIONS} سؤال</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">
                أهلاً بكِ يا {student.name}
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed max-w-xl">
                {student.status === 'completed'
                  ? 'أحسنتِ! لقد أتممتِ جميع المراحل بنجاح. إجاباتك محفوظة ومقفلة للمراجعة، ويمكنك الآن طباعة شهادة الإنجاز باسمك.'
                  : 'تُحفظ إجاباتك تلقائياً بعد كل سؤال. يمكنكِ الخروج في أي وقت والعودة بنفس الاسم والفصل لإكمال الرحلة من المرحلة التي توقفتِ عندها.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {student.status === 'completed' ? (
                <button
                  type="button"
                  onClick={onOpenCertificate}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Award className="w-4 h-4" />
                  عرض وطباعة شهادة الإنجاز
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveStageId(suggestedStage.id)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-4 h-4" />
                  {student.answeredCount > 0 ? `متابعة ${suggestedStage.shortTitle}` : 'ابدئي المرحلة الأولى'}
                </button>
              )}

              <button
                type="button"
                onClick={onExitStudent}
                className="px-4 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                حفظ والخروج
              </button>
            </div>
          </div>

          {/* Overall Progress Strip */}
          <div className="mt-6 pt-6 border-t border-slate-100">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-4">
              <div>
                <p className="text-xs text-slate-500 mb-1">مجموع النقاط</p>
                <p className="text-2xl font-extrabold text-amber-700 tabular-nums">
                  {getStudentPoints(student).toLocaleString('en-US')}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">من {MAX_POINTS.toLocaleString('en-US')} نقطة</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">نسبة الإنجاز</p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">{overallPercent}%</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">الإجابات الصحيحة</p>
                <p className="text-2xl font-extrabold text-emerald-700 tabular-nums">
                  {student.correctCount}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">الدرجة الحالية</p>
                <p className="text-2xl font-extrabold text-teal-800 tabular-nums">
                  {student.scorePercent}%
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">المراحل المكتملة</p>
                <p className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {student.completedStages.length} / 4
                </p>
              </div>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-teal-600 rounded-full transition-all duration-300"
                style={{ width: `${overallPercent}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-3">
              نظام النقاط: <strong className="text-slate-700">+{POINTS_PER_CORRECT} نقاط</strong> لكل إجابة صحيحة ·{' '}
              <strong className="text-slate-700">+{STAGE_COMPLETION_BONUS} نقطة</strong> مكافأة عند إتمام كل مرحلة كاملة.
            </p>
          </div>
        </section>

        {/* Completion Locked Banner */}
        {student.status === 'completed' && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-amber-700 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-bold text-amber-900">
                  تم إكمال الرحلة وإقفال الإجابات نهائياً
                </p>
                <p className="text-xs text-amber-800 mt-0.5">
                  لا يمكن تعديل الإجابات بعد الإكمال، ويمكنك استعراض إجاباتك للمراجعة أو طباعة شهادتك.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenCertificate}
              className="px-4 py-2 rounded-lg bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              فتح الشهادة
            </button>
          </div>
        )}

        {/* 4 Stage Cards Grid */}
        <section>
          <div className="flex items-end justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                خريطة مراحل الرحلة
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                أكملي كل مرحلة بالترتيب لفتح المرحلة التالية والوصول إلى شهادة الإنجاز
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {UNIT_STAGES.map((stage) => {
              const stats = getStageStats(stage.id);
              const unlocked = isStageUnlocked(stage.index);
              const pct = Math.round((stats.answered / stats.total) * 100);

              return (
                <article
                  key={stage.id}
                  className={`bg-white border rounded-2xl overflow-hidden flex flex-col transition-all ${
                    unlocked ? 'border-slate-200 hover:border-slate-300' : 'border-slate-200/70 opacity-75'
                  }`}
                >
                  <div className="aspect-[16/9] bg-slate-50 overflow-hidden relative">
                    <SafeImage
                      src={stage.image}
                      alt={stage.title}
                      className={`w-full h-full object-cover ${!unlocked ? 'grayscale-[45%]' : ''}`}
                      fallbackTitle={stage.title}
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs mb-2">
                        <span className={`font-bold ${stage.badgeClass}`}>
                          {stage.shortTitle}
                        </span>
                        <span className="text-slate-500 tabular-nums">
                          {stats.done ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              مكتملة · {stats.correct}/{stats.total} صحيح
                            </span>
                          ) : unlocked ? (
                            <span className="text-slate-600 font-medium">
                              متاحة · {stats.answered}/{stats.total} سؤال
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Lock className="w-3.5 h-3.5" />
                              مغلقة مؤقتاً
                            </span>
                          )}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                        {stage.title}
                      </h3>
                      <p className="text-sm text-slate-600 leading-relaxed">
                        {stage.subtitle}
                      </p>
                    </div>

                    <div className="space-y-3">
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: stage.accentHex,
                          }}
                        />
                      </div>

                      <button
                        type="button"
                        disabled={!unlocked}
                        onClick={() => setActiveStageId(stage.id)}
                        className={`w-full py-2.5 px-4 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                          unlocked
                            ? `${stage.buttonClass} cursor-pointer`
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked ? (
                          <>
                            <Lock className="w-4 h-4" />
                            أكملي المرحلة السابقة للفتح
                          </>
                        ) : stats.done ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            مراجعة الإجابات (للقراءة فقط)
                          </>
                        ) : stats.answered > 0 ? (
                          <>
                            <Play className="w-4 h-4" />
                            استكمال الحل ({stats.answered}/{stats.total})
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4" />
                            ابدئي هذه المرحلة
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // ================= ACTIVE STAGE QUIZ VIEW =================
  const currentQuestion = stageQuestions[questionIndex];
  const savedAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const isLockedQuestion = Boolean(savedAnswer) || student.status === 'completed';
  const stageStats = getStageStats(activeStage.id);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 animate-settle space-y-6">
      {/* Top Stage Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveStageId(null)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          العودة لخريطة المراحل
        </button>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-bold text-amber-700 tabular-nums">
            رصيدك: {getStudentPoints(student).toLocaleString('en-US')} نقطة
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-slate-800">{activeStage.shortTitle}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">تم حل {stageStats.answered} من {stageStats.total}</span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setShowLab((prev) => !prev)}
            className="text-teal-700 font-semibold hover:underline cursor-pointer"
          >
            {showLab ? 'إخفاء المختبر التفاعلي' : 'عرض المختبر التفاعلي'}
          </button>
        </div>
      </div>

      {/* Stage Banner + Interactive Curriculum Lab */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-4 bg-slate-50 min-h-[160px]">
            <SafeImage
              src={activeStage.image}
              alt={activeStage.title}
              className="w-full h-full object-cover"
              fallbackTitle={activeStage.title}
            />
          </div>
          <div className="md:col-span-8 p-5 sm:p-6 flex flex-col justify-center gap-3">
            <div>
              <p className={`text-xs font-bold mb-1 ${activeStage.badgeClass}`}>
                {activeStage.shortTitle} · {activeStage.lessons.join(' · ')}
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-extrabold text-slate-900">
                {activeStage.title}
              </h1>
            </div>
            {showLab && <InteractiveStageLab stageId={activeStage.id} />}
          </div>
        </div>
      </section>

      {/* Question Number Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2 mb-3 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">أسئلة المرحلة</span>
          <span className="tabular-nums">السؤال {questionIndex + 1} من {stageQuestions.length}</span>
        </div>
        <div className="max-h-[144px] overflow-y-auto p-1">
          <div className="grid grid-cols-6 sm:grid-cols-10 md:grid-cols-15 gap-1.5">
            {stageQuestions.map((q, idx) => {
              const ans = answers[q.id];
              const isCurrent = idx === questionIndex;
              let cls = 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100';
              if (ans?.isCorrect) {
                cls = 'bg-emerald-50 text-emerald-800 border-emerald-300';
              } else if (ans && !ans.isCorrect) {
                cls = 'bg-rose-50 text-rose-800 border-rose-300';
              }
              if (isCurrent) {
                cls = `${cls} ring-2 ring-teal-600 ring-offset-1 font-extrabold`;
              }
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    setQuestionIndex(idx);
                    setErrorMsg('');
                    setRewardBanner('');
                  }}
                  className={`h-8 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${cls}`}
                  aria-label={`السؤال ${idx + 1}`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Question Card */}
      {currentQuestion && (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>الدرس: {currentQuestion.lessonTitle}</span>
            {savedAnswer ? (
              <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                <Lock className="w-3.5 h-3.5" />
                إجابة محفوظة ومقفلة
              </span>
            ) : (
              <span>اختاري الإجابة الصحيحة</span>
            )}
          </div>

          <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 leading-relaxed">
            {currentQuestion.prompt}
          </h2>

          {currentQuestion.codeHint && (
            <div className="bg-slate-900 text-slate-100 rounded-xl px-4 py-3 font-mono text-sm overflow-x-auto" dir="ltr">
              <code>{currentQuestion.codeHint}</code>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.options.map((opt, idx) => {
              const isSelected = savedAnswer?.selectedIndex === idx;
              const isCorrectOption = currentQuestion.correctIndex === idx;

              let style =
                'bg-white border-slate-200 text-slate-800 hover:border-teal-400 hover:bg-teal-50/40 cursor-pointer';
              if (savedAnswer) {
                if (isCorrectOption) {
                  style = 'bg-emerald-50 border-emerald-500 text-emerald-950 cursor-default';
                } else if (isSelected && !savedAnswer.isCorrect) {
                  style = 'bg-rose-50 border-rose-500 text-rose-950 cursor-default';
                } else {
                  style = 'bg-slate-50 border-slate-200 text-slate-500 cursor-default opacity-80';
                }
              }

              const arabicLetters = ['أ', 'ب', 'ج', 'د'];

              return (
                <button
                  key={`${currentQuestion.id}_${idx}`}
                  type="button"
                  disabled={isLockedQuestion || saving}
                  onClick={() => handleSelectOption(idx)}
                  className={`min-h-[56px] px-4 py-3.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-all ${style}`}
                >
                  <span className="flex items-center gap-3 text-sm sm:text-base font-semibold leading-snug">
                    <span className="w-7 h-7 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold flex items-center justify-center shrink-0">
                      {arabicLetters[idx]}
                    </span>
                    <span>{opt}</span>
                  </span>

                  {savedAnswer && isCorrectOption && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {savedAnswer && isSelected && !savedAnswer.isCorrect && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {errorMsg}
            </div>
          )}

          {/* Reward Notice */}
          {rewardBanner && (
            <div className="rounded-xl px-4 py-3 border border-amber-300 bg-amber-50 text-amber-900 text-sm font-bold flex items-center gap-2">
              <Award className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{rewardBanner}</span>
            </div>
          )}

          {/* Feedback Panel */}
          {savedAnswer && (
            <div
              className={`rounded-xl p-4 border ${
                savedAnswer.isCorrect
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-amber-50 border-amber-200 text-amber-950'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-bold text-sm mb-1">
                <div className="flex items-center gap-2">
                  {savedAnswer.isCorrect ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      <span>إجابة صحيحة! أحسنتِ يا بطلة</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4 text-rose-700 shrink-0" />
                      <span>
                        إجابة غير موفقة · الإجابة الصحيحة هي: «{currentQuestion.options[currentQuestion.correctIndex]}»
                      </span>
                    </>
                  )}
                </div>
                {savedAnswer.isCorrect && (
                  <span className="text-xs font-extrabold text-amber-700 tabular-nums shrink-0">
                    +{POINTS_PER_CORRECT} نقاط
                  </span>
                )}
              </div>
              <p className="text-sm opacity-90 leading-relaxed">{currentQuestion.explanation}</p>
            </div>
          )}

          {/* Prev / Next Controls */}
          <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              disabled={questionIndex === 0}
              onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
              السؤال السابق
            </button>

            {student.status === 'completed' &&
            activeStage.index === UNIT_STAGES.length - 1 &&
            questionIndex === stageQuestions.length - 1 ? (
              <button
                type="button"
                onClick={onOpenCertificate}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-600 text-white text-sm font-bold hover:bg-amber-700 transition-colors cursor-pointer"
              >
                <Award className="w-4 h-4" />
                عرض وطباعة شهادة الإنجاز
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleNextQuestionOrStage}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition-colors cursor-pointer disabled:opacity-50"
              >
                {questionIndex < stageQuestions.length - 1 ? (
                  <>
                    السؤال التالي
                    <ChevronLeft className="w-4 h-4" />
                  </>
                ) : activeStage.index < UNIT_STAGES.length - 1 &&
                  isStageUnlocked(activeStage.index + 1) ? (
                  <>
                    الانتقال للمرحلة التالية
                    <ArrowLeft className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    العودة لخريطة المراحل
                    <ArrowLeft className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
