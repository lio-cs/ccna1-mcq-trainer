"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  ClipboardCheck,
  Download,
  FileText,
  Layers,
  RotateCcw,
  Settings,
  Sparkles,
  Upload,
} from "lucide-react";
import { curriculum } from "@/lib/curriculum";
import { calculateGrade, PTE_GRADING_SCALE } from "@/lib/grading";
import {
  createEmptyStore,
  exportStoreJson,
  loadStore,
  mergeQuestionsIntoCache,
  parseImportedStore,
  recordSessionResults,
  saveStore,
} from "@/lib/storage";
import type {
  AnsweredRecord,
  Difficulty,
  ExamAttempt,
  GenerateResponsePayload,
  Question,
  QuestionStyle,
  UserStore,
} from "@/types/quiz";
import { ChapterNotesGate } from "@/components/ChapterNotesGate";
import { ExamResults } from "@/components/ExamResults";
import { ModuleEntryModal } from "@/components/ModuleEntryModal";
import { QuizRunner } from "@/components/QuizRunner";
import { StudyNotes } from "@/components/StudyNotes";

type TabId = "modules" | "notes" | "exam" | "review" | "syllabus" | "settings";

interface ActiveSession {
  mode: "module" | "exam" | "review";
  title: string;
  moduleIds: number[];
  questions: Question[];
  difficulty: Difficulty;
  styles: QuestionStyle[];
  completedRecords?: AnsweredRecord[];
}

