import { ArrowRight, Printer } from 'lucide-react';
import { CERTIFICATE_SEAL_IMAGE, SCHOOL_NAME, TEACHER_NAME } from '../data/questions';
import { formatTimestampArabic, getGradeLabel, getGradeRank, getStudentPoints } from '../lib/arabic';
import type { StudentRecord } from '../types/curriculum';
import { SafeImage } from './SafeImage';

interface CertificateViewProps {
  student: StudentRecord;
  onBack: () => void;
  backLabel?: string;
}

export function CertificateView({
  student,
  onBack,
  backLabel = 'العودة إلى الرحلة',
}: CertificateViewProps) {
  const gradeLabel = getGradeLabel(student.scorePercent);
  const rankTitle = getGradeRank(student.scorePercent);
  const dateText = formatTimestampArabic(student.completedAt ?? student.updatedAt ?? new Date());

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 animate-settle">
      <div className="no-print flex flex-wrap items-center justify-between gap-4 mb-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" />
          {backLabel}
        </button>

        <button
          type="button"
          onClick={handlePrint}
          className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 text-white text-sm font-bold hover:bg-teal-800 transition-colors cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          طباعة الشهادة أو حفظها PDF
        </button>
      </div>

      {/* Printable Certificate Canvas */}
      <div className="print-only-cert">
        <div
          dir="rtl"
          className="print-cert-sheet relative bg-white rounded-2xl border-2 border-teal-800/80 shadow-lg p-3 sm:p-5 overflow-hidden"
        >
          <div className="relative border border-amber-500/80 rounded-xl px-6 sm:px-14 py-10 sm:py-12 text-center bg-gradient-to-b from-[#FCFDFD] via-white to-[#F7FAFA]">
            {/* Corner ornaments */}
            <div className="pointer-events-none absolute top-3 right-3 w-8 h-8 border-t-2 border-r-2 border-amber-500/80" />
            <div className="pointer-events-none absolute top-3 left-3 w-8 h-8 border-t-2 border-l-2 border-amber-500/80" />
            <div className="pointer-events-none absolute bottom-3 right-3 w-8 h-8 border-b-2 border-r-2 border-amber-500/80" />
            <div className="pointer-events-none absolute bottom-3 left-3 w-8 h-8 border-b-2 border-l-2 border-amber-500/80" />

            <p className="text-xs sm:text-sm font-semibold text-teal-800 tracking-wide mb-2">
              المملكة العربية السعودية · وزارة التعليم · {SCHOOL_NAME}
            </p>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-teal-900 mb-2">
              شهادة شكر وإنجاز
            </h1>
            <p className="text-sm sm:text-base font-semibold text-amber-700 mb-7">
              رحلة المهارات الرقمية التفاعلية · الصف الأول المتوسط
            </p>

            <div className="w-24 h-24 sm:w-28 sm:h-28 mx-auto mb-6">
              <SafeImage
                src={CERTIFICATE_SEAL_IMAGE}
                alt="ختم شهادة الإنجاز"
                className="w-full h-full object-contain mix-blend-multiply"
                fallbackTitle="ختم التميز"
              />
            </div>

            <p className="text-base sm:text-lg text-slate-600 mb-3">
              تُمنح هذه الشهادة بكل فخر واعتزاز إلى الطالبة المتألقة:
            </p>

            <div className="inline-block border-b-2 border-amber-500 px-8 pb-2 mb-5">
              <p className="font-display text-2xl sm:text-4xl font-extrabold text-slate-900">
                {student.name}
              </p>
            </div>

            <p className="max-w-2xl mx-auto text-sm sm:text-lg text-slate-700 leading-relaxed mb-8">
              من الصف <strong className="text-teal-900">{student.className}</strong>، وذلك لإتمامها جميع مراحل رحلة
              <strong className="text-teal-900"> المهارات الرقمية (الفصل الدراسي الأول)</strong> بنجاح وتفوق، محققةً لقب{' '}
              <strong className="text-amber-700">{rankTitle}</strong> بتقدير{' '}
              <strong className="text-teal-900">{gradeLabel}</strong> وبنتيجة{' '}
              <strong className="text-teal-900 tabular-nums">{student.correctCount}</strong> من{' '}
              <strong className="text-teal-900 tabular-nums">{student.totalQuestions}</strong> ({student.scorePercent}%).
            </p>

            <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto pt-6 border-t border-slate-200 text-xs sm:text-sm">
              <div className="text-center">
                <p className="text-slate-500 mb-1">التاريخ</p>
                <p className="font-bold text-slate-900 tabular-nums">{dateText}</p>
              </div>
              <div className="text-center">
                <p className="text-slate-500 mb-1">النتيجة والنقاط</p>
                <p className="font-bold text-teal-800 tabular-nums">
                  {student.scorePercent}% · {getStudentPoints(student).toLocaleString('en-US')} نقطة
                </p>
              </div>
              <div className="text-center">
                <p className="text-slate-500 mb-1">معلمة المهارات الرقمية</p>
                <p className="font-bold text-slate-900">{TEACHER_NAME}</p>
              </div>
            </div>

            <p className="mt-8 text-xs text-slate-500">
              مع أطيب التمنيات بدوام التوفيق والتميز الرقمي · إعداد معلمة المهارات الرقمية ب{SCHOOL_NAME} / {TEACHER_NAME}
            </p>
          </div>
        </div>
      </div>

      <p className="no-print text-center text-xs text-slate-500 mt-4">
        نصيحة: عند الضغط على «طباعة الشهادة»، يمكنكِ اختيار «حفظ بتنسيق PDF» أو طباعتها مباشرة بالاتجاه الأفقي (Landscape).
      </p>
    </div>
  );
}
