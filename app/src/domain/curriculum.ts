import { collectReqIds, courseReqAst } from './requirements';
import type { Course, ProgramPlan } from './types';

/**
 * Read-only view over a program's courses.
 * Hides the lookup tables so callers ask questions ("what does X need?")
 * instead of scanning `plan.courses` by hand.
 */
export class Curriculum {
  private readonly byId: ReadonlyMap<string, Course>;

  constructor(readonly plan: ProgramPlan) {
    this.byId = new Map(plan.courses.map((c) => [c.id, c]));
  }

  get courses(): readonly Course[] {
    return this.plan.courses;
  }

  course(id: string): Course | undefined {
    return this.byId.get(id);
  }

  nameOf(id: string): string {
    return this.byId.get(id)?.name ?? id;
  }

  /** Courses named anywhere in the prerequisite expression of `id`. */
  prerequisitesOf(id: string): Course[] {
    const course = this.byId.get(id);
    if (!course) return [];
    return collectReqIds(courseReqAst(course))
      .map((reqId) => this.byId.get(reqId))
      .filter((c): c is Course => c !== undefined);
  }

  /** Courses that list `id` as a direct prerequisite. */
  dependentsOf(id: string): Course[] {
    return this.plan.courses.filter((c) => this.prerequisitesOf(c.id).some((p) => p.id === id));
  }

  creditsOf(ids: Iterable<string>): number {
    let total = 0;
    for (const id of ids) total += this.byId.get(id)?.cr ?? 0;
    return total;
  }

  /** Courses grouped by their level in the original curriculum, ordered by level. */
  byLevel(): Map<number, Course[]> {
    const levels = new Map<number, Course[]>();
    for (const c of [...this.plan.courses].sort((a, b) => a.level - b.level)) {
      levels.set(c.level, [...(levels.get(c.level) ?? []), c]);
    }
    return levels;
  }
}
