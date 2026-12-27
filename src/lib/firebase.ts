import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  ADMIN_EMAIL,
  TOTAL_QUESTIONS,
  UNIT_STAGES,
  calculateStudentPoints,
  getQuestionsByStage,
} from '../data/questions';
import type { AnswerRecord, ClassName, Question, StudentRecord } from '../types/curriculum';
import { cleanDisplayName, createStudentId, normalizeArabicName } from './arabic';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export function isVerifiedTeacherUser(user: User | null): boolean {
  if (!user) return false;
  return user.email === ADMIN_EMAIL && user.emailVerified;
}

export async function signInTeacherWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutTeacher(): Promise<void> {
  await signOut(auth);
}

export async function checkIsAdminUser(user: User | null): Promise<boolean> {
  if (!user) return false;
  if (user.email === ADMIN_EMAIL && user.emailVerified) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchStudentById(studentId: string): Promise<StudentRecord | null> {
  const path = `students/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'students', studentId));
    if (!snap.exists()) return null;
    return snap.data() as StudentRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchStudentAnswers(studentId: string): Promise<Record<string, AnswerRecord>> {
  const path = `students/${studentId}/answers`;
  try {
    const q = query(
      collection(db, path),
      where('stageId', 'in', ['unit1', 'unit2', 'unit3', 'unit4']),
      limit(250)
    );
    const snap = await getDocs(q);
    const map: Record<string, AnswerRecord> = {};
    snap.forEach((docSnap) => {
      const data = docSnap.data() as AnswerRecord;
      map[data.questionId] = data;
    });
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function findStudentsByNormalizedName(
  normalizedName: string
): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(
      collection(db, path),
      where('normalizedName', '==', normalizedName),
      where('className', 'in', ['1م / أ', '1م / ب']),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudentRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerOrResumeStudent(
  rawName: string,
  className: ClassName
): Promise<{ student: StudentRecord; resumed: boolean; transferredFromOtherClass: boolean }> {
  const name = cleanDisplayName(rawName);
  const normalizedName = normalizeArabicName(name);

  if (name.length < 2 || name.length > 80) {
    throw new Error('يرجى كتابة اسمك الثنائي بشكل صحيح (بين حرفين و٨٠ حرفاً).');
  }

  // First check existing student with same normalized name across classes
  const matches = await findStudentsByNormalizedName(normalizedName);
  const sameClass = matches.find((s) => s.className === className);

  if (sameClass) {
    return { student: sameClass, resumed: true, transferredFromOtherClass: false };
  }

  // If teacher transferred the student to another class, resume her record with updated class
  if (matches.length > 0) {
    const latest = matches.sort((a, b) => b.answeredCount - a.answeredCount)[0];
    return { student: latest, resumed: true, transferredFromOtherClass: true };
  }

  const id = createStudentId();
  const path = `students/${id}`;
  const payload = {
    id,
    name,
    normalizedName,
    className,
    currentStage: 0,
    completedStages: [] as number[],
    answeredCount: 0,
    correctCount: 0,
    totalQuestions: TOTAL_QUESTIONS,
    scorePercent: 0,
    points: 0,
    status: 'in_progress' as const,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    completedAt: null,
  };

  try {
    await setDoc(doc(db, 'students', id), payload);
    const created: StudentRecord = {
      ...payload,
      createdAt: new Date(),
      updatedAt: new Date(),
      completedAt: null,
    };
    return { student: created, resumed: false, transferredFromOtherClass: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveStudentAnswer(
  student: StudentRecord,
  question: Question,
  selectedIndex: number,
  existingAnswers: Record<string, AnswerRecord>
): Promise<{ updatedStudent: StudentRecord; answer: AnswerRecord }> {
  if (student.status === 'completed') {
    throw new Error('لقد أكملتِ الرحلة بالفعل ولا يمكن تعديل الإجابات.');
  }
  if (existingAnswers[question.id]) {
    throw new Error('تم حفظ إجابة هذا السؤال مسبقاً ولا يمكن تعديلها.');
  }

  const isCorrect = selectedIndex === question.correctIndex;
  const answerPayload = {
    questionId: question.id,
    stageId: question.stageId,
    selectedIndex,
    correctIndex: question.correctIndex,
    isCorrect,
    answeredAt: serverTimestamp(),
  };

  const mergedAnswers: Record<string, AnswerRecord> = {
    ...existingAnswers,
    [question.id]: {
      ...answerPayload,
      answeredAt: new Date(),
    },
  };

  const answeredCount = Object.keys(mergedAnswers).length;
  const correctCount = Object.values(mergedAnswers).filter((a) => a.isCorrect).length;
  const scorePercent = Math.round((correctCount / TOTAL_QUESTIONS) * 100);

  // Determine which stages are fully answered
  const completedStages: number[] = [];
  for (const stage of UNIT_STAGES) {
    const stageQuestions = getQuestionsByStage(stage.id);
    const allDone = stageQuestions.every((q) => Boolean(mergedAnswers[q.id]));
    if (allDone) {
      completedStages.push(stage.index);
    }
  }

  // Advance current stage sequentially up to first incomplete stage
  let nextStage = 0;
  for (let i = 0; i < UNIT_STAGES.length; i += 1) {
    if (completedStages.includes(i)) {
      nextStage = i + 1;
    } else {
      break;
    }
  }
  nextStage = Math.max(nextStage, student.currentStage);
  if (nextStage > 4) nextStage = 4;

  const points = calculateStudentPoints(correctCount, completedStages.length);
  const isJourneyComplete = answeredCount >= TOTAL_QUESTIONS && completedStages.length === 4;

  const batch = writeBatch(db);
  const answerRef = doc(db, 'students', student.id, 'answers', question.id);
  const studentRef = doc(db, 'students', student.id);

  batch.set(answerRef, answerPayload);

  if (isJourneyComplete) {
    batch.update(studentRef, {
      currentStage: 4,
      completedStages,
      answeredCount,
      correctCount,
      totalQuestions: TOTAL_QUESTIONS,
      scorePercent,
      points,
      status: 'completed',
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.update(studentRef, {
      currentStage: nextStage,
      completedStages,
      answeredCount,
      correctCount,
      totalQuestions: TOTAL_QUESTIONS,
      scorePercent,
      points,
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${student.id}/answers/${question.id}`);
  }

  const updatedStudent: StudentRecord = {
    ...student,
    currentStage: isJourneyComplete ? 4 : nextStage,
    completedStages,
    answeredCount,
    correctCount,
    totalQuestions: TOTAL_QUESTIONS,
    scorePercent,
    points,
    status: isJourneyComplete ? 'completed' : 'in_progress',
    completedAt: isJourneyComplete ? new Date() : student.completedAt,
    updatedAt: new Date(),
  };

  return {
    updatedStudent,
    answer: {
      ...answerPayload,
      answeredAt: new Date(),
    },
  };
}

