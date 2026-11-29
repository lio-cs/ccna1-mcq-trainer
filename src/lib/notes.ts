import type { ModuleCurriculum } from "@/types/quiz";

export interface NoteBullet {
  text: string;
  isSubItem: boolean;
}

/**
 * Splits a NetAcad summary block into clean, scannable study note bullets
 * while preserving IPv4/IPv6 addresses, domains, version numbers, and abbreviations.
 */
export function contentToNoteBullets(content: string): NoteBullet[] {
  const bullets: NoteBullet[] = [];
  const rawLines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  for (const line of rawLines) {
    if (line.startsWith("- ") || line.startsWith("• ")) {
      bullets.push({ text: line.slice(2).trim(), isSubItem: true });
      continue;
    }

    // Protect dots inside IPv4 addresses, domains, decimals, and common abbreviations
    const protectedLine = line
      .replace(/\b(\d+)\.(\d+)/g, "$1\u0000$2")
      .replace(/\b(www|netacad|cisco|e\.g|i\.e|vs|etc|v\d+)\./gi, (m) =>
        m.replace(/\./g, "\u0000"),
      )
      .replace(/\.([a-z]{2,4})\b/gi, "\u0000$1");

    // Split on sentence boundaries: punctuation followed by whitespace and a capital letter or digit
    const sentences = protectedLine
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"“(\[])/)
      .map((s) => s.replace(/\u0000/g, ".").trim())
      .filter(Boolean);

    for (const sentence of sentences) {
      bullets.push({ text: sentence, isSubItem: false });
    }
  }

  return bullets;
}

export function estimateReadMinutes(wordCount: number): number {
  return Math.max(1, Math.ceil(wordCount / 200));
}

export interface ModuleSearchResult {
  module: ModuleCurriculum;
  matchCount: number;
}

export function searchModules(
  modules: ModuleCurriculum[],
  query: string,
): ModuleSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) {
    return modules.map((module) => ({ module, matchCount: 0 }));
  }

  const results: ModuleSearchResult[] = [];
  for (const mod of modules) {
    const haystack = [
      `module ${mod.id}`,
      mod.title,
      ...mod.sections.flatMap((s) => [s.heading, s.content]),
    ]
      .join("\n")
      .toLowerCase();

    let count = 0;
    let pos = haystack.indexOf(q);
    while (pos !== -1) {
      count += 1;
      pos = haystack.indexOf(q, pos + q.length);
    }

    if (count > 0) {
      results.push({ module: mod, matchCount: count });
    }
  }

  return results;
}
