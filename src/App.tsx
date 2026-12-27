import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ArrowLeft, Award, BookOpen, Compass, ShieldCheck, Trophy } from 'lucide-react';
import {
  HERO_IMAGE,
  MAX_POINTS,
  POINTS_PER_CORRECT,
  SCHOOL_NAME,
  STAGE_COMPLETION_BONUS,
  SUBJECT_LABEL,
  TEACHER_NAME,
  TOTAL_QUESTIONS,
  UNIT_STAGES,
  getQuestionsByStage,
} from './data/questions';
import { getStudentPoints } from './lib/arabic';
import {
  auth,
  fetchStudentAnswers,
  fetchStudentById,
  registerOrResumeStudent,
  testConnection,
} from './lib/firebase';
import { CLASS_OPTIONS, type AnswerRecord, type ClassName, type StudentRecord } from './types/curriculum';
import { CertificateView } from './components/CertificateView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LeaderboardView } from './components/LeaderboardView';
import { SafeImage } from './components/SafeImage';
import { StudentJourney } from './components/StudentJourney';
import { TeacherDashboard } from './components/TeacherDashboard';

type AppView = 'home' | 'journey' | 'leaderboard' | 'teacher' | 'certificate';

const STORAGE_LAST_STUDENT_ID = 'digital_skills_last_student_id';

