export type ClassName = '1م / أ' | '1م / ب';

export const CLASS_OPTIONS: ClassName[] = ['1م / أ', '1م / ب'];

export type StageId = 'unit1' | 'unit2' | 'unit3' | 'unit4';

export type StudentStatus = 'in_progress' | 'completed';

export interface Question {
  id: string;
  stageId: StageId;
  lessonTitle: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  codeHint?: string;
}

export interface UnitStage {
  id: StageId;
  index: number;
  shortTitle: string;
  title: string;
  subtitle: string;
  image: string;
  accentHex: string;
  softBgClass: string;
  borderClass: string;
  textClass: string;
  badgeClass: string;
  buttonClass: string;
  lessons: string[];
}

export interface StudentRecord {
  id: string;
  name: string;
  normalizedName: string;
  className: ClassName;
  currentStage: number; // 0..3 active stage, 4 completed
  completedStages: number[];
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  points?: number;
  status: StudentStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
  completedAt?: unknown;
}

export interface AnswerRecord {
  questionId: string;
  stageId: StageId;
  selectedIndex: number;
  correctIndex: number;
  isCorrect: boolean;
  answeredAt?: unknown;
}

export interface DuplicateGroup {
  normalizedName: string;
  displayName: string;
  records: StudentRecord[];
  recommendedKeepId: string;
}
