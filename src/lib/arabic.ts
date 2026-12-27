import { calculateStudentPoints } from '../data/questions';
import type { DuplicateGroup, StudentRecord } from '../types/curriculum';

export function getStudentPoints(stu: StudentRecord): number {
  if (typeof stu.points === 'number' && Number.isFinite(stu.points)) {
    return stu.points;
  }
  return calculateStudentPoints(stu.correctCount, stu.completedStages.length);
}

export function normalizeArabicName(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Remove diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .toLowerCase();
}

export function cleanDisplayName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function createStudentId(): string {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `stu_${ts}_${rand}`;
}

export function getGradeLabel(percent: number): string {
  if (percent >= 90) return 'ممتاز';
  if (percent >= 80) return 'جيد جداً';
  if (percent >= 70) return 'جيد';
  if (percent >= 60) return 'مقبول';
  return 'مثابرة وتشجيع';
}

export function getGradeRank(percent: number): string {
  if (percent >= 95) return 'نجمة التميز الرقمي';
  if (percent >= 85) return 'مبدعة رقمية متألقة';
  if (percent >= 70) return 'مستكشفة رقمية متقدمة';
  return 'خريجة رحلة المهارات الرقمية';
}

export function formatTimestampArabic(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  } catch {
    return date.toLocaleDateString('ar-SA');
  }
}

export function formatShortDateTimeArabic(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (ts instanceof Date) {
    date = ts;
  }
  if (!date) return '—';
  try {
    return new Intl.DateTimeFormat('ar-SA', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString('ar-SA');
  }
}

export function toMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (ts instanceof Date) return ts.getTime();
  return 0;
}

export function sortStudentsLeaderboard(students: StudentRecord[]): StudentRecord[] {
  return [...students].sort((a, b) => {
    // 1. Completed before in-progress
    if (a.status !== b.status) return a.status === 'completed' ? -1 : 1;
    // 2. Highest total points
    const bPts = getStudentPoints(b);
    const aPts = getStudentPoints(a);
    if (bPts !== aPts) return bPts - aPts;
    // 3. Highest correct answers count
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    // 4. Highest answered count (progress)
    if (b.answeredCount !== a.answeredCount) return b.answeredCount - a.answeredCount;
    // 5. Highest score percentage
    if (b.scorePercent !== a.scorePercent) return b.scorePercent - a.scorePercent;
    // 6. Earliest update/completion wins ties
    const aTime = toMillis(a.completedAt ?? a.updatedAt);
    const bTime = toMillis(b.completedAt ?? b.updatedAt);
    return aTime - bTime;
  });
}

export function findDuplicateGroups(students: StudentRecord[]): DuplicateGroup[] {
  const byName = new Map<string, StudentRecord[]>();
  for (const stu of students) {
    const key = stu.normalizedName || normalizeArabicName(stu.name);
    const list = byName.get(key) ?? [];
    list.push(stu);
    byName.set(key, list);
  }

  const groups: DuplicateGroup[] = [];
  for (const [normalizedName, records] of byName.entries()) {
    if (records.length > 1) {
      const sorted = sortStudentsLeaderboard(records);
      groups.push({
        normalizedName,
        displayName: sorted[0].name,
        records: sorted,
        recommendedKeepId: sorted[0].id,
      });
    }
  }

  return groups.sort((a, b) => b.records.length - a.records.length);
}
