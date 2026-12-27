import type { Question, StageId, UnitStage } from '../types/curriculum';
import { UNIT1_QUESTIONS } from './units/unit1';
import { UNIT2_QUESTIONS } from './units/unit2';
import { UNIT3_QUESTIONS } from './units/unit3';
import { UNIT4_QUESTIONS } from './units/unit4';

export const HERO_IMAGE = '/src/assets/images/hero_digital_skills_1798398213131.jpg';
export const CERTIFICATE_SEAL_IMAGE = '/src/assets/images/cert_achievement_badge_1798398216556.jpg';

export const TEACHER_NAME = 'أسماء قيسي';
export const SCHOOL_NAME = 'متوسطة ديحمة';
export const SUBJECT_LABEL = 'المهارات الرقمية · الصف الأول المتوسط · الفصل الدراسي الأول';
export const ADMIN_EMAIL = 'asab333asab@gmail.com';

export const POINTS_PER_CORRECT = 10;
export const STAGE_COMPLETION_BONUS = 50;

export const UNIT_STAGES: UnitStage[] = [
  {
    id: 'unit1',
    index: 0,
    shortTitle: 'المرحلة ١',
    title: 'الوحدة الأولى: تعلم الأساسيات',
    subtitle: 'أجهزة الحاسب، نظام التشغيل، وإعداداته الأساسية',
    image: '/src/assets/images/unit_basics_hardware_1798398212789.jpg',
    accentHex: '#0284C7',
    softBgClass: 'bg-sky-50',
    borderClass: 'border-sky-200',
    textClass: 'text-sky-800',
    badgeClass: 'text-sky-700',
    buttonClass: 'bg-sky-700 hover:bg-sky-800 text-white',
    lessons: ['أجهزة الحاسب', 'نظام التشغيل', 'إعدادات نظام التشغيل الأساسية'],
  },
  {
    id: 'unit2',
    index: 1,
    shortTitle: 'المرحلة ٢',
    title: 'الوحدة الثانية: معالجة النصوص المتقدمة',
    subtitle: 'التنسيق المتقدم، دمج المراسلات، وإتمام عملية الدمج',
    image: '/src/assets/images/unit_word_processing_1798398213587.jpg',
    accentHex: '#4F46E5',
    softBgClass: 'bg-indigo-50',
    borderClass: 'border-indigo-200',
    textClass: 'text-indigo-800',
    badgeClass: 'text-indigo-700',
    buttonClass: 'bg-indigo-700 hover:bg-indigo-800 text-white',
    lessons: ['التنسيق المتقدم', 'دمج المراسلات', 'إتمام عملية الدمج'],
  },
  {
    id: 'unit3',
    index: 2,
    shortTitle: 'المرحلة ٣',
    title: 'الوحدة الثالثة: التنسيق المتقدم والدوال',
    subtitle: 'تنسيق جداول إكسل المالية والتاريخ والدوال المتقدمة',
    image: '/src/assets/images/unit_excel_functions_1798398214329.jpg',
    accentHex: '#059669',
    softBgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    textClass: 'text-emerald-800',
    badgeClass: 'text-emerald-700',
    buttonClass: 'bg-emerald-700 hover:bg-emerald-800 text-white',
    lessons: ['التنسيق المتقدم', 'الدوال المتقدمة'],
  },
  {
    id: 'unit4',
    index: 3,
    shortTitle: 'المرحلة ٤',
    title: 'الوحدة الرابعة: البرمجة مع بايثون',
    subtitle: 'الخوارزميات، المتغيرات، المعاملات، والرسم بالسلحفاة',
    image: '/src/assets/images/unit_python_turtle_1798398215063.jpg',
    accentHex: '#0F766E',
    softBgClass: 'bg-teal-50',
    borderClass: 'border-teal-200',
    textClass: 'text-teal-800',
    badgeClass: 'text-teal-700',
    buttonClass: 'bg-teal-700 hover:bg-teal-800 text-white',
    lessons: ['ما البرنامج؟', 'المتغيرات والثوابت', 'إدخال البيانات', 'المعاملات في بايثون', 'الرسم باستخدام البرمجة'],
  },
];

export const QUESTIONS: Question[] = [
  ...UNIT1_QUESTIONS,
  ...UNIT2_QUESTIONS,
  ...UNIT3_QUESTIONS,
  ...UNIT4_QUESTIONS,
];

export const TOTAL_QUESTIONS = QUESTIONS.length; // 191 (78 + 27 + 15 + 71)
export const MAX_POINTS =
  TOTAL_QUESTIONS * POINTS_PER_CORRECT + UNIT_STAGES.length * STAGE_COMPLETION_BONUS; // 2110

export function calculateStudentPoints(
  correctCount: number,
  completedStagesCount: number
): number {
  return correctCount * POINTS_PER_CORRECT + completedStagesCount * STAGE_COMPLETION_BONUS;
}

export function getQuestionsByStage(stageId: StageId): Question[] {
  return QUESTIONS.filter((q) => q.stageId === stageId);
}

export function getStageByIndex(index: number): UnitStage {
  return UNIT_STAGES[Math.min(Math.max(index, 0), UNIT_STAGES.length - 1)];
}

export function getQuestionById(questionId: string): Question | undefined {
  return QUESTIONS.find((q) => q.id === questionId);
}
