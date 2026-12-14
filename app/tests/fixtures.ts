import { createDefaultState } from '../src/domain/storage';
import type { Course, PlannerState, ProgramPlan, TermConfig } from '../src/domain/types';

export function course(id: string, level: number, cr = 3, extra: Partial<Course> = {}): Course {
  return { id, name: `Materia ${id}`, level, cr, req: [], core: [], allReq: true, ...extra };
}

export function planOf(courses: Course[], cover = 3): ProgramPlan {
  return { name: 'Plan de prueba', version: '1', n: 3, cover, price: 1, courses };
}

export function stateOf(
  plan: ProgramPlan,
  terms: TermConfig[],
  patch: Partial<PlannerState> = {},
): PlannerState {
  return { ...createDefaultState('prueba', plan), terms, ...patch };
}

export function oneCoursePerTerm(count: number): TermConfig[] {
  return Array.from({ length: count }, (_, i) => ({ t: i + 1, cover: 3, max: 3, price: 1 }));
}
