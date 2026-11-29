import { GoogleGenAI, Type } from "@google/genai";
import { curriculum, getModules } from "@/lib/curriculum";
import type {
  Difficulty,
  ModuleCurriculum,
  Question,
  QuestionStyle,
} from "@/types/quiz";

export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";

const MODEL_FALLBACK_CHAIN = Array.from(
  new Set([
    GEMINI_MODEL,
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite",
    "gemini-flash-latest",
  ]),
);

const VALID_STYLES = new Set<QuestionStyle>([
  "conceptual",
  "cli",
  "math",
  "troubleshooting",
]);

interface RawGeminiQuestion {
  moduleId: number;
  style: string;
  multiSelect: boolean;
  stem: string;
  codeBlock?: string;
  options: string[];
  correctIndices: number[];
  explanation: string;
  sourceSection: string;
}

const QUESTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          moduleId: { type: Type.INTEGER },
          style: {
            type: Type.STRING,
            enum: ["conceptual", "cli", "math", "troubleshooting"],
          },
          multiSelect: { type: Type.BOOLEAN },
          stem: { type: Type.STRING },
          codeBlock: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          correctIndices: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
          },
          explanation: { type: Type.STRING },
          sourceSection: { type: Type.STRING },
        },
        required: [
          "moduleId",
          "style",
          "multiSelect",
          "stem",
          "options",
          "correctIndices",
          "explanation",
          "sourceSection",
        ],
      },
    },
  },
  required: ["questions"],
};

function formatModulesForPrompt(modules: ModuleCurriculum[]): string {
  // Keep prompt compact when many modules are selected for Exam Simulator
  const perModuleCharCap = modules.length > 4 ? 2200 : 8000;
  return modules
    .map((m) => {
      const body = m.sections
        .map((s) => `### ${s.heading}\n${s.content}`)
        .join("\n\n");
      const trimmed =
        body.length > perModuleCharCap
          ? `${body.slice(0, perModuleCharCap)}...`
          : body;
      return `## Module ${m.id} (${m.sectionCode}): ${m.title}\n${trimmed}`;
    })
    .join("\n\n---\n\n");
}

function buildPrompt(params: {
  modules: ModuleCurriculum[];
  count: number;
  difficulty: Difficulty;
  styles: QuestionStyle[];
  excludeStems: string[];
}): string {
  const { modules, count, difficulty, styles, excludeStems } = params;
  const difficultyGuide: Record<Difficulty, string> = {
    foundational:
      "Foundational: focus on core definitions, OSI/TCP-IP layer roles, basic command purposes, and straightforward recall.",
    exam:
      "Exam-Level (CCNA 1 / University of Pécs written exam): mix conceptual understanding with applied scenarios, subnetting/conversion calculations, and Cisco IOS CLI syntax.",
    hard:
      "Hard: emphasize multi-step troubleshooting, subtle edge cases (e.g., VLSM boundaries, ARP vs default gateway MAC rewriting, TCP/UDP header behavior, IPv6 SLAAC/EUI-64, IOS config modes), and plausible distractors.",
  };

  const styleList = styles.join(", ");
  const excludeBlock =
    excludeStems.length > 0
      ? `\nAVOID repeating or paraphrasing these previously asked questions:\n${excludeStems
          .slice(0, 25)
          .map((s) => `- ${s.slice(0, 140)}`)
          .join("\n")}\n`
      : "";

  const outcomes = curriculum.syllabus.learningOutcomes
    .map((o) => `- ${o}`)
    .join("\n");

  return `You are an expert Cisco NetAcad CCNA 1 (ITN v7.02) instructor writing authentic multiple-choice exam questions for the University of Pécs course "IP Based Systems 1 (IVB127ANMI)".

COURSE LEARNING OUTCOMES:
${outcomes}

TASK:
Generate exactly ${count} high-quality, technically accurate multiple-choice questions strictly grounded in the NetAcad module summaries below.

CONSTRAINTS:
- Spread questions evenly across the selected module IDs: [${modules.map((m) => m.id).join(", ")}].
- Difficulty: ${difficultyGuide[difficulty]}
- Requested question styles: ${styleList}. Use "codeBlock" (plain text monospace, no markdown fences) whenever a question shows Cisco IOS CLI output/commands, IP tables, or packet headers; otherwise omit or leave "codeBlock" empty.
- Include mostly single-choice questions (4 options, 1 correct index) and roughly 15–25% multi-select questions (4 or 5 options, exactly 2 correct indices, and explicitly end the stem with "(Choose two.)").
- Every option must be plausible, concise, and free of "All of the above" / "None of the above".
- Double-check all binary/hex/IPv4/IPv6 math before setting "correctIndices" (0-based indices into "options").
- "explanation" must clearly justify why the correct option(s) are right and briefly note why key distractors are wrong.
- "sourceSection" must cite the exact module number and heading from the material below (e.g., "Module 11 — IPv4 Network Structure").
${excludeBlock}
SOURCE MATERIAL:
${formatModulesForPrompt(modules)}`;
}