const ALL_STYLES: { id: QuestionStyle; label: string }[] = [
  { id: "conceptual", label: "Conceptual" },
  { id: "cli", label: "Cisco IOS CLI" },
  { id: "math", label: "Subnetting / Math" },
  { id: "troubleshooting", label: "Troubleshooting" },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function TrainerApp() {
  const [tab, setTab] = useState<TabId>("modules");
  const [store, setStore] = useState<UserStore>(() => createEmptyStore());
  const [hydrated, setHydrated] = useState(false);
  const [serverKeyConfigured, setServerKeyConfigured] = useState<boolean | null>(
    null,
  );

  // Module practice controls
  const [selectedModuleId, setSelectedModuleId] = useState<number>(1);
  const [count, setCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("exam");
  const [styles, setStyles] = useState<QuestionStyle[]>([
    "conceptual",
    "cli",
    "math",
    "troubleshooting",
  ]);
  const [showSummary, setShowSummary] = useState(false);

  // Exam simulator controls
  const [examModuleIds, setExamModuleIds] = useState<number[]>(() =>
    curriculum.modules.map((m) => m.id),
  );
  const [examCount, setExamCount] = useState<number>(15);
  const [examDifficulty, setExamDifficulty] = useState<Difficulty>("exam");

  // Active quiz / guided entry flow / status
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [promptModuleId, setPromptModuleId] = useState<number | null>(null);
  const [reviewGateModuleId, setReviewGateModuleId] = useState<number | null>(
    null,
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Settings key draft
  const [apiKeyDraft, setApiKeyDraft] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      const loaded = loadStore();
      setStore(loaded);
      setApiKeyDraft(loaded.customApiKey);
      setHydrated(true);
    });

    fetch("/api/health")
      .then((res) => res.json())
      .then((data: { serverKeyConfigured?: boolean }) => {
        if (active) setServerKeyConfigured(Boolean(data.serverKeyConfigured));
      })
      .catch(() => {
        if (active) setServerKeyConfigured(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistStore = (next: UserStore) => {
    setStore(next);
    saveStore(next);
  };

  const selectedModule = useMemo(
    () =>
      curriculum.modules.find((m) => m.id === selectedModuleId) ??
      curriculum.modules[0],
    [selectedModuleId],
  );

  const overallStats = useMemo(() => {
    const entries = Object.values(store.moduleStats);
    const totalAnswered = entries.reduce((sum, s) => sum + s.answered, 0);
    const totalCorrect = entries.reduce((sum, s) => sum + s.correct, 0);
    const modulesPracticed = entries.filter((s) => s.answered > 0).length;
    const totalCached = Object.values(store.questionCache).reduce(
      (sum, list) => sum + list.length,
      0,
    );
    const overallGrade = calculateGrade(totalCorrect, totalAnswered);
    return {
      totalAnswered,
      totalCorrect,
      modulesPracticed,
      totalCached,
      overallGrade,
    };
  }, [store]);

  const hasApiKey =
    Boolean(serverKeyConfigured) || Boolean(store.customApiKey.trim());

  async function requestGeminiBatch(params: {
    moduleIds: number[];
    count: number;
    difficulty: Difficulty;
    styles: QuestionStyle[];
    excludeStems: string[];
  }): Promise<Question[]> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (store.customApiKey.trim()) {
      headers["x-gemini-api-key"] = store.customApiKey.trim();
    }
    const res = await fetch("/api/generate", {
      method: "POST",
      headers,
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as Partial<GenerateResponsePayload> & {
      error?: string;
    };
    if (!res.ok) {
      throw new Error(data.error || `Generation failed (HTTP ${res.status}).`);
    }
    return data.questions ?? [];
  }

  async function startGeneratedSession(params: {
    mode: "module" | "exam";
    title: string;
    moduleIds: number[];
    count: number;
    difficulty: Difficulty;
    styles: QuestionStyle[];
  }) {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsGenerating(true);

    try {
      const existingStems = params.moduleIds.flatMap((mid) =>
        (store.questionCache[mid] ?? []).map((q) => q.stem),
      );

      let generated: Question[] = [];
      if (params.count <= 20) {
        generated = await requestGeminiBatch({
          moduleIds: params.moduleIds,
          count: params.count,
          difficulty: params.difficulty,
          styles: params.styles,
          excludeStems: existingStems.slice(0, 25),
        });
      } else {
        // Split larger exams into two balanced batches in parallel
        const half = Math.ceil(params.count / 2);
        const midPoint = Math.max(1, Math.ceil(params.moduleIds.length / 2));
        const firstIds = params.moduleIds.slice(0, midPoint);
        const secondIds =
          params.moduleIds.slice(midPoint).length > 0
            ? params.moduleIds.slice(midPoint)
            : params.moduleIds;
        const [batchA, batchB] = await Promise.all([
          requestGeminiBatch({
            moduleIds: firstIds,
            count: half,
            difficulty: params.difficulty,
            styles: params.styles,
            excludeStems: existingStems.slice(0, 15),
          }),
          requestGeminiBatch({
            moduleIds: secondIds,
            count: params.count - half,
            difficulty: params.difficulty,
            styles: params.styles,
            excludeStems: existingStems.slice(15, 30),
          }),
        ]);
        generated = shuffle([...batchA, ...batchB]);
      }

      const updated = mergeQuestionsIntoCache(store, generated);
      persistStore(updated);

      setPromptModuleId(null);
      setReviewGateModuleId(null);
      setSession({
        mode: params.mode,
        title: params.title,
        moduleIds: params.moduleIds,
        questions: generated,
        difficulty: params.difficulty,
        styles: params.styles,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to generate questions.",
      );
    } finally {
      setIsGenerating(false);
    }
  }

  function markModuleRead(moduleId: number) {
    if (store.readModules.includes(moduleId)) return;
    const nextRead = [...store.readModules, moduleId].sort((a, b) => a - b);
    persistStore({ ...store, readModules: nextRead });
  }

  function startCachedModuleSession(targetModuleId?: number) {
    setErrorMsg(null);
    const mod =
      curriculum.modules.find((m) => m.id === (targetModuleId ?? selectedModule.id)) ??
      selectedModule;
    const cached = store.questionCache[mod.id] ?? [];
    if (cached.length === 0) return;
    const picked = shuffle(cached).slice(0, Math.min(count, cached.length));
    setPromptModuleId(null);
    setReviewGateModuleId(null);
    setSession({
      mode: "module",
      title: `Module ${mod.id}: ${mod.title} (Cached)`,
      moduleIds: [mod.id],
      questions: picked,
      difficulty,
      styles,
    });
  }

  function startReviewSession(specificQuestions?: Question[]) {
    const questions =
      specificQuestions ?? store.reviewQueue.map((item) => item.question);
    if (questions.length === 0) return;
    setErrorMsg(null);
    setSession({
      mode: "review",
      title: "Weak-Area Review Queue",
      moduleIds: Array.from(new Set(questions.map((q) => q.moduleId))),
      questions: shuffle(questions),
      difficulty: "exam",
      styles: ["conceptual", "cli", "math", "troubleshooting"],
    });
  }

  function handleSessionComplete(records: AnsweredRecord[]) {
    if (!session) return;
    const correctCount = records.filter((r) => r.isCorrect).length;
    const grade = calculateGrade(correctCount, records.length);
    const attempt: ExamAttempt = {
      id: `att-${Date.now()}`,
      completedAt: new Date().toISOString(),
      mode: session.mode,
      moduleIds: session.moduleIds,
      totalQuestions: records.length,
      correctCount,
      percentage: grade.percentage,
      grade: grade.grade,
      gradeLabel: grade.label,
    };
    const nextStore = recordSessionResults(store, records, attempt);
    persistStore(nextStore);
    setSession({ ...session, completedRecords: records });
  }

  function toggleStyle(styleId: QuestionStyle) {
    setStyles((prev) => {
      if (prev.includes(styleId)) {
        return prev.length > 1 ? prev.filter((s) => s !== styleId) : prev;
      }
      return [...prev, styleId];
    });
  }

  function toggleExamModule(id: number) {
    setExamModuleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function handleExportJson() {
    const blob = new Blob([exportStoreJson(store)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ccna1-trainer-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Progress backup downloaded (API key excluded).");
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = parseImportedStore(
          String(reader.result ?? ""),
          store.customApiKey,
        );
        persistStore(imported);
        setStatusMsg("Backup imported successfully.");
        setErrorMsg(null);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Could not import backup.",
        );
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  const cachedForSelected = store.questionCache[selectedModule.id]?.length ?? 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark">IP1</div>
            <div>
              <p className="brand-title">CCNA 1 MCQ Trainer</p>
              <p className="brand-sub">
                IP Based Systems 1 · IVB127ANMI · ITN v7.02
              </p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Main navigation">
            <button
              type="button"
              id="tab-modules"
              className={`nav-tab ${tab === "modules" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("modules");
              }}
            >
              <Layers size={15} />
              Modules (17)
            </button>
            <button
              type="button"
              id="tab-notes"
              className={`nav-tab ${tab === "notes" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("notes");
              }}
            >
              <BookOpen size={15} />
              Study Notes
            </button>
            <button
              type="button"
              id="tab-exam"
              className={`nav-tab ${tab === "exam" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("exam");
              }}
            >
              <ClipboardCheck size={15} />
              Exam Simulator
            </button>
            <button
              type="button"
              id="tab-review"
              className={`nav-tab ${tab === "review" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("review");
              }}
            >
              <RotateCcw size={15} />
              Review Queue
              {hydrated && store.reviewQueue.length > 0 && (
                <span className="badge-count">{store.reviewQueue.length}</span>
              )}
            </button>
            <button
              type="button"
              id="tab-syllabus"
              className={`nav-tab ${tab === "syllabus" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("syllabus");
              }}
            >
              <FileText size={15} />
              Syllabus
            </button>
            <button
              type="button"
              id="tab-settings"
              className={`nav-tab ${tab === "settings" && !session && reviewGateModuleId === null ? "active" : ""}`}
              onClick={() => {
                setSession(null);
                setReviewGateModuleId(null);
                setPromptModuleId(null);
                setTab("settings");
              }}
            >
              <Settings size={15} />
              Settings
            </button>
          </nav>
        </div>
      </header>

      <main className="main-container">
        {errorMsg && (
          <div className="alert alert-danger" role="alert">
            <span>{errorMsg}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setErrorMsg(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {statusMsg && (
          <div className="alert alert-success" role="status">
            <span>{statusMsg}</span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setStatusMsg(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        {hydrated && serverKeyConfigured === false && !store.customApiKey && !session && tab !== "settings" && (
          <div className="alert alert-warning">
            <span>
              <strong>Gemini API key not configured on server.</strong> Add{" "}
              <code>GEMINI_API_KEY</code> in Vercel environment variables, or
              paste a personal key in Settings to generate live questions.
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setTab("settings")}
            >
              Open Settings
            </button>
          </div>
        )}

        {/* ACTIVE QUIZ OR RESULTS */}
        {session ? (
          session.completedRecords ? (
            <ExamResults
              title={session.title}
              records={session.completedRecords}
              onBack={() => setSession(null)}
              onRetryMissed={() => {
                const missedQs = session
                  .completedRecords!.filter((r) => !r.isCorrect)
                  .map((r) => r.question);
                startReviewSession(missedQs);
              }}
              onGenerateFresh={
                session.mode !== "review"
                  ? () =>
                      startGeneratedSession({
                        mode: session.mode as "module" | "exam",
                        title: session.title.replace(" (Cached)", ""),
                        moduleIds: session.moduleIds,
                        count: session.questions.length,
                        difficulty: session.difficulty,
                        styles: session.styles,
                      })
                  : undefined
              }
              isGenerating={isGenerating}
            />
          ) : (
            <QuizRunner
              title={session.title}
              questions={session.questions}
              onComplete={handleSessionComplete}
              onExit={() => setSession(null)}
            />
          )
        ) : reviewGateModuleId !== null ? (
          (() => {
            const gateMod =
              curriculum.modules.find((m) => m.id === reviewGateModuleId) ??
              selectedModule;
            const gateCached = store.questionCache[gateMod.id]?.length ?? 0;
            return (
              <ChapterNotesGate
                module={gateMod}
                count={count}
                difficulty={difficulty}
                cachedCount={gateCached}
                hasApiKey={hasApiKey}
                isGenerating={isGenerating}
                onChangeCount={setCount}
                onChangeDifficulty={setDifficulty}
                onBack={() => setReviewGateModuleId(null)}
                onStartMcq={() => {
                  markModuleRead(gateMod.id);
                  startGeneratedSession({
                    mode: "module",
                    title: `Module ${gateMod.id}: ${gateMod.title}`,
                    moduleIds: [gateMod.id],
                    count,
                    difficulty,
                    styles,
                  });
                }}
                onStartCached={() => {
                  markModuleRead(gateMod.id);
                  startCachedModuleSession(gateMod.id);
                }}
              />
            );
          })()
        ) : (
          <>
            {/* MODULES TAB */}
            {tab === "modules" && (
              <section>
                <div className="page-header">
                  <div>
                    <h1>Module-by-Module Practice</h1>
                    <p>
                      Select any of the 17 Cisco NetAcad ITN v7.02 modules to
                      generate fresh MCQs with Gemini.
                    </p>
                  </div>
                </div>

                <div className="stats-strip">
                  <div className="stat-tile">
                    <div className="stat-label">Modules Practiced</div>
                    <div className="stat-value">
                      {overallStats.modulesPracticed} / 17
                    </div>
                    <div className="stat-sub">Full CCNA 1 curriculum</div>
                  </div>
                  <div className="stat-tile">
                    <div className="stat-label">Overall Accuracy</div>
                    <div className="stat-value">
                      {overallStats.totalAnswered > 0
                        ? `${overallStats.overallGrade.percentage}%`
                        : "—"}
                    </div>
                    <div className="stat-sub">
                      {overallStats.totalAnswered > 0
                        ? `PTE Grade: ${overallStats.overallGrade.label} (${overallStats.overallGrade.grade})`
                        : "No answers yet"}
                    </div>
                  </div>
                  <div className="stat-tile">
                    <div className="stat-label">Review Queue</div>
                    <div className="stat-value">{store.reviewQueue.length}</div>
                    <div className="stat-sub">Missed questions to master</div>
                  </div>
                  <div className="stat-tile">
                    <div className="stat-label">Cached Questions</div>
                    <div className="stat-value">{overallStats.totalCached}</div>
                    <div className="stat-sub">Saved locally for fast drills</div>
                  </div>
                </div>

                <div className="module-layout">
                  <div className="module-grid">
                    {curriculum.modules.map((mod) => {
                      const st = store.moduleStats[mod.id];
                      const acc =
                        st && st.answered > 0
                          ? Math.round((st.correct / st.answered) * 100)
                          : null;
                      const cached = store.questionCache[mod.id]?.length ?? 0;
                      const isSel = mod.id === selectedModuleId;

                      return (
                        <button
                          key={mod.id}
                          type="button"
                          id={`module-card-${mod.id}`}
                          className={`module-card ${isSel ? "selected" : ""}`}
                          onClick={() => {
                            setSelectedModuleId(mod.id);
                            setShowSummary(false);
                            setPromptModuleId(mod.id);
                          }}
                        >
                          <div className="module-card-head">
                            <span className="module-num">MOD {mod.id}</span>
                            <span className="module-meta">
                              {mod.sections.length} topics · {cached} cached
                            </span>
                          </div>
                          <h3 className="module-title">{mod.title}</h3>
                          <div className="progress-track">
                            <div
                              className={`progress-fill ${
                                acc === null ? "" : acc >= 70 ? "pass" : acc < 40 ? "fail" : ""
                              }`}
                              style={{ width: `${acc ?? 0}%` }}
                            />
                          </div>
                          <div className="module-footer">
                            <span>
                              {acc !== null
                                ? `${acc}% (${st.correct}/${st.answered})`
                                : "Not practiced yet"}
                            </span>
                            <span className="mono">{mod.sectionCode}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <aside className="panel panel-sticky">
                    <div className="module-num" style={{ display: "inline-block", marginBottom: 8 }}>
                      MODULE {selectedModule.id} · {selectedModule.sectionCode}
                    </div>
                    <h2>{selectedModule.title}</h2>
                    <p className="panel-desc">
                      {selectedModule.sections.length} NetAcad summary sections
                      ({selectedModule.wordCount} words) grounded directly in
                      your Drive files.
                    </p>

                    <div className="field">
                      <span className="field-label">Question Count</span>
                      <div className="segmented">
                        {[5, 10, 15].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`seg-btn ${count === n ? "active" : ""}`}
                            onClick={() => setCount(n)}
                          >
                            {n} Qs
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field">
                      <span className="field-label">Difficulty</span>
                      <div className="segmented">
                        {(
                          [
                            ["foundational", "Foundational"],
                            ["exam", "Exam"],
                            ["hard", "Hard"],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            className={`seg-btn ${
                              difficulty === val ? "active" : ""
                            }`}
                            onClick={() => setDifficulty(val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field">
                      <span className="field-label">Question Styles</span>
                      <div className="chip-group">
                        {ALL_STYLES.map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            className={`chip ${
                              styles.includes(st.id) ? "active" : ""
                            }`}
                            onClick={() => toggleStyle(st.id)}
                          >
                            {st.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="action-stack">
                      <button
                        type="button"
                        id="generate-module-btn"
                        className="btn btn-primary"
                        disabled={isGenerating || !hasApiKey}
                        onClick={() =>
                          startGeneratedSession({
                            mode: "module",
                            title: `Module ${selectedModule.id}: ${selectedModule.title}`,
                            moduleIds: [selectedModule.id],
                            count,
                            difficulty,
                            styles,
                          })
                        }
                      >
                        {isGenerating ? (
                          <>
                            <span className="spinner" />
                            Generating with Gemini...
                          </>
                        ) : (
                          <>
                            <Sparkles size={15} />
                            Generate Fresh Set ({count} Qs)
                          </>
                        )}
                      </button>

                      {cachedForSelected > 0 && (
                        <button
                          type="button"
                          className="btn"
                          disabled={isGenerating}
                          onClick={() => startCachedModuleSession()}
                        >
                          Practice Cached Set ({Math.min(count, cachedForSelected)} of{" "}
                          {cachedForSelected})
                        </button>
                      )}
                    </div>

                    <div className="summary-drawer">
                      <button
                        type="button"
                        className="btn btn-sm"
                        style={{ width: "100%" }}
                        onClick={() => setShowSummary((v) => !v)}
                      >
                        <BookOpen size={14} />
                        {showSummary
                          ? "Hide NetAcad Summary"
                          : "Preview NetAcad Summary"}
                      </button>
                      {showSummary && (
                        <div className="summary-list">
                          {selectedModule.sections.map((sec, i) => (
                            <div key={i} className="summary-item">
                              <h4>{sec.heading}</h4>
                              <p>{sec.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </aside>
                </div>
              </section>
            )}

            {/* STUDY NOTES TAB */}
            {tab === "notes" && (
              <StudyNotes
                readModules={store.readModules}
                onToggleRead={(moduleId) => {
                  const exists = store.readModules.includes(moduleId);
                  const nextRead = exists
                    ? store.readModules.filter((id) => id !== moduleId)
                    : [...store.readModules, moduleId].sort((a, b) => a - b);
                  persistStore({ ...store, readModules: nextRead });
                }}
                onPracticeModule={(moduleId) => {
                  setSelectedModuleId(moduleId);
                  setShowSummary(false);
                  setTab("modules");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}

            {/* EXAM SIMULATOR TAB */}
            {tab === "exam" && (
              <section>
                <div className="page-header">
                  <div>
                    <h1>Exam Simulator</h1>
                    <p>
                      Mixed-module written exam simulation graded on the
                      University of Pécs scale (40% Pass · 85%+ Excellent).
                    </p>
                  </div>
                </div>

                <div className="panel" style={{ marginBottom: 20 }}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                      marginBottom: 12,
                    }}
                  >
                    <h2 style={{ margin: 0 }}>
                      Select Modules ({examModuleIds.length} / 17)
                    </h2>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() =>
                          setExamModuleIds(curriculum.modules.map((m) => m.id))
                        }
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setExamModuleIds([])}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="exam-module-grid">
                    {curriculum.modules.map((mod) => {
                      const active = examModuleIds.includes(mod.id);
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          className={`exam-module-toggle ${
                            active ? "active" : ""
                          }`}
                          onClick={() => toggleExamModule(mod.id)}
                        >
                          <span className="mono" style={{ fontWeight: 600 }}>
                            {String(mod.id).padStart(2, "0")}
                          </span>
                          <span>{mod.title}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className="two-col"
                    style={{ marginTop: 18, alignItems: "end" }}
                  >
                    <div className="field" style={{ marginBottom: 0 }}>
                      <span className="field-label">Exam Length</span>
                      <div className="segmented">
                        {[10, 15, 20, 30].map((n) => (
                          <button
                            key={n}
                            type="button"
                            className={`seg-btn ${
                              examCount === n ? "active" : ""
                            }`}
                            onClick={() => setExamCount(n)}
                          >
                            {n} Qs
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="field" style={{ marginBottom: 0 }}>
                      <span className="field-label">Difficulty</span>
                      <div className="segmented">
                        {(
                          [
                            ["foundational", "Foundational"],
                            ["exam", "Exam"],
                            ["hard", "Hard"],
                          ] as const
                        ).map(([val, label]) => (
                          <button
                            key={val}
                            type="button"
                            className={`seg-btn ${
                              examDifficulty === val ? "active" : ""
                            }`}
                            onClick={() => setExamDifficulty(val)}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 18 }}>
                    <button
                      type="button"
                      id="start-exam-btn"
                      className="btn btn-primary"
                      disabled={
                        isGenerating || examModuleIds.length === 0 || !hasApiKey
                      }
                      onClick={() =>
                        startGeneratedSession({
                          mode: "exam",
                          title: `Mixed Exam (${examModuleIds.length} Modules)`,
                          moduleIds: examModuleIds,
                          count: examCount,
                          difficulty: examDifficulty,
                          styles: [
                            "conceptual",
                            "cli",
                            "math",
                            "troubleshooting",
                          ],
                        })
                      }
                    >
                      {isGenerating ? (
                        <>
                          <span className="spinner" />
                          Building Exam with Gemini...
                        </>
                      ) : (
                        <>
                          <Sparkles size={15} />
                          Start {examCount}-Question Exam
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {store.examHistory.length > 0 && (
                  <div className="panel">
                    <h2>Recent Sessions</h2>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Mode</th>
                          <th>Score</th>
                          <th>PTE Grade</th>
                        </tr>
                      </thead>
                      <tbody>
                        {store.examHistory.slice(0, 12).map((att) => (
                          <tr key={att.id}>
                            <td>
                              {new Date(att.completedAt).toLocaleDateString()}
                            </td>
                            <td style={{ textTransform: "capitalize" }}>
                              {att.mode} ({att.moduleIds.length} mod)
                            </td>
                            <td>
                              {att.correctCount}/{att.totalQuestions} (
                              {att.percentage}%)
                            </td>
                            <td>
                              <strong>
                                {att.gradeLabel} ({att.grade})
                              </strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* REVIEW QUEUE TAB */}
            {tab === "review" && (
              <section>
                <div className="page-header">
                  <div>
                    <h1>Weak-Area Review Queue</h1>
                    <p>
                      Missed questions are collected here automatically. Answer
                      a question correctly twice in review to graduate it.
                    </p>
                  </div>
                  {store.reviewQueue.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => startReviewSession()}
                    >
                      Start Review ({store.reviewQueue.length})
                    </button>
                  )}
                </div>

                {store.reviewQueue.length === 0 ? (
                  <div className="panel">
                    <h2>Queue is clear</h2>
                    <p className="panel-desc" style={{ marginBottom: 0 }}>
                      You have no missed questions waiting for review. Practice
                      a module or take an Exam Simulator run to build your weak
                      areas queue.
                    </p>
                  </div>
                ) : (
                  <div className="panel">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Module</th>
                          <th>Question</th>
                          <th>Missed</th>
                          <th>Mastery</th>
                        </tr>
                      </thead>
                      <tbody>
                        {store.reviewQueue.map((item, idx) => (
                          <tr key={`${item.question.id}-${idx}`}>
                            <td className="mono">Mod {item.question.moduleId}</td>
                            <td>{item.question.stem}</td>
                            <td>{item.missedCount}×</td>
                            <td className="mono">
                              {item.consecutiveCorrect}/2
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            {/* SYLLABUS TAB */}
            {tab === "syllabus" && (
              <section>
                <div className="page-header">
                  <div>
                    <h1>
                      {curriculum.syllabus.subjectName} (
                      {curriculum.syllabus.subjectCode})
                    </h1>
                    <p>
                      {curriculum.syllabus.institution} ·{" "}
                      {curriculum.syllabus.unit} · Term{" "}
                      {curriculum.syllabus.term} · Lecturer:{" "}
                      {curriculum.syllabus.lecturer}
                    </p>
                  </div>
                </div>

                <div className="two-col" style={{ marginBottom: 18 }}>
                  <div className="panel">
                    <h2>Course Purpose & Outcomes</h2>
                    <p className="panel-desc">{curriculum.syllabus.purpose}</p>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                      {curriculum.syllabus.learningOutcomes.map((item, i) => (
                        <li key={i} style={{ marginBottom: 6 }}>
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="panel">
                    <h2>Exam & Grading Scale</h2>
                    <p className="panel-desc">
                      Final grade is 100% determined by the written exam (lower
                      limit belongs to each grade).
                    </p>
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Grade</th>
                          <th>Threshold</th>
                        </tr>
                      </thead>
                      <tbody>
                        {PTE_GRADING_SCALE.map((band) => (
                          <tr key={band.grade}>
                            <td>
                              <strong>
                                {band.label} ({band.grade})
                              </strong>
                            </td>
                            <td className="mono">
                              {band.grade === 5
                                ? "85% +"
                                : band.grade === 1
                                  ? "below 40%"
                                  : `${band.minPercent}% – ${band.maxPercent + 0.01}%`}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="two-col">
                  <div className="panel">
                    <h2>Signature Requirements</h2>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                      {curriculum.syllabus.signatureRequirements.map((r, i) => (
                        <li key={i} style={{ marginBottom: 6 }}>
                          {r}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="panel">
                    <h2>Bibliography</h2>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5 }}>
                      {curriculum.syllabus.bibliography.map((b, i) => (
                        <li key={i} style={{ marginBottom: 6 }}>
                          {b}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>
            )}

            {/* SETTINGS TAB */}
            {tab === "settings" && (
              <section>
                <div className="page-header">
                  <div>
                    <h1>Settings & Local Data</h1>
                    <p>
                      Configure Gemini API access and back up or reset your
                      browser progress.
                    </p>
                  </div>
                </div>

                <div className="two-col">
                  <div className="panel">
                    <h2>Gemini API Configuration</h2>
                    <p className="panel-desc">
                      Server environment variable (<code>GEMINI_API_KEY</code>):{" "}
                      <strong>
                        {serverKeyConfigured === null
                          ? "Checking..."
                          : serverKeyConfigured
                            ? "Configured"
                            : "Not set"}
                      </strong>
                    </p>

                    <div className="field">
                      <label className="field-label" htmlFor="custom-api-key">
                        Optional Personal Gemini API Key (stored in browser
                        only)
                      </label>
                      <input
                        id="custom-api-key"
                        type="password"
                        className="text-input"
                        placeholder="AIza..."
                        value={apiKeyDraft}
                        onChange={(e) => setApiKeyDraft(e.target.value)}
                      />
                    </div>

                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => {
                          persistStore({
                            ...store,
                            customApiKey: apiKeyDraft.trim(),
                          });
                          setStatusMsg("Personal Gemini API key saved locally.");
                        }}
                      >
                        Save Key
                      </button>
                      {store.customApiKey && (
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setApiKeyDraft("");
                            persistStore({ ...store, customApiKey: "" });
                            setStatusMsg("Personal Gemini API key cleared.");
                          }}
                        >
                          Clear Key
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="panel">
                    <h2>Progress Backup & Reset</h2>
                    <p className="panel-desc">
                      All module mastery, cached questions, review queue, and
                      exam history are stored in browser{" "}
                      <code>localStorage</code>.
                    </p>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                        marginBottom: 16,
                      }}
                    >
                      <button
                        type="button"
                        className="btn"
                        onClick={handleExportJson}
                      >
                        <Download size={14} />
                        Export JSON Backup
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload size={14} />
                        Import JSON Backup
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="application/json"
                        style={{ display: "none" }}
                        onChange={handleImportFile}
                      />
                    </div>

                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          persistStore({ ...store, questionCache: {} });
                          setStatusMsg("Cached questions cleared.");
                        }}
                      >
                        Clear Question Cache
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => {
                          persistStore({
                            ...createEmptyStore(),
                            customApiKey: store.customApiKey,
                          });
                          setStatusMsg("All study progress has been reset.");
                        }}
                      >
                        Reset All Progress
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>

      {promptModuleId !== null &&
        (() => {
          const modalMod =
            curriculum.modules.find((m) => m.id === promptModuleId) ??
            selectedModule;
          const modalCached = store.questionCache[modalMod.id]?.length ?? 0;
          return (
            <ModuleEntryModal
              module={modalMod}
              isRead={store.readModules.includes(modalMod.id)}
              cachedCount={modalCached}
              hasApiKey={hasApiKey}
              isGenerating={isGenerating}
              count={count}
              difficulty={difficulty}
              onChangeCount={setCount}
              onChangeDifficulty={setDifficulty}
              onReviewFirst={() => {
                setPromptModuleId(null);
                setReviewGateModuleId(modalMod.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onJumpToMcq={() =>
                startGeneratedSession({
                  mode: "module",
                  title: `Module ${modalMod.id}: ${modalMod.title}`,
                  moduleIds: [modalMod.id],
                  count,
                  difficulty,
                  styles,
                })
              }
              onUseCached={() => startCachedModuleSession(modalMod.id)}
              onClose={() => setPromptModuleId(null)}
            />
          );
        })()}
    </div>
  );
}