export default function App() {
  const [view, setView] = useState<AppView>('home');
  const [authUser, setAuthUser] = useState<User | null>(null);

  // Student entry form state
  const [studentName, setStudentName] = useState('');
  const [studentClass, setStudentClass] = useState<ClassName>('1م / أ');
  const [entryLoading, setEntryLoading] = useState(false);
  const [entryError, setEntryError] = useState('');
  const [entryBanner, setEntryBanner] = useState('');

  // Active student session
  const [activeStudent, setActiveStudent] = useState<StudentRecord | null>(null);
  const [activeAnswers, setActiveAnswers] = useState<Record<string, AnswerRecord>>({});
  const [resumeHint, setResumeHint] = useState<StudentRecord | null>(null);

  // Certificate target (can be student herself or viewed from Teacher Dashboard)
  const [certStudent, setCertStudent] = useState<StudentRecord | null>(null);
  const [certReturnView, setCertReturnView] = useState<AppView>('journey');

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });
    return unsub;
  }, []);

  // Check if this browser has a previously started student session (verify live state from Firestore)
  useEffect(() => {
    let mounted = true;
    const savedId = window.localStorage.getItem(STORAGE_LAST_STUDENT_ID);
    if (!savedId) return;
    fetchStudentById(savedId)
      .then((rec) => {
        if (!mounted) return;
        if (rec) {
          setResumeHint(rec);
        } else {
          window.localStorage.removeItem(STORAGE_LAST_STUDENT_ID);
        }
      })
      .catch(() => {
        // Silently skip hint if offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  const openStudentSession = async (stu: StudentRecord, bannerText = '') => {
    const answers = await fetchStudentAnswers(stu.id);
    setActiveStudent(stu);
    setActiveAnswers(answers);
    setResumeHint(stu);
    setEntryBanner(bannerText);
    window.localStorage.setItem(STORAGE_LAST_STUDENT_ID, stu.id);
    setView('journey');
  };

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (entryLoading) return;
    setEntryError('');
    setEntryBanner('');

    if (studentName.trim().length < 2) {
      setEntryError('يرجى كتابة اسمكِ الكامل للبدء أو استكمال رحلتك.');
      return;
    }

    setEntryLoading(true);
    try {
      const { student, resumed, transferredFromOtherClass } =
        await registerOrResumeStudent(studentName, studentClass);

      let note = '';
      if (transferredFromOtherClass) {
        note = `تم العثور على سجلّك السابق في الفصل ${student.className} (بعد تحديثه من قبل المعلمة). تم فتح رحلتك للمتابعة.`;
      } else if (resumed && student.status === 'completed') {
        note = 'لقد أكملتِ هذه الرحلة مسبقاً. يمكنكِ مراجعة إجاباتك أو طباعة شهادة الإنجاز.';
      } else if (resumed) {
        note = 'مرحباً بعودتك! تم استرجاع تقدمك السابق لإكمال الرحلة من حيث توقفتِ.';
      }

      await openStudentSession(student, note);
    } catch (err) {
      setEntryError(
        err instanceof Error
          ? err.message.includes('{')
            ? 'تعذّر الاتصال بقاعدة البيانات الآن. تحققي من الاتصال وحاولي مجدداً.'
            : err.message
          : 'حدث خطأ أثناء تسجيل الدخول.'
      );
    } finally {
      setEntryLoading(false);
    }
  };

  const handleResumeFromHint = async () => {
    if (!resumeHint || entryLoading) return;
    setEntryLoading(true);
    setEntryError('');
    try {
      const latest = await fetchStudentById(resumeHint.id);
      if (!latest) {
        setResumeHint(null);
        window.localStorage.removeItem(STORAGE_LAST_STUDENT_ID);
        setEntryError('لم يعد هذا السجل موجوداً. يمكنكِ التسجيل من جديد.');
        return;
      }
      await openStudentSession(latest);
    } catch {
      setEntryError('تعذّر استرجاع السجل السابق الآن.');
    } finally {
      setEntryLoading(false);
    }
  };

  const handleStudentUpdate = (nextStudent: StudentRecord, nextAnswer: AnswerRecord) => {
    setActiveStudent(nextStudent);
    setActiveAnswers((prev) => ({ ...prev, [nextAnswer.questionId]: nextAnswer }));
    setResumeHint(nextStudent);
  };

  const handleScrollToEntry = () => {
    if (view !== 'home') {
      setView('home');
      window.setTimeout(() => {
        document.getElementById('student-entry-form')?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
      return;
    }
    document.getElementById('student-entry-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <ErrorBoundary>
      <div dir="rtl" className="min-h-screen flex flex-col bg-[#F4F7FA] text-slate-900">
        {/* Top Navigation Bar (Strict 3-Zone Single-Line Contract) */}
        <header className="no-print sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6 sm:gap-8">
            {/* Zone 1: Single-line brand wordmark */}
            <button
              type="button"
              onClick={() => setView('home')}
              className="font-display text-lg font-extrabold text-teal-900 tracking-tight whitespace-nowrap shrink-0 cursor-pointer"
            >
              رحلة المهارات الرقمية
            </button>

            {/* Zone 2: Clean single-line text nav links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-slate-600">
              <button
                type="button"
                onClick={() => setView('home')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  view === 'home'
                    ? 'text-teal-800 border-b-2 border-teal-700'
                    : 'hover:text-slate-900'
                }`}
              >
                الرئيسية
              </button>
              <button
                type="button"
                onClick={() => {
                  if (activeStudent) setView('journey');
                  else handleScrollToEntry();
                }}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  view === 'journey'
                    ? 'text-teal-800 border-b-2 border-teal-700'
                    : 'hover:text-slate-900'
                }`}
              >
                خريطة المراحل
              </button>
              <button
                type="button"
                onClick={() => setView('leaderboard')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  view === 'leaderboard'
                    ? 'text-teal-800 border-b-2 border-teal-700'
                    : 'hover:text-slate-900'
                }`}
              >
                لوحة الصدارة
              </button>
              <button
                type="button"
                onClick={() => setView('teacher')}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer ${
                  view === 'teacher'
                    ? 'text-teal-800 border-b-2 border-teal-700'
                    : 'hover:text-slate-900'
                }`}
              >
                بوابة المعلمة
              </button>
            </nav>

            {/* Zone 3: Single primary action button */}
            <button
              type="button"
              onClick={() => {
                if (activeStudent && view !== 'journey') {
                  setView('journey');
                } else if (view === 'journey') {
                  setView('leaderboard');
                } else {
                  handleScrollToEntry();
                }
              }}
              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs sm:text-sm font-bold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeStudent && view !== 'journey'
                ? 'متابعة رحلتي'
                : view === 'journey'
                  ? 'لوحة الصدارة'
                  : 'ابدئي الرحلة'}
            </button>
          </div>
        </header>

        {/* Compact Mobile Secondary Nav */}
        <div className="no-print md:hidden bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-around gap-1 text-xs font-bold">
          {[
            { id: 'home' as const, label: 'الرئيسية', icon: BookOpen },
            { id: 'journey' as const, label: 'المراحل', icon: Compass },
            { id: 'leaderboard' as const, label: 'الصدارة', icon: Trophy },
            { id: 'teacher' as const, label: 'المعلمة', icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'journey' && !activeStudent) handleScrollToEntry();
                  else setView(item.id);
                }}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg whitespace-nowrap cursor-pointer ${
                  active ? 'bg-teal-50 text-teal-800' : 'text-slate-600'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <main className="flex-1">
          {view === 'home' && (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-14 animate-settle">
              {/* Hero Split Grid */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                {/* Right (RTL First): Intro + Student Entry Form */}
                <div className="lg:col-span-6 flex flex-col justify-center gap-6">
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-teal-800 mb-2">
                      {SCHOOL_NAME} · {SUBJECT_LABEL}
                    </p>
                    <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-slate-900 leading-[1.2] mb-4 [text-wrap:balance]">
                      مغامرة تعلّم تفاعلية من أربع مراحل لإتقان المهارات الرقمية
                    </h1>
                    <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                      اكتبي اسمكِ واختاري فصلكِ للبدء في رحلة تعليمية ممتعة تغطي وحدات المنهج الأربع. تُحفظ إجاباتكِ تلقائياً لتصلكِ نتائجكِ مباشرة في لوحة المعلمة وتحصلي على شهادة إنجاز قابلة للطباعة.
                    </p>
                  </div>

                  {/* Resume previous session shortcut */}
                  {resumeHint && (
                    <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-sky-900">
                          رحلة محفوظة على هذا الجهاز
                        </p>
                        <p className="text-sm text-sky-800 mt-0.5">
                          <strong>{resumeHint.name}</strong> ({resumeHint.className}) ·{' '}
                          <span className="tabular-nums">
                            {resumeHint.answeredCount} / {TOTAL_QUESTIONS} سؤال · {getStudentPoints(resumeHint).toLocaleString('en-US')} نقطة
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleResumeFromHint}
                        disabled={entryLoading}
                        className="px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-bold hover:bg-sky-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {resumeHint.status === 'completed' ? 'عرض الشهادة / المراجعة' : 'متابعة الرحلة'}
                      </button>
                    </div>
                  )}

                  {/* Student Registration / Resume Card */}
                  <form
                    id="student-entry-form"
                    onSubmit={handleStudentSubmit}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-lg font-extrabold text-slate-900">
                        دخول الطالبة
                      </h2>
                      <span className="text-xs text-slate-500">جديدة أو متابعة رحلة سابقة</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                      <div className="sm:col-span-7">
                        <label htmlFor="student-name" className="block text-xs font-bold text-slate-700 mb-1.5">
                          اسم الطالبة
                        </label>
                        <input
                          id="student-name"
                          type="text"
                          value={studentName}
                          onChange={(e) => setStudentName(e.target.value)}
                          placeholder="اكتبي اسمكِ الثنائي أو الثلاثي"
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          required
                        />
                      </div>

                      <div className="sm:col-span-5">
                        <label htmlFor="student-class" className="block text-xs font-bold text-slate-700 mb-1.5">
                          الفصل
                        </label>
                        <select
                          id="student-class"
                          value={studentClass}
                          onChange={(e) => setStudentClass(e.target.value as ClassName)}
                          className="w-full px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                        >
                          {CLASS_OPTIONS.map((cls) => (
                            <option key={cls} value={cls}>
                              {cls}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {entryError && (
                      <p className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                        {entryError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={entryLoading}
                      className="w-full py-3 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      <span>{entryLoading ? 'جاري فتح رحلتك...' : 'ابدئي أو أكملي الرحلة الآن'}</span>
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  </form>
                </div>

                {/* Left (RTL Second): Hero Curriculum Artwork */}
                <div className="lg:col-span-6">
                  <div className="h-full min-h-[300px] sm:min-h-[380px] rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm">
                    <SafeImage
                      src={HERO_IMAGE}
                      alt="رحلة المهارات الرقمية للصف الأول المتوسط"
                      className="w-full h-full object-cover"
                      fallbackTitle="رحلة المهارات الرقمية"
                    />
                  </div>
                </div>
              </section>

              {/* Key Features Row */}
              <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 border-y border-slate-200/80 py-6">
                <div>
                  <p className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">{TOTAL_QUESTIONS} سؤالاً</p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">جميع أسئلة ملفات المنهج الأربع</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-amber-700 tabular-nums">
                    {MAX_POINTS.toLocaleString('en-US')} نقطة
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                    +{POINTS_PER_CORRECT} لكل صح · +{STAGE_COMPLETION_BONUS} لكل مرحلة
                  </p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-slate-900">حفظ تلقائي</p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">أكملي رحلتكِ في أي وقت</p>
                </div>
                <div>
                  <p className="font-display text-2xl font-extrabold text-teal-800">شهادة إنجاز</p>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5">قابلة للطباعة باسم الطالبة</p>
                </div>
              </section>

              {/* 4 Curriculum Units Showcase */}
              <section className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                      مراحل الرحلة التعليمية
                    </h2>
                    <p className="text-sm text-slate-600 mt-1">
                      محتوى تفاعلي مبني على منهج المهارات الرقمية للصف الأول المتوسط (الفصل الدراسي الأول)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('leaderboard')}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-800 hover:text-teal-900 cursor-pointer self-start sm:self-auto"
                  >
                    <Trophy className="w-4 h-4" />
                    استعراض لوحة الصدارة
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {UNIT_STAGES.map((stage) => (
                    <article
                      key={stage.id}
                      onClick={handleScrollToEntry}
                      className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors cursor-pointer group"
                    >
                      <div className="aspect-[4/3] bg-slate-50 overflow-hidden">
                        <SafeImage
                          src={stage.image}
                          alt={stage.title}
                          className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                          fallbackTitle={stage.title}
                        />
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <p className={`text-xs font-bold mb-1 tabular-nums ${stage.badgeClass}`}>
                            {stage.shortTitle} · {getQuestionsByStage(stage.id).length} سؤالاً
                          </p>
                          <h3 className="font-display text-base font-bold text-slate-900 leading-snug mb-1">
                            {stage.title}
                          </h3>
                          <p className="text-xs text-slate-600 leading-relaxed">
                            {stage.subtitle}
                          </p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              {/* Quick Secondary Links Strip */}
              <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                      لوحة الصدارة والتنافس
                    </h3>
                    <p className="text-sm text-slate-600">
                      تعرّفي على ترتيب طالبات الصفين 1م / أ و 1م / ب حسب الإنجاز والحل الصحيح.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('leaderboard')}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 text-xs font-bold hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    عرض الترتيب
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900 mb-1">
                      بوابة المعلمة
                    </h3>
                    <p className="text-sm text-slate-600">
                      متابعة مراحل التقدم، مراجعة الإجابات، نقل الطالبات، وحذف السجلات المكررة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('teacher')}
                    className="px-4 py-2.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-900 text-xs font-bold hover:bg-teal-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    دخول المعلمة
                  </button>
                </div>
              </section>
            </div>
          )}

          {view === 'journey' && activeStudent && (
            <>
              {entryBanner && (
                <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6">
                  <div className="bg-sky-50 border border-sky-200 text-sky-900 rounded-xl px-4 py-3 text-sm font-medium flex items-center justify-between gap-3">
                    <span>{entryBanner}</span>
                    <button
                      type="button"
                      onClick={() => setEntryBanner('')}
                      className="text-xs font-bold underline cursor-pointer shrink-0"
                    >
                      إخفاء
                    </button>
                  </div>
                </div>
              )}
              <StudentJourney
                student={activeStudent}
                answers={activeAnswers}
                onStudentUpdate={handleStudentUpdate}
                onOpenCertificate={() => {
                  setCertStudent(activeStudent);
                  setCertReturnView('journey');
                  setView('certificate');
                }}
                onExitStudent={() => {
                  setView('home');
                  setEntryBanner('');
                }}
              />
            </>
          )}

          {view === 'leaderboard' && <LeaderboardView />}

          {view === 'teacher' && (
            <TeacherDashboard
              authUser={authUser}
              onViewCertificate={(stu) => {
                setCertStudent(stu);
                setCertReturnView('teacher');
                setView('certificate');
              }}
            />
          )}

          {view === 'certificate' && certStudent && (
            <CertificateView
              student={certStudent}
              backLabel={certReturnView === 'teacher' ? 'العودة للوحة المعلمة' : 'العودة لخريطة الرحلة'}
              onBack={() => setView(certReturnView)}
            />
          )}
        </main>

        {/* Footer with required teacher & school credit */}
        <footer className="no-print bg-white border-t border-slate-200 mt-12">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600">
            <p className="font-semibold text-slate-800 flex items-center gap-2">
              <Award className="w-4 h-4 text-teal-700 shrink-0" />
              إعداد معلمة المهارات الرقمية ب{SCHOOL_NAME} / {TEACHER_NAME}
            </p>
            <div className="flex items-center gap-4 text-xs text-slate-500">
              <span>{SUBJECT_LABEL}</span>
            </div>
          </div>
        </footer>
      </div>
    </ErrorBoundary>
  );
}