export function subscribeStudentsForTeacher(
  classFilter: ClassName | 'ALL',
  onData: (students: StudentRecord[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = 'students';
  const q =
    classFilter === 'ALL'
      ? query(
          collection(db, path),
          where('className', 'in', ['1م / أ', '1م / ب']),
          limit(200)
        )
      : query(collection(db, path), where('className', '==', classFilter), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => d.data() as StudentRecord);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function transferStudentClass(
  studentId: string,
  newClass: ClassName
): Promise<void> {
  const path = `students/${studentId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'students', studentId), {
      className: newClass,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentWithAnswers(studentId: string): Promise<number> {
  const answersPath = `students/${studentId}/answers`;
  const studentPath = `students/${studentId}`;
  try {
    const answersSnap = await getDocs(
      query(
        collection(db, answersPath),
        where('stageId', 'in', ['unit1', 'unit2', 'unit3', 'unit4']),
        limit(250)
      )
    );
    const batch = writeBatch(db);
    answersSnap.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    batch.delete(doc(db, 'students', studentId));
    await batch.commit();
    return answersSnap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, studentPath);
  }
}

export async function deleteMultipleStudentsWithAnswers(studentIds: string[]): Promise<number> {
  let deleted = 0;
  for (const id of studentIds) {
    await deleteStudentWithAnswers(id);
    deleted += 1;
  }
  return deleted;
}
