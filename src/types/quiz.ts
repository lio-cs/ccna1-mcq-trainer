export type QuestionStyle = "conceptual" | "cli" | "math" | "troubleshooting";
export type Difficulty = "foundational" | "exam" | "hard";

export interface ModuleSection {
  heading: string;
  content: string;
}

export interface ModuleCurriculum {
  id: number;
  sectionCode: string;
  title: string;
  recommendedStyles: QuestionStyle[];
  wordCount: number;
  sections: ModuleSection[];
}

export interface GradeBand {
  grade: number;
  label: string;
  minPercent: number;
  maxPercent: number;
}

export interface SyllabusInfo {
  institution: string;
  term: string;
  subjectName: string;
  subjectCode: string;
  unit: string;
  lecturer: string;
  requirement: string;
  classesPerWeek: string;
  classesPerTerm: string;
  purpose: string;
  learningOutcomes: string[];
  signatureRequirements: string[];
  examDetails: {
    type: string;
    passingPercent: number;
    midtermWeightPercent: number;
    finalExamWeightPercent: number;
  };
  gradingScale: GradeBand[];
  bibliography: string[];
}

export interface CurriculumData {
  course: string;
  syllabus: SyllabusInfo;
  modules: ModuleCurriculum[];
}

export interface Question {
  id: string;
  moduleId: number;
  moduleTitle: string;
  style: QuestionStyle;
  difficulty: Difficulty;
  multiSelect: boolean;
  stem: string;
  codeBlock?: string;
  options: string[];
  correctIndices: number[];
  explanation: string;
  sourceSection: string;
}

export interface AnsweredRecord {
  question: Question;
  selectedIndices: number[];
  isCorrect: boolean;
}

export interface ModuleStats {
  answered: number;
  correct: number;
  lastPracticedAt: string | null;
}

export interface ReviewItem {
  question: Question;
  missedCount: number;
  consecutiveCorrect: number;
  lastMissedAt: string;
}

export interface ExamAttempt {
  id: string;
  completedAt: string;
  mode: "module" | "exam" | "review";
  moduleIds: number[];
  totalQuestions: number;
  correctCount: number;
  percentage: number;
  grade: number;
  gradeLabel: string;
}

export interface UserStore {
  version: 1;
  customApiKey: string;
  moduleStats: Record<number, ModuleStats>;
  questionCache: Record<number, Question[]>;
  reviewQueue: ReviewItem[];
  examHistory: ExamAttempt[];
  readModules: number[];
}

export interface GenerateRequestPayload {
  moduleIds: number[];
  count: number;
  difficulty: Difficulty;
  styles: QuestionStyle[];
  excludeStems?: string[];
}

export interface GenerateResponsePayload {
  questions: Question[];
  generatedAt: string;
  model: string;
}