export function validateAndNormalizeQuestions(
  rawList: unknown,
  allowedModuleIds: number[],
  difficulty: Difficulty,
): Question[] {
  if (!Array.isArray(rawList)) return [];
  const allowedSet = new Set(allowedModuleIds);
  const fallbackModuleId = allowedModuleIds[0];
  const valid: Question[] = [];

  for (const item of rawList as RawGeminiQuestion[]) {
    if (!item || typeof item !== "object") continue;
    const stem = typeof item.stem === "string" ? item.stem.trim() : "";
    const options = Array.isArray(item.options)
      ? item.options
          .map((o) => (typeof o === "string" ? o.trim() : ""))
          .filter(Boolean)
      : [];
    if (!stem || options.length < 3 || options.length > 6) continue;

    const rawIndices = Array.isArray(item.correctIndices)
      ? item.correctIndices
      : [];
    const uniqueIndices = Array.from(
      new Set(
        rawIndices.filter(
          (i): i is number =>
            Number.isInteger(i) && i >= 0 && i < options.length,
        ),
      ),
    ).sort((a, b) => a - b);

    if (uniqueIndices.length === 0) continue;

    const moduleId = allowedSet.has(item.moduleId)
      ? item.moduleId
      : fallbackModuleId;
    const mod = getModules([moduleId])[0];
    const style: QuestionStyle = VALID_STYLES.has(item.style as QuestionStyle)
      ? (item.style as QuestionStyle)
      : "conceptual";
    const multiSelect = uniqueIndices.length > 1;
    const codeBlock =
      typeof item.codeBlock === "string" && item.codeBlock.trim().length > 0
        ? item.codeBlock.trim()
        : undefined;

    valid.push({
      id: `q-${moduleId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      moduleId,
      moduleTitle: mod ? mod.title : `Module ${moduleId}`,
      style,
      difficulty,
      multiSelect,
      stem,
      codeBlock,
      options,
      correctIndices: uniqueIndices,
      explanation:
        typeof item.explanation === "string" && item.explanation.trim()
          ? item.explanation.trim()
          : "Review the cited NetAcad module summary section for details.",
      sourceSection:
        typeof item.sourceSection === "string" && item.sourceSection.trim()
          ? item.sourceSection.trim()
          : `Module ${moduleId} — ${mod?.title ?? "Summary"}`,
    });
  }

  return valid;
}

export async function generateQuestionsWithGemini(params: {
  apiKey: string;
  moduleIds: number[];
  count: number;
  difficulty: Difficulty;
  styles: QuestionStyle[];
  excludeStems?: string[];
}): Promise<{ questions: Question[]; model: string }> {
  const modules = getModules(params.moduleIds);
  if (modules.length === 0) {
    throw new Error("No valid module IDs were provided.");
  }

  const ai = new GoogleGenAI({ apiKey: params.apiKey });
  const prompt = buildPrompt({
    modules,
    count: params.count,
    difficulty: params.difficulty,
    styles: params.styles,
    excludeStems: params.excludeStems ?? [],
  });

  let responseText: string | undefined;
  let usedModel = GEMINI_MODEL;
  let lastError: unknown;

  for (const modelName of MODEL_FALLBACK_CHAIN) {
    try {
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: QUESTION_RESPONSE_SCHEMA,
          temperature: 0.7,
        },
      });
      responseText = response.text;
      usedModel = modelName;
      break;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isModelNotFound =
        msg.includes("404") ||
        msg.includes("NOT_FOUND") ||
        msg.toLowerCase().includes("no longer available");
      if (!isModelNotFound) {
        throw err;
      }
    }
  }

  if (!responseText) {
    if (lastError instanceof Error) throw lastError;
    throw new Error("Gemini returned an empty response.");
  }

  let parsed: { questions?: unknown };
  try {
    parsed = JSON.parse(responseText) as { questions?: unknown };
  } catch {
    throw new Error("Gemini returned malformed JSON.");
  }

  const questions = validateAndNormalizeQuestions(
    parsed.questions,
    modules.map((m) => m.id),
    params.difficulty,
  );

  if (questions.length === 0) {
    throw new Error("No valid questions could be extracted from Gemini output.");
  }

  return { questions, model: usedModel };
}
