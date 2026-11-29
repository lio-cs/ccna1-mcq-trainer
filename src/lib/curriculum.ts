import rawCurriculum from "@/data/curriculum.json";
import type { CurriculumData, ModuleCurriculum } from "@/types/quiz";

export const curriculum = rawCurriculum as CurriculumData;

export const modulesById: Record<number, ModuleCurriculum> = Object.fromEntries(
  curriculum.modules.map((m) => [m.id, m]),
);

export function getModule(id: number): ModuleCurriculum | undefined {
  return modulesById[id];
}

export function getModules(ids: number[]): ModuleCurriculum[] {
  return ids
    .map((id) => modulesById[id])
    .filter((m): m is ModuleCurriculum => Boolean(m));
}
