import { isCoursePassed, isTermEligible, sum, sumCredits } from '../policy';
import { courseReqAst, evalReqBefore, orderPendingCourses } from '../requirements';
import type {
  Course,
  PlannerState,
  PolicyMode,
  ProgramPlan,
  SolveResult,
  TermConfig,
} from '../types';

type ReqAst = ReturnType<typeof courseReqAst>;

export interface Model {
  courses: Course[];
  state: PlannerState;
  terms: TermConfig[];
  mode: PolicyMode;
  pending: Course[];
  fixed: Record<string, number>;
  domains: Record<string, number[]>;
  ordered: Course[];
  astById: Map<string, ReqAst>;
  reverseCoreById: Map<string, string[]>;
  suffixCredits: number[];
  totalMaxCapacity: number;
}

export type Prepared =
  | { ready: false; result: SolveResult }
  | { ready: true; result: SolveResult; model: Model };

export function reqOkAt(model: Model, assign: Record<string, number | undefined>) {
  return (c: Course, idx: number) => evalReqBefore(model.astById.get(c.id) ?? null, assign, idx);
}

export function isEligibleAt(model: Model) {
  return (c: Course, idx: number) => model.domains[c.id].includes(idx);
}

function orderLegacy(pending: Course[], domains: Record<string, number[]>): Course[] | null {
  const pendingMap = Object.fromEntries(pending.map((c) => [c.id, c]));
  const remaining = [...pending];
  const ordered: Course[] = [];
  while (remaining.length > 0) {
    const ready = remaining.filter((c) =>
      c.req.every((id) => !pendingMap[id] || ordered.some((p) => p.id === id)),
    );
    if (ready.length === 0) return null;
    ready.sort(
      (a, b) =>
        domains[a.id].length - domains[b.id].length ||
        b.cr - a.cr ||
        a.level - b.level ||
        a.id.localeCompare(b.id),
    );
    const chosen = ready[0];
    ordered.push(chosen);
    remaining.splice(remaining.indexOf(chosen), 1);
  }
  return ordered;
}

function buildReverseCore(ordered: Course[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const c of ordered) {
    for (const cid of c.core || []) {
      const list = map.get(cid);
      if (list) list.push(c.id);
      else map.set(cid, [c.id]);
    }
  }
  return map;
}

function buildSuffixCredits(ordered: Course[]): number[] {
  const suffix = new Array<number>(ordered.length + 1).fill(0);
  for (let idx = ordered.length - 1; idx >= 0; idx--) {
    suffix[idx] = suffix[idx + 1] + ordered[idx].cr;
  }
  return suffix;
}

export function prepare(plan: ProgramPlan, s: PlannerState, mode: PolicyMode): Prepared {
  const courses = plan.courses;
  const terms = s.terms;
  const pending = courses.filter((c) => !isCoursePassed(c, s));
  const passedCourses = courses.filter((c) => isCoursePassed(c, s));
  const fixed: Record<string, number> = Object.fromEntries(passedCourses.map((c) => [c.id, -1]));
  const errors: string[] = [];
  const domains: Record<string, number[]> = {};

  for (const c of pending) {
    domains[c.id] = terms.map((_, i) => i).filter((i) => isTermEligible(c, i, s, mode));
    if (domains[c.id].length === 0) {
      errors.push(`${c.name}: no tiene un periodo permitido con las restricciones actuales.`);
    }
  }
  if (plan.blocked) errors.push(plan.blocked);

  const required = sum(pending.map((c) => c.cr));
  const lower = Math.max(0, required - sum(terms.map((t) => t.cover)));
  const blockedStatus = plan.blocked ? 'source_pending' : 'infeasible_under_model';
  const result: SolveResult = {
    required,
    lower,
    approved: sumCredits(courses) - required,
    unknown: courses.filter((c) => s.status[c.id] === 'unknown').length,
    count: 0,
    profiles: [],
    errors,
    nodes: 0,
    complete: true,
    status: blockedStatus,
    mode,
  };

  const totalMaxCapacity = sum(terms.map((t) => t.max));
  if (required > totalMaxCapacity) {
    errors.push('Los créditos pendientes superan la capacidad máxima total.');
  }
  if (errors.length > 0) return { ready: false, result };

  let ordered: Course[];
  if (mode === 'v16_legacy') {
    const legacy = orderLegacy(pending, domains);
    if (!legacy) {
      errors.push('Dependencia circular.');
      return { ready: false, result };
    }
    ordered = legacy;
  } else {
    const ord = orderPendingCourses(pending, new Set(passedCourses.map((c) => c.id)), domains);
    if (ord.hasCycle) {
      errors.push('Dependencia circular.');
      return { ready: false, result };
    }
    ordered = ord.ordered;
  }

  return {
    ready: true,
    result,
    model: {
      courses,
      state: s,
      terms,
      mode,
      pending,
      fixed,
      domains,
      ordered,
      astById: new Map(ordered.map((c) => [c.id, courseReqAst(c)])),
      reverseCoreById: buildReverseCore(ordered),
      suffixCredits: buildSuffixCredits(ordered),
      totalMaxCapacity,
    },
  };
}
