import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CheckCircle2,
  Download,
  Eye,
  LogIn,
  LogOut,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  QUESTIONS,
  SCHOOL_NAME,
  TEACHER_NAME,
  TOTAL_QUESTIONS,
  UNIT_STAGES,
} from '../data/questions';
import {
  findDuplicateGroups,
  formatShortDateTimeArabic,
  getGradeLabel,
  getStudentPoints,
} from '../lib/arabic';
import {
  checkIsAdminUser,
  deleteMultipleStudentsWithAnswers,
  deleteStudentWithAnswers,
  fetchStudentAnswers,
  signInTeacherWithGoogle,
  signOutTeacher,
  subscribeStudentsForTeacher,
  transferStudentClass,
} from '../lib/firebase';
import { CLASS_OPTIONS, type AnswerRecord, type ClassName, type StudentRecord } from '../types/curriculum';
import { LeaderboardView } from './LeaderboardView';

interface TeacherDashboardProps {
  authUser: User | null;
  onViewCertificate: (student: StudentRecord) => void;
}

type TeacherTab = 'progress' | 'answers' | 'leaderboard' | 'duplicates';

export function TeacherDashboard({
  authUser,
  onViewCertificate,
}: TeacherDashboardProps) {
  const [entered, setEntered] = useState(false);
  const [teacherNameInput, setTeacherNameInput] = useState(TEACHER_NAME);
  const [selectedClass, setSelectedClass] = useState<'ALL' | ClassName>('ALL');
  const [activeTab, setActiveTab] = useState<TeacherTab>('progress');
  const [searchQuery, setSearchQuery] = useState('');

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Answers inspector drawer
  const [inspectStudent, setInspectStudent] = useState<StudentRecord | null>(null);
  const [inspectAnswers, setInspectAnswers] = useState<Record<string, AnswerRecord>>({});
  const [inspectLoading, setInspectLoading] = useState(false);

  // Confirmation modal (avoid window.confirm in iframe)
  const [confirmDelete, setConfirmDelete] = useState<StudentRecord | null>(null);
  const [confirmCleanupAll, setConfirmCleanupAll] = useState(false);

  useEffect(() => {
    let active = true;
    checkIsAdminUser(authUser).then((ok) => {
      if (active) setIsAdmin(ok);
    });
    return () => {
      active = false;
    };
  }, [authUser]);

  useEffect(() => {
    if (!entered) return;
    setLoading(true);
    const unsub = subscribeStudentsForTeacher(
      selectedClass,
      (list) => {
        setStudents(list);
        setLoading(false);
      },
      () => {
        setNotice({ type: 'error', text: 'تعذّر تحميل بيانات الطالبات من قاعدة البيانات.' });
        setLoading(false);
      }
    );
    return unsub;
  }, [entered, selectedClass]);

  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.className.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  const duplicateGroups = useMemo(() => findDuplicateGroups(students), [students]);

  const stats = useMemo(() => {
    const total = students.length;
    const completed = students.filter((s) => s.status === 'completed').length;
    const avgPercent =
      total > 0
        ? Math.round(students.reduce((acc, s) => acc + s.scorePercent, 0) / total)
        : 0;
    const extraDupCount = duplicateGroups.reduce(
      (sum, g) => sum + (g.records.length - 1),
      0
    );
    return { total, completed, avgPercent, extraDupCount };
  }, [students, duplicateGroups]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 5000);
  };

  const handleTeacherSignIn = async () => {
    try {
      const user = await signInTeacherWithGoogle();
      const ok = await checkIsAdminUser(user);
      setIsAdmin(ok);
      if (ok) {
        showMessage('success', 'تم التحقق من صلاحية المعلمة بنجاح. يمكنك الآن الحذف ونقل الطالبات.');
      } else {
        showMessage('error', 'هذا الحساب غير مسجل كحساب معلمة مخوّل للتعديل والحذف.');
      }
    } catch {
      showMessage('error', 'لم يتم إكمال تسجيل الدخول بحساب Google.');
    }
  };

  const ensureAdminOrPrompt = (): boolean => {
    if (!isAdmin) {
      showMessage(
        'error',
        'لتنفيذ الحذف أو نقل الطالبات، يرجى أولاً الضغط على «تسجيل دخول المعلمة» أعلى اللوحة.'
      );
      return false;
    }
    return true;
  };

  const handleInspectStudent = async (stu: StudentRecord) => {
    setInspectStudent(stu);
    setInspectLoading(true);
    setInspectAnswers({});
    try {
      const data = await fetchStudentAnswers(stu.id);
      setInspectAnswers(data);
    } catch {
      showMessage('error', 'تعذّر تحميل تفاصيل إجابات الطالبة.');
    } finally {
      setInspectLoading(false);
    }
  };

  const handleTransfer = async (stu: StudentRecord) => {
    if (!ensureAdminOrPrompt()) return;
    const targetClass: ClassName = stu.className === '1م / أ' ? '1م / ب' : '1م / أ';
    setBusyId(stu.id);
    try {
      await transferStudentClass(stu.id, targetClass);
      showMessage('success', `تم نقل الطالبة «${stu.name}» من ${stu.className} إلى ${targetClass}.`);
    } catch {
      showMessage('error', 'تعذّر نقل الطالبة. تحققي من صلاحية الحساب واتصال الإنترنت.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDeleteStudent = async () => {
    if (!confirmDelete || !ensureAdminOrPrompt()) return;
    const stu = confirmDelete;
    setConfirmDelete(null);
    setBusyId(stu.id);
    try {
      const removedAnswers = await deleteStudentWithAnswers(stu.id);
      if (inspectStudent?.id === stu.id) setInspectStudent(null);
      showMessage(
        'success',
        `تم حذف الطالبة «${stu.name}» مع جميع إجاباتها (${removedAnswers} إجابة).`
      );
    } catch {
      showMessage('error', 'تعذّر حذف الطالبة. تأكدي من تسجيل دخول حساب المعلمة المعتمد.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCleanupAllDuplicates = async () => {
    if (!ensureAdminOrPrompt()) return;
    setConfirmCleanupAll(false);
    const idsToDelete: string[] = [];
    for (const group of duplicateGroups) {
      for (const rec of group.records) {
        if (rec.id !== group.recommendedKeepId) {
          idsToDelete.push(rec.id);
        }
      }
    }
    if (idsToDelete.length === 0) return;
    setBusyId('bulk_cleanup');
    try {
      const count = await deleteMultipleStudentsWithAnswers(idsToDelete);
      showMessage('success', `تم تنظيف الأسماء المكررة وحذف ${count} سجل مكرر مع إجاباتهم.`);
    } catch {
      showMessage('error', 'تعذّر إتمام حذف السجلات المكررة.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'اسم الطالبة',
      'الفصل',
      'المراحل المكتملة',
      'مجموع النقاط',
      'عدد الأسئلة المجابة',
      'الإجابات الصحيحة',
      'النسبة المئوية',
      'التقدير',
      'الحالة',
    ];
    const rows = filteredStudents.map((s) => [
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.className}"`,
      `${s.completedStages.length}/4`,
      `${getStudentPoints(s)}`,
      `${s.answeredCount}/${TOTAL_QUESTIONS}`,
      `${s.correctCount}`,
      `${s.scorePercent}%`,
      `"${getGradeLabel(s.scorePercent)}"`,
      `"${s.status === 'completed' ? 'مكتملة' : 'قيد الإنجاز'}"`,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `نتائج_المهارات_الرقمية_${selectedClass === 'ALL' ? 'جميع_الفصول' : selectedClass.replace(/\s|\//g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ================= TEACHER LOGIN GATE =================
  if (!entered) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-12 animate-settle">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h1 className="font-display text-2xl font-extrabold text-slate-900">
              بوابة المعلمة
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              {SCHOOL_NAME} · متابعة تقدم الطالبات والإجابات ولوحة الصدارة
            </p>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (teacherNameInput.trim().length < 2) {
                showMessage('error', 'يرجى كتابة اسم المعلمة أولاً.');
                return;
              }
              setEntered(true);
            }}
          >
            <div>
              <label htmlFor="teacher-name" className="block text-sm font-bold text-slate-800 mb-1.5">
                اسم المعلمة
              </label>
              <input
                id="teacher-name"
                type="text"
                value={teacherNameInput}
                onChange={(e) => setTeacherNameInput(e.target.value)}
                placeholder="مثال: أسماء قيسي"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                required
              />
            </div>

            <div>
              <label htmlFor="teacher-class" className="block text-sm font-bold text-slate-800 mb-1.5">
                اختيار الفصل
              </label>
              <select
                id="teacher-class"
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value as 'ALL' | ClassName)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="ALL">جميع الفصول (1م / أ و 1م / ب)</option>
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition-colors cursor-pointer"
            >
              الدخول إلى صفحة المتابعة
            </button>
          </form>

          <div className="pt-5 border-t border-slate-100 text-center space-y-2.5">
            {isAdmin ? (
              <p className="text-xs text-emerald-700 font-semibold flex items-center justify-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                حساب المعلمة موثّق ({authUser?.email})
              </p>
            ) : (
              <>
                <p className="text-xs text-slate-500 leading-relaxed">
                  لتفعيل صلاحيات حذف الطالبات وحذف المكررات ونقل الفصول، سجّلي الدخول بحساب المعلمة المعتمد.
                </p>
                <button
                  type="button"
                  onClick={handleTeacherSignIn}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-800 text-xs font-bold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  تسجيل دخول المعلمة بحساب Google
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ================= TEACHER DASHBOARD =================
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 animate-settle space-y-6">
      {/* Header Row */}
      <section className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
            <span>{SCHOOL_NAME}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedClass === 'ALL' ? 'جميع الفصول' : `الفصل ${selectedClass}`}</span>
            <span aria-hidden="true">·</span>
            <span className={isAdmin ? 'text-emerald-700 font-bold' : 'text-amber-700 font-semibold'}>
              {isAdmin ? 'وضع الإدارة الكامل' : 'وضع المشاهدة فقط'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
            لوحة المعلمة · {teacherNameInput}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!isAdmin ? (
            <button
              type="button"
              onClick={handleTeacherSignIn}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              تفعيل صلاحيات التعديل (Google)
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await signOutTeacher();
                setIsAdmin(false);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              تسجيل خروج الحساب
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredStudents.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            تصدير Excel (CSV)
          </button>

          <button
            type="button"
            onClick={() => setEntered(false)}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            تغيير الفصل
          </button>
        </div>
      </section>

      {notice && (
        <div
          className={`rounded-xl px-4 py-3 text-sm border flex items-center justify-between gap-3 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-current opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 mb-1">إجمالي الطالبات</p>
          <p className="text-3xl font-extrabold text-slate-900 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 mb-1">أكملن الرحلة</p>
          <p className="text-3xl font-extrabold text-emerald-700 tabular-nums">{stats.completed}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 mb-1">متوسط الدرجات</p>
          <p className="text-3xl font-extrabold text-teal-800 tabular-nums">{stats.avgPercent}%</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <p className="text-xs text-slate-500 mb-1">سجلات مكررة مكتشفة</p>
          <p className={`text-3xl font-extrabold tabular-nums ${stats.extraDupCount > 0 ? 'text-amber-700' : 'text-slate-900'}`}>
            {stats.extraDupCount}
          </p>
        </div>
      </div>

      {/* Toolbar: Tabs + Class Segmented Filter + Search */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
          {[
            { id: 'progress' as const, label: 'مراحل تقدم الطالبات' },
            { id: 'answers' as const, label: 'إجابات الطالبات' },
            { id: 'leaderboard' as const, label: 'لوحة الصدارة' },
            { id: 'duplicates' as const, label: `الأسماء المكررة (${stats.extraDupCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setSelectedClass('ALL')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                selectedClass === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              الكل
            </button>
            {CLASS_OPTIONS.map((cls) => (
              <button
                key={cls}
                type="button"
                onClick={() => setSelectedClass(cls)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                  selectedClass === cls ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                {cls}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحثي باسم الطالبة..."
              className="w-full sm:w-56 pr-9 pl-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>
      </div>

      {/* TAB CONTENT */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          جاري تحميل بيانات الطالبات...
        </div>
      ) : activeTab === 'leaderboard' ? (
        <LeaderboardView compact preloadedStudents={students} />
      ) : activeTab === 'duplicates' ? (
        <section className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                اكتشاف وحذف أسماء الطالبات المكررة
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">
                يقترح النظام الاحتفاظ بالسجل الأعلى تقدماً ودرجة، وحذف السجلات المكررة مع جميع إجاباتها.
              </p>
            </div>
            {duplicateGroups.length > 0 && (
              <button
                type="button"
                disabled={busyId === 'bulk_cleanup'}
                onClick={() => {
                  if (!ensureAdminOrPrompt()) return;
                  setConfirmCleanupAll(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                حذف جميع المكررات ({stats.extraDupCount})
              </button>
            )}
          </div>

          {duplicateGroups.length === 0 ? (
            <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl">
              <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2" />
              <p className="font-bold text-slate-800">لا توجد أسماء مكررة حالياً</p>
              <p className="text-xs text-slate-500 mt-1">جميع أسماء الطالبات المسجلة فريدة ونظيفة.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {duplicateGroups.map((group) => (
                <div
                  key={group.normalizedName}
                  className="border border-slate-200 rounded-xl overflow-hidden"
                >
                  <div className="bg-amber-50/70 px-4 py-3 border-b border-amber-100 flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-amber-950">
                      {group.displayName} · {group.records.length} سجلات متطابقة
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {group.records.map((rec) => {
                      const isRecommended = rec.id === group.recommendedKeepId;
                      return (
                        <div
                          key={rec.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2 text-sm">
                              <span className="font-bold text-slate-900">{rec.name}</span>
                              <span className="text-slate-400">·</span>
                              <span className="text-slate-600">{rec.className}</span>
                              <span className="text-slate-400">·</span>
                              <span className={isRecommended ? 'text-emerald-700 font-bold text-xs' : 'text-amber-700 font-semibold text-xs'}>
                                {isRecommended ? 'موصى بالاحتفاظ به' : 'سجل مكرر'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 tabular-nums">
                              التقدم: {rec.answeredCount}/{TOTAL_QUESTIONS} سؤال · النقاط: {getStudentPoints(rec).toLocaleString('en-US')} · الصحيح: {rec.correctCount} ({rec.scorePercent}%) · آخر تحديث: {formatShortDateTimeArabic(rec.updatedAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleInspectStudent(rec)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                            >
                              معاينة
                            </button>
                            <button
                              type="button"
                              disabled={busyId === rec.id}
                              onClick={() => {
                                if (!ensureAdminOrPrompt()) return;
                                setConfirmDelete(rec);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف السجل
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        /* PROGRESS & ANSWERS TABLES */
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {filteredStudents.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="w-10 h-10 text-slate-300 mx-auto mb-3" />
              <p className="font-bold text-slate-800 mb-1">لا توجد طالبات مطابقة</p>
              <p className="text-sm text-slate-500">
                غيّري كلمة البحث أو اختيار الفصل لعرض السجلات.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">اسم الطالبة</th>
                    <th className="py-3.5 px-4 font-bold">الفصل</th>
                    <th className="py-3.5 px-4 font-bold">
                      {activeTab === 'progress' ? 'تقدم المراحل' : 'ملخص الإجابات'}
                    </th>
                    <th className="py-3.5 px-4 font-bold">النقاط</th>
                    <th className="py-3.5 px-4 font-bold">النتيجة</th>
                    <th className="py-3.5 px-4 font-bold">الحالة</th>
                    <th className="py-3.5 px-4 font-bold">إجراءات المعلمة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu) => {
                    const pct = Math.round((stu.answeredCount / TOTAL_QUESTIONS) * 100);
                    return (
                      <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-4 font-bold text-slate-900 whitespace-nowrap">
                          {stu.name}
                        </td>
                        <td className="py-4 px-4 text-slate-700 whitespace-nowrap">
                          {stu.className}
                        </td>
                        <td className="py-4 px-4 min-w-[200px]">
                          {activeTab === 'progress' ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                                <span>{stu.completedStages.length} / 4 مراحل</span>
                                <span>{pct}%</span>
                              </div>
                              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-teal-600 rounded-full"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <div className="text-xs text-slate-600 tabular-nums space-y-0.5">
                              <p>مجاب: <strong>{stu.answeredCount}</strong> / {TOTAL_QUESTIONS}</p>
                              <p className="text-emerald-700">
                                صحيح: <strong>{stu.correctCount}</strong> · خطأ:{' '}
                                <strong className="text-rose-700">
                                  {Math.max(0, stu.answeredCount - stu.correctCount)}
                                </strong>
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap tabular-nums font-extrabold text-amber-700">
                          {getStudentPoints(stu).toLocaleString('en-US')}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap tabular-nums">
                          <span className="font-extrabold text-slate-900">{stu.scorePercent}%</span>
                          <span className="block text-xs text-slate-500">
                            {getGradeLabel(stu.scorePercent)}
                          </span>
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap text-xs">
                          {stu.status === 'completed' ? (
                            <span className="text-emerald-700 font-bold">مكتملة</span>
                          ) : (
                            <span className="text-amber-700 font-semibold">
                              المرحلة {Math.min(stu.currentStage + 1, 4)}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleInspectStudent(stu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                              title="عرض جميع الإجابات"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              الإجابات
                            </button>

                            {stu.status === 'completed' && (
                              <button
                                type="button"
                                onClick={() => onViewCertificate(stu)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
                                title="عرض وطباعة الشهادة"
                              >
                                <Award className="w-3.5 h-3.5" />
                                الشهادة
                              </button>
                            )}

                            <button
                              type="button"
                              disabled={busyId === stu.id}
                              onClick={() => handleTransfer(stu)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-200 bg-sky-50 text-xs font-bold text-sky-800 hover:bg-sky-100 disabled:opacity-50 cursor-pointer"
                              title={`نقل إلى ${stu.className === '1م / أ' ? '1م / ب' : '1م / أ'}`}
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              نقل إلى {stu.className === '1م / أ' ? 'ب' : 'أ'}
                            </button>

                            <button
                              type="button"
                              disabled={busyId === stu.id}
                              onClick={() => {
                                if (!ensureAdminOrPrompt()) return;
                                setConfirmDelete(stu);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50 cursor-pointer"
                              title="حذف الطالبة مع جميع إجاباتها"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              حذف
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Answers Inspection Drawer */}
      {inspectStudent && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex justify-start"
          onClick={() => setInspectStudent(null)}
        >
          <div
            className="w-full max-w-2xl bg-white h-full shadow-2xl overflow-y-auto p-6 space-y-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs text-slate-500 mb-1 tabular-nums">
                  {inspectStudent.className} · {inspectStudent.answeredCount}/{TOTAL_QUESTIONS} سؤال · {getStudentPoints(inspectStudent).toLocaleString('en-US')} نقطة · {inspectStudent.scorePercent}%
                </p>
                <h2 className="font-display text-xl font-extrabold text-slate-900">
                  إجابات الطالبة: {inspectStudent.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setInspectStudent(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {inspectLoading ? (
              <div className="py-12 text-center text-sm text-slate-500">
                جاري تحميل تفاصيل الإجابات...
              </div>
            ) : (
              <div className="space-y-6">
                {UNIT_STAGES.map((stage) => {
                  const stageQs = QUESTIONS.filter((q) => q.stageId === stage.id);
                  return (
                    <div key={stage.id} className="space-y-2.5">
                      <h3 className={`font-display text-base font-bold ${stage.textClass}`}>
                        {stage.title}
                      </h3>
                      <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                        {stageQs.map((q, idx) => {
                          const ans = inspectAnswers[q.id];
                          return (
                            <div key={q.id} className="p-3.5 text-sm bg-white">
                              <div className="flex items-start justify-between gap-2 mb-1">
                                <p className="font-semibold text-slate-900 leading-snug">
                                  {idx + 1}. {q.prompt}
                                </p>
                                {ans ? (
                                  ans.isCorrect ? (
                                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  ) : (
                                    <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                                  )
                                ) : (
                                  <span className="text-xs text-slate-400 shrink-0">لم تُجب</span>
                                )}
                              </div>
                              {ans && (
                                <div className="text-xs space-y-0.5 mt-1">
                                  <p className={ans.isCorrect ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
                                    إجابة الطالبة: {q.options[ans.selectedIndex]}
                                  </p>
                                  {!ans.isCorrect && (
                                    <p className="text-slate-600">
                                      الإجابة الصحيحة: {q.options[q.correctIndex]}
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Single Student Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              تأكيد حذف الطالبة
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              هل أنتِ متأكدة من حذف الطالبة <strong className="text-slate-900">«{confirmDelete.name}»</strong> ({confirmDelete.className}) مع جميع إجاباتها نهائياً؟ لا يمكن التراجع عن هذا الإجراء.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteStudent}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 cursor-pointer"
              >
                نعم، حذف الطالبة وإجاباتها
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Duplicate Cleanup Confirmation Modal */}
      {confirmCleanupAll && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-extrabold text-slate-900">
              تأكيد حذف الأسماء المكررة
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              سيتم حذف <strong>{stats.extraDupCount}</strong> سجل مكرر مع جميع إجاباتهم، مع الاحتفاظ بالسجل الأعلى تقدماً ودرجة لكل طالبة.
            </p>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCleanupAll(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleCleanupAllDuplicates}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 cursor-pointer"
              >
                حذف المكررات الآن
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
