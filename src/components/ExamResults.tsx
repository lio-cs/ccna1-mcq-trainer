"use client";

import { breakdownByModule, calculateGrade } from "@/lib/grading";
import type { AnsweredRecord } from "@/types/quiz";

interface ExamResultsProps {
  title: string;
  records: AnsweredRecord[];
  onBack: () => void;
  onRetryMissed?: () => void;
  onGenerateFresh?: () => void;
  isGenerating?: boolean;
}

export function ExamResults({
  title,
  records,
  onBack,
  onRetryMissed,
  onGenerateFresh,
  isGenerating = false,
}: ExamResultsProps) {
  const correctCount = records.filter((r) => r.isCorrect).length;
  const grade = calculateGrade(correctCount, records.length);
  const breakdown = breakdownByModule(records);
  const missed = records.filter((r) => !r.isCorrect);

  return (
    <section className="quiz-shell">
      <div className="page-header">
        <div>
          <h1>{title} — Results</h1>
          <p>
            Evaluated on the University of Pécs (IVB127ANMI) exam grading scale
          </p>
        </div>
        <button type="button" className="btn" onClick={onBack}>
          Back to Overview
        </button>
      </div>

      <div className="grade-banner">
        <div>
          <div className="stat-label">Score</div>
          <div className="grade-score">{grade.percentage}%</div>
          <div className="stat-sub">
            {correctCount} of {records.length} correct
          </div>
        </div>
        <div style={{ textAlign: "right" }}>
          <div className="stat-label">PTE Exam Grade</div>
          <div className={`grade-pill ${grade.passed ? "pass" : "fail"}`}>
            {grade.label} ({grade.grade})
          </div>
          <div className="stat-sub" style={{ marginTop: 6 }}>
            Pass threshold: 40% · Excellent: 85%+
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          marginBottom: 22,
        }}
      >
        {missed.length > 0 && onRetryMissed && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRetryMissed}
          >
            Review {missed.length} Missed Question
            {missed.length === 1 ? "" : "s"}
          </button>
        )}
        {onGenerateFresh && (
          <button
            type="button"
            className="btn"
            disabled={isGenerating}
            onClick={onGenerateFresh}
          >
            {isGenerating ? "Generating Fresh Set..." : "Generate Fresh Set"}
          </button>
        )}
      </div>

      <div className="panel" style={{ marginBottom: 20 }}>
        <h2>Module Breakdown</h2>
        <table className="data-table">
          <thead>
            <tr>
              <th>Module</th>
              <th>Correct</th>
              <th>Accuracy</th>
            </tr>
          </thead>
          <tbody>
            {breakdown.map((row) => (
              <tr key={row.moduleId}>
                <td>
                  <strong>Mod {row.moduleId}</strong> · {row.moduleTitle}
                </td>
                <td>
                  {row.correct} / {row.total}
                </td>
                <td>
                  <span
                    style={{
                      color:
                        row.percentage >= 70
                          ? "var(--success)"
                          : row.percentage >= 40
                            ? "var(--warning)"
                            : "var(--danger)",
                      fontWeight: 600,
                    }}
                  >
                    {row.percentage}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {missed.length > 0 && (
        <div className="panel">
          <h2>Missed Questions (Added to Review Queue)</h2>
          <p className="panel-desc">
            Answer each missed question correctly twice in Review Queue to
            graduate it.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {missed.map((rec, idx) => (
              <div
                key={`${rec.question.id}-${idx}`}
                style={{
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border)",
                  background: "var(--surface-subtle)",
                }}
              >
                <div className="stat-label">
                  Mod {rec.question.moduleId} · {rec.question.sourceSection}
                </div>
                <p
                  style={{
                    margin: "4px 0 8px",
                    fontWeight: 600,
                    fontSize: 14,
                  }}
                >
                  {rec.question.stem}
                </p>
                <p
                  style={{
                    margin: "0 0 6px",
                    fontSize: 13,
                    color: "var(--success)",
                  }}
                >
                  Correct:{" "}
                  {rec.question.correctIndices
                    .map((i) => rec.question.options[i])
                    .join(" | ")}
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "var(--text-muted)",
                  }}
                >
                  {rec.question.explanation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
