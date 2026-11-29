"use client";

import { useEffect } from "react";
import { BookOpen, CheckCircle2, Sparkles, X } from "lucide-react";
import { estimateReadMinutes } from "@/lib/notes";
import type { Difficulty, ModuleCurriculum } from "@/types/quiz";

interface ModuleEntryModalProps {
  module: ModuleCurriculum;
  isRead: boolean;
  cachedCount: number;
  hasApiKey: boolean;
  isGenerating: boolean;
  count: number;
  difficulty: Difficulty;
  onChangeCount: (n: number) => void;
  onChangeDifficulty: (d: Difficulty) => void;
  onReviewFirst: () => void;
  onJumpToMcq: () => void;
  onUseCached: () => void;
  onClose: () => void;
}

export function ModuleEntryModal({
  module,
  isRead,
  cachedCount,
  hasApiKey,
  isGenerating,
  count,
  difficulty,
  onChangeCount,
  onChangeDifficulty,
  onReviewFirst,
  onJumpToMcq,
  onUseCached,
  onClose,
}: ModuleEntryModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const readMins = estimateReadMinutes(module.wordCount);

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="module-entry-title"
      >
        <div className="modal-head">
          <div>
            <div className="notes-meta-row" style={{ marginBottom: 6 }}>
              <span className="module-num">
                MODULE {module.id} · {module.sectionCode}
              </span>
              <span className="module-meta">
                {module.sections.length} topics · ~{readMins} min read
              </span>
              {isRead && (
                <span className="modal-studied-tag">
                  <CheckCircle2 size={12} /> Studied
                </span>
              )}
            </div>
            <h2 id="module-entry-title" className="modal-title">
              {module.title}
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <p className="modal-subtitle">
          How would you like to start this chapter?
        </p>

        <div className="modal-options-row">
          <div className="field" style={{ marginBottom: 0, flex: 1 }}>
            <span className="field-label">MCQ Length</span>
            <div className="segmented">
              {[5, 10, 15].map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`seg-btn ${count === n ? "active" : ""}`}
                  onClick={() => onChangeCount(n)}
                >
                  {n} Qs
                </button>
              ))}
            </div>
          </div>

          <div className="field" style={{ marginBottom: 0, flex: 1 }}>
            <span className="field-label">Difficulty</span>
            <div className="segmented">
              {(
                [
                  ["foundational", "Easy"],
                  ["exam", "Exam"],
                  ["hard", "Hard"],
                ] as const
              ).map(([val, label]) => (
                <button
                  key={val}
                  type="button"
                  className={`seg-btn ${difficulty === val ? "active" : ""}`}
                  onClick={() => onChangeDifficulty(val)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="entry-choice-grid">
          <button
            type="button"
            id="modal-review-first-btn"
            className="entry-choice-btn primary"
            onClick={onReviewFirst}
          >
            <div className="entry-choice-icon">
              <BookOpen size={20} />
            </div>
            <div className="entry-choice-body">
              <div className="entry-choice-title">Review First</div>
              <div className="entry-choice-desc">
                Walk through the quick bulleted summary notes (~{readMins} min),
                then jump straight into the chapter MCQ.
              </div>
            </div>
          </button>

          <button
            type="button"
            id="modal-jump-mcq-btn"
            className="entry-choice-btn"
            disabled={isGenerating || (!hasApiKey && cachedCount === 0)}
            onClick={hasApiKey ? onJumpToMcq : onUseCached}
          >
            <div className="entry-choice-icon">
              <Sparkles size={20} />
            </div>
            <div className="entry-choice-body">
              <div className="entry-choice-title">
                {isGenerating
                  ? "Generating MCQ..."
                  : "Jump Straight into MCQ"}
              </div>
              <div className="entry-choice-desc">
                {hasApiKey
                  ? `Skip the notes and generate ${count} fresh ${difficulty} questions with Gemini.`
                  : cachedCount > 0
                    ? `No Gemini API key set — practice ${Math.min(count, cachedCount)} cached questions.`
                    : "Configure GEMINI_API_KEY in Vercel or Settings to generate live MCQs."}
              </div>
            </div>
          </button>
        </div>

        {hasApiKey && cachedCount > 0 && (
          <div className="modal-cached-row">
            <span>
              You have <strong>{cachedCount}</strong> cached question
              {cachedCount === 1 ? "" : "s"} for Module {module.id}.
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onUseCached}
            >
              Use Cached Set Instead
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
