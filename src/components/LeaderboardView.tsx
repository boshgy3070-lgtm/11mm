import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Trophy } from 'lucide-react';
import { TOTAL_QUESTIONS } from '../data/questions';
import { sortStudentsLeaderboard, getStudentPoints } from '../lib/arabic';
import { subscribeStudentsForTeacher } from '../lib/firebase';
import { CLASS_OPTIONS, type ClassName, type StudentRecord } from '../types/curriculum';

interface LeaderboardViewProps {
  compact?: boolean;
  preloadedStudents?: StudentRecord[];
}

export function LeaderboardView({
  compact = false,
  preloadedStudents,
}: LeaderboardViewProps) {
  const [classFilter, setClassFilter] = useState<'ALL' | ClassName>('ALL');
  const [students, setStudents] = useState<StudentRecord[]>(preloadedStudents ?? []);
  const [loading, setLoading] = useState(!preloadedStudents);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (preloadedStudents) {
      setStudents(preloadedStudents);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg('');
    const unsub = subscribeStudentsForTeacher(
      'ALL',
      (data) => {
        setStudents(data);
        setLoading(false);
      },
      () => {
        setErrorMsg('تعذّر تحميل لوحة الصدارة حالياً. يرجى المحاولة لاحقاً.');
        setLoading(false);
      }
    );
    return unsub;
  }, [preloadedStudents]);

  const ranked = useMemo(() => {
    const filtered =
      classFilter === 'ALL'
        ? students
        : students.filter((s) => s.className === classFilter);
    return sortStudentsLeaderboard(filtered);
  }, [students, classFilter]);

  const topThree = ranked.slice(0, 3);

  return (
    <div className={compact ? 'space-y-6' : 'max-w-6xl mx-auto px-4 sm:px-6 py-8 animate-settle space-y-8'}>
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className={compact ? 'font-display text-xl font-bold text-slate-900' : 'font-display text-2xl sm:text-3xl font-extrabold text-slate-900'}>
            لوحة الصدارة والتميز
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            تُرتّب الطالبات تلقائياً حسب إتمام الرحلة ثم مجموع النقاط والإجابات الصحيحة
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setClassFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              classFilter === 'ALL' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            جميع الفصول
          </button>
          {CLASS_OPTIONS.map((cls) => (
            <button
              key={cls}
              type="button"
              onClick={() => setClassFilter(cls)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                classFilter === cls ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cls}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          جاري تحديث لوحة الصدارة...
        </div>
      ) : errorMsg ? (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-sm text-rose-800 text-center">
          {errorMsg}
        </div>
      ) : ranked.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
          <Trophy className="w-10 h-10 text-slate-300 mx-auto mb-3" />
          <p className="font-bold text-slate-800 mb-1">لا توجد نتائج مسجلة بعد</p>
          <p className="text-sm text-slate-500">
            عندما تبدأ الطالبات حل الأسئلة ستظهر أسماؤهن ومراكزهن هنا مباشرة.
          </p>
        </div>
      ) : (
        <>
          {/* Top 3 Podium */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {topThree.map((stu, idx) => {
              const accents = [
                {
                  border: 'border-amber-300 bg-gradient-to-b from-amber-50/70 to-white',
                  badge: 'text-amber-700',
                  label: 'المركز الأول',
                },
                {
                  border: 'border-slate-300 bg-gradient-to-b from-slate-50 to-white',
                  badge: 'text-slate-600',
                  label: 'المركز الثاني',
                },
                {
                  border: 'border-orange-200 bg-gradient-to-b from-orange-50/50 to-white',
                  badge: 'text-orange-700',
                  label: 'المركز الثالث',
                },
              ][idx];

              return (
                <div
                  key={stu.id}
                  className={`border rounded-2xl p-5 flex flex-col justify-between gap-4 ${accents.border}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-extrabold ${accents.badge}`}>
                      {accents.label}
                    </span>
                    <Trophy className={`w-5 h-5 ${accents.badge}`} />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-slate-900 truncate">
                      {stu.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">{stu.className}</p>
                  </div>
                  <div className="pt-3 border-t border-slate-200/70 flex items-center justify-between text-sm">
                    <span className="font-extrabold text-amber-700 tabular-nums">
                      {getStudentPoints(stu).toLocaleString('en-US')} نقطة
                    </span>
                    <span className="font-bold text-teal-800 tabular-nums">
                      {stu.correctCount}/{TOTAL_QUESTIONS} · {stu.scorePercent}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full Ranking Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="py-3.5 px-4 font-bold">الترتيب</th>
                    <th className="py-3.5 px-4 font-bold">اسم الطالبة</th>
                    <th className="py-3.5 px-4 font-bold">الفصل</th>
                    <th className="py-3.5 px-4 font-bold">المراحل</th>
                    <th className="py-3.5 px-4 font-bold">النقاط</th>
                    <th className="py-3.5 px-4 font-bold">الإجابات الصحيحة</th>
                    <th className="py-3.5 px-4 font-bold">النسبة</th>
                    <th className="py-3.5 px-4 font-bold">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ranked.map((stu, idx) => (
                    <tr key={stu.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 font-extrabold tabular-nums text-slate-700">
                        #{idx + 1}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                        {stu.name}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 whitespace-nowrap">
                        {stu.className}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {stu.completedStages.length} / 4
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-amber-700 tabular-nums whitespace-nowrap">
                        {getStudentPoints(stu).toLocaleString('en-US')}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                        {stu.correctCount} / {TOTAL_QUESTIONS}
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-slate-900 tabular-nums whitespace-nowrap">
                        {stu.scorePercent}%
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {stu.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            مكتملة
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            قيد الإنجاز ({stu.answeredCount}/{TOTAL_QUESTIONS})
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
