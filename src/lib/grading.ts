import type { AnsweredRecord, GradeBand } from "@/types/quiz";

export const PTE_GRADING_SCALE: GradeBand[] = [
  { grade: 5, label: "Excellent", minPercent: 85, maxPercent: 100 },
  { grade: 4, label: "Good", minPercent: 70, maxPercent: 84.99 },
  { grade: 3, label: "Satisfactory", minPercent: 55, maxPercent: 69.99 },
  { grade: 2, label: "Pass", minPercent: 40, maxPercent: 54.99 },
  { grade: 1, label: "Fail", minPercent: 0, maxPercent: 39.99 },
];

export interface GradeResult {
  percentage: number;
  grade: number;
  label: string;
  passed: boolean;
}

/**
 * Computes the University of Pécs (IVB127ANMI) exam grade.
 * Syllabus rule: "The lower limit given at each grade belongs to that grade."
 * <40% Fail (1), 40%..55% Pass (2), 55%..70% Satisfactory (3), 70%..85% Good (4), 85%+ Excellent (5).
 */
export function calculateGrade(correct: number, total: number): GradeResult {
  if (total <= 0) {
    return { percentage: 0, grade: 1, label: "Fail", passed: false };
  }
  const rawPct = (correct / total) * 100;
  const percentage = Math.round(rawPct * 10) / 10;

  if (rawPct >= 85) {
    return { percentage, grade: 5, label: "Excellent", passed: true };
  }
  if (rawPct >= 70) {
    return { percentage, grade: 4, label: "Good", passed: true };
  }
  if (rawPct >= 55) {
    return { percentage, grade: 3, label: "Satisfactory", passed: true };
  }
  if (rawPct >= 40) {
    return { percentage, grade: 2, label: "Pass", passed: true };
  }
  return { percentage, grade: 1, label: "Fail", passed: false };
}

export function isAnswerCorrect(
  selectedIndices: number[],
  correctIndices: number[],
): boolean {
  if (selectedIndices.length !== correctIndices.length) return false;
  const a = [...selectedIndices].sort((x, y) => x - y);
  const b = [...correctIndices].sort((x, y) => x - y);
  return a.every((val, idx) => val === b[idx]);
}

export interface ModuleBreakdown {
  moduleId: number;
  moduleTitle: string;
  correct: number;
  total: number;
  percentage: number;
}

export function breakdownByModule(records: AnsweredRecord[]): ModuleBreakdown[] {
  const map = new Map<number, ModuleBreakdown>();
  for (const rec of records) {
    const existing = map.get(rec.question.moduleId);
    if (existing) {
      existing.total += 1;
      if (rec.isCorrect) existing.correct += 1;
    } else {
      map.set(rec.question.moduleId, {
        moduleId: rec.question.moduleId,
        moduleTitle: rec.question.moduleTitle,
        correct: rec.isCorrect ? 1 : 0,
        total: 1,
        percentage: 0,
      });
    }
  }
  return Array.from(map.values())
    .map((entry) => ({
      ...entry,
      percentage: Math.round((entry.correct / entry.total) * 100),
    }))
    .sort((a, b) => a.moduleId - b.moduleId);
}
