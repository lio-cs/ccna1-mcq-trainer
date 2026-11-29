"use client";

import type { Question } from "@/types/quiz";

interface QuestionCardProps {
  question: Question;
  selectedIndices: number[];
  submitted: boolean;
  isCorrect: boolean | null;
  onToggleOption: (index: number) => void;
  onSubmit: () => void;
  onNext: () => void;
  isLast: boolean;
}

const STYLE_LABELS: Record<Question["style"], string> = {
  conceptual: "Conceptual",
  cli: "Cisco IOS CLI",
  math: "Subnetting / Math",
  troubleshooting: "Troubleshooting",
};

export function QuestionCard({
  question,
  selectedIndices,
  submitted,
  isCorrect,
  onToggleOption,
  onSubmit,
  onNext,
  isLast,
}: QuestionCardProps) {
  const letters = ["A", "B", "C", "D", "E", "F"];
  const requiredCount = question.multiSelect ? question.correctIndices.length : 1;

  return (
    <article className="question-card" aria-live="polite">
      <div className="question-tags">
        <span className="tag tag-accent">
          Mod {question.moduleId} · {question.moduleTitle}
        </span>
        <span className="tag">{STYLE_LABELS[question.style]}</span>
        {question.multiSelect && (
          <span className="tag">Choose {requiredCount}</span>
        )}
      </div>

      <h2 className="question-stem">{question.stem}</h2>

      {question.codeBlock && (
        <pre className="code-block">
          <code>{question.codeBlock}</code>
        </pre>
      )}

      <div className="options-list" role="group" aria-label="Answer choices">
        {question.options.map((opt, idx) => {
          const isSelected = selectedIndices.includes(idx);
          const isRightOption = question.correctIndices.includes(idx);

          let cls = "option-btn";
          if (submitted) {
            if (isRightOption) cls += " correct";
            else if (isSelected && !isRightOption) cls += " incorrect";
          } else if (isSelected) {
            cls += " selected";
          }

          return (
            <button
              key={idx}
              type="button"
              id={`option-${idx}`}
              className={cls}
              disabled={submitted}
              onClick={() => onToggleOption(idx)}
              aria-pressed={isSelected}
            >
              <span className="option-key">{letters[idx] ?? idx + 1}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {submitted && (
        <div
          className={`explanation-box ${isCorrect ? "correct" : "incorrect"}`}
        >
          <p className="explanation-title">
            {isCorrect
              ? "Correct"
              : `Incorrect — correct answer${
                  question.correctIndices.length > 1 ? "s" : ""
                }: ${question.correctIndices
                  .map((i) => letters[i] ?? i + 1)
                  .join(", ")}`}
          </p>
          <p className="explanation-text">{question.explanation}</p>
          <div className="explanation-source">
            Reference: {question.sourceSection}
          </div>
        </div>
      )}

      <div className="quiz-actions">
        <span className="kbd-hint">
          Keys: 1–{question.options.length} to select · Enter to{" "}
          {submitted ? (isLast ? "finish" : "continue") : "check"}
        </span>

        {!submitted ? (
          <button
            type="button"
            id="check-answer-btn"
            className="btn btn-primary"
            disabled={selectedIndices.length === 0}
            onClick={onSubmit}
          >
            Check Answer
          </button>
        ) : (
          <button
            type="button"
            id="next-question-btn"
            className="btn btn-primary"
            onClick={onNext}
          >
            {isLast ? "View Results" : "Next Question"}
          </button>
        )}
      </div>
    </article>
  );
}
