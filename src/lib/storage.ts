import type {
  AnsweredRecord,
  ExamAttempt,
  Question,
  UserStore,
} from "@/types/quiz";

export const STORAGE_KEY = "ccna1_mcq_trainer_v1";
const MAX_CACHED_PER_MODULE = 45;
const MAX_HISTORY = 30;
const GRADUATION_STREAK = 2;

export function createEmptyStore(): UserStore {
  return {
    version: 1,
    customApiKey: "",
    moduleStats: {},
    questionCache: {},
    reviewQueue: [],
    examHistory: [],
    readModules: [],
  };
}

export function loadStore(): UserStore {
  if (typeof window === "undefined") return createEmptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyStore();
    const parsed = JSON.parse(raw) as Partial<UserStore>;
    return {
      version: 1,
      customApiKey: typeof parsed.customApiKey === "string" ? parsed.customApiKey : "",
      moduleStats: parsed.moduleStats && typeof parsed.moduleStats === "object" ? parsed.moduleStats : {},
      questionCache: parsed.questionCache && typeof parsed.questionCache === "object" ? parsed.questionCache : {},
      reviewQueue: Array.isArray(parsed.reviewQueue) ? parsed.reviewQueue : [],
      examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
      readModules: Array.isArray(parsed.readModules)
        ? parsed.readModules.filter((n): n is number => Number.isInteger(n))
        : [],
    };
  } catch {
    return createEmptyStore();
  }
}

export function saveStore(store: UserStore): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function mergeQuestionsIntoCache(
  store: UserStore,
  questions: Question[],
): UserStore {
  const nextCache: Record<number, Question[]> = { ...store.questionCache };
  for (const q of questions) {
    const existing = nextCache[q.moduleId] ? [...nextCache[q.moduleId]] : [];
    const normalizedStem = q.stem.trim().toLowerCase();
    const alreadyExists = existing.some(
      (item) => item.stem.trim().toLowerCase() === normalizedStem,
    );
    if (!alreadyExists) {
      existing.unshift(q);
      nextCache[q.moduleId] = existing.slice(0, MAX_CACHED_PER_MODULE);
    }
  }
  return { ...store, questionCache: nextCache };
}

export function recordSessionResults(
  store: UserStore,
  records: AnsweredRecord[],
  attempt: ExamAttempt,
): UserStore {
  const now = new Date().toISOString();
  const nextStats = { ...store.moduleStats };
  let nextQueue = [...store.reviewQueue];

  for (const rec of records) {
    const mid = rec.question.moduleId;
    const prev = nextStats[mid] ?? { answered: 0, correct: 0, lastPracticedAt: null };
    nextStats[mid] = {
      answered: prev.answered + 1,
      correct: prev.correct + (rec.isCorrect ? 1 : 0),
      lastPracticedAt: now,
    };

    const stemKey = rec.question.stem.trim().toLowerCase();
    const existingIdx = nextQueue.findIndex(
      (item) => item.question.stem.trim().toLowerCase() === stemKey,
    );

    if (!rec.isCorrect) {
      if (existingIdx >= 0) {
        nextQueue[existingIdx] = {
          ...nextQueue[existingIdx],
          missedCount: nextQueue[existingIdx].missedCount + 1,
          consecutiveCorrect: 0,
          lastMissedAt: now,
        };
      } else {
        nextQueue.unshift({
          question: rec.question,
          missedCount: 1,
          consecutiveCorrect: 0,
          lastMissedAt: now,
        });
      }
    } else if (existingIdx >= 0) {
      const updatedStreak = nextQueue[existingIdx].consecutiveCorrect + 1;
      if (updatedStreak >= GRADUATION_STREAK) {
        nextQueue = nextQueue.filter((_, i) => i !== existingIdx);
      } else {
        nextQueue[existingIdx] = {
          ...nextQueue[existingIdx],
          consecutiveCorrect: updatedStreak,
        };
      }
    }
  }

  return {
    ...store,
    moduleStats: nextStats,
    reviewQueue: nextQueue,
    examHistory: [attempt, ...store.examHistory].slice(0, MAX_HISTORY),
  };
}

export function exportStoreJson(store: UserStore): string {
  // Never export the user's personal API key in backup files
  const safeCopy: UserStore = { ...store, customApiKey: "" };
  return JSON.stringify(safeCopy, null, 2);
}

export function parseImportedStore(raw: string, currentKey: string): UserStore {
  const parsed = JSON.parse(raw) as Partial<UserStore>;
  if (!parsed || typeof parsed !== "object" || parsed.version !== 1) {
    throw new Error("Invalid backup file format (expected version 1).");
  }
  return {
    version: 1,
    customApiKey: currentKey,
    moduleStats: parsed.moduleStats && typeof parsed.moduleStats === "object" ? parsed.moduleStats : {},
    questionCache: parsed.questionCache && typeof parsed.questionCache === "object" ? parsed.questionCache : {},
    reviewQueue: Array.isArray(parsed.reviewQueue) ? parsed.reviewQueue : [],
    examHistory: Array.isArray(parsed.examHistory) ? parsed.examHistory : [],
    readModules: Array.isArray(parsed.readModules)
      ? parsed.readModules.filter((n): n is number => Number.isInteger(n))
      : [],
  };
}
