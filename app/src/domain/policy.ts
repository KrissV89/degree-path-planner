import type {
  Course,
  PairStats,
  PlannerState,
  PolicyMode,
  ProgramPlan,
  TermConfig,
} from './types';

export function hasCleanRecord(planId: string, plan: ProgramPlan, s: PlannerState): boolean {
  return (
    planId !== 'doble_programa' &&
    s.terms[0].t > 1 &&
    !plan.courses.some((c) => s.status[c.id] === 'failed')
  );
}

export const STANDARD_MIN_LOAD = 14;
export const ENGINEERING_MIN_LOAD = 7;
export const MIN_LOAD_FLOOR = 7;
const ENGINEERING_PLAN_IDS = ['electrica', 'electronica', 'doble_programa', 'industrial', 'sistemas', 'civil', 'mecanica'];

export function defaultMinLoad(planId: string): number {
  return ENGINEERING_PLAN_IDS.includes(planId) ? ENGINEERING_MIN_LOAD : STANDARD_MIN_LOAD;
}

export function termsBelowMinLoad(
  loads: number[],
  minLoad: number | undefined,
  termMaxes?: number[],
): number[] {
  if (!minLoad || minLoad <= 0) return [];
  let lastUsed = -1;
  loads.forEach((v, i) => {
    if (v > 0) lastUsed = i;
  });
  const below: number[] = [];
  for (let i = 0; i < lastUsed; i++) {
    const required = Math.min(minLoad, termMaxes?.[i] ?? minLoad);
    if (loads[i] > 0 && loads[i] < required) below.push(i);
  }
  return below;
}

export function sum(xs: number[]): number {
  let total = 0;
  for (const x of xs) total += x;
  return total;
}

export function sumCredits(courses: Course[]): number {
  let total = 0;
  for (const c of courses) total += c.cr;
  return total;
}

export function isCoursePassed(c: Course, s: PlannerState): boolean {
  const st = s.status[c.id];
  return st === 'passed' || st === 'assumed' || (s.assume && st === 'unknown');
}

export function pairStats(
  s: PlannerState,
  assign: Record<string, number | undefined>,
): PairStats {
  const active = (s.pairs || []).filter(
    (p) => (assign[p.a] ?? -1) >= 0 && (assign[p.b] ?? -1) >= 0,
  );
  const met = active.filter((p) => assign[p.a] === assign[p.b]);
  return {
    active: active.length,
    met: met.length,
    weight: sum(met.map((p) => p.weight)),
    total: sum(active.map((p) => p.weight)),
    penalty: sum(active.filter((p) => assign[p.a] !== assign[p.b]).map((p) => p.weight)),
  };
}

export function isTermEligible(
  c: Course,
  termIdx: number,
  s: PlannerState,
  mode: PolicyMode,
): boolean {
  const term = s.terms[termIdx];
  const t = term.t;
  if (c.fixedLevel && t !== c.level) return false;
  if (mode === 'legacy' || s.enforceWindow === true) {
    if (c.level > t + s.advance || c.level < t - s.lag) return false;
  }
  if (mode === 'legacy' || s.repeatFirstTermHard === true) {
    if (s.repeat && s.status[c.id] === 'failed' && termIdx !== 0) return false;
  }
  if (s.professional === 'forbid' && c.professional && t < c.level) return false;
  if (s.project && c.id === 'INV9732' && t !== c.level) return false;
  if (s.pins[c.id] && s.pins[c.id] !== t) return false;
  if (c.cr > term.max) return false;
  return true;
}

export function isCoreSatisfied(
  c: Course,
  termIdx: number,
  assign: Record<string, number | undefined>,
): boolean {
  return (c.core || []).every((id) => {
    const idx = assign[id];
    return idx !== undefined && idx <= termIdx;
  });
}

export function isCoreCompatiblePartial(
  c: Course,
  termIdx: number,
  assign: Record<string, number | undefined>,
): boolean {
  return (c.core || []).every((id) => {
    const idx = assign[id];
    return idx === undefined || idx <= termIdx;
  });
}

function spanFits(courses: Course[], candidate: Course, maxSpan: number): boolean {
  let lo = candidate.level;
  let hi = candidate.level;
  for (const x of courses) {
    if (x.level < lo) lo = x.level;
    if (x.level > hi) hi = x.level;
  }
  return hi - lo + 1 <= maxSpan;
}

export interface PriorityViolation {
  courseA: Course;
  courseB?: Course;
  termT: number;
}

export function findPriorityViolation(
  pending: Course[],
  assign: Record<string, number | undefined>,
  terms: TermConfig[],
  s: PlannerState,
  mode: PolicyMode,
  isEligibleAt: (c: Course, idx: number) => boolean,
  isReqOkAt: (c: Course, idx: number) => boolean,
): PriorityViolation | null {
  if (s.priority === false) return null;

  if (mode === 'legacy') {
    for (const a of pending) {
      const ai = assign[a.id];
      if (ai === undefined) continue;
      for (const b of pending) {
        const bi = assign[b.id];
        if (bi === undefined || bi >= ai) continue;
        const ta = terms[bi].t;
        const aFailed = s.status[a.id] === 'failed';
        const bFailed = s.status[b.id] === 'failed';
        const higher = (aFailed && !bFailed) || (!aFailed && !bFailed && a.level < ta && a.level < b.level);
        if (!higher || !isEligibleAt(a, bi)) continue;
        if (isReqOkAt(a, bi) && isCoreSatisfied(a, bi, assign)) {
          return { courseA: a, courseB: b, termT: ta };
        }
      }
    }
    return null;
  }

  const byTerm: Course[][] = terms.map(() => []);
  const loads: number[] = terms.map(() => 0);
  for (const c of pending) {
    const idx = assign[c.id];
    if (idx !== undefined) {
      byTerm[idx].push(c);
      loads[idx] += c.cr;
    }
  }

  for (const a of pending) {
    const ai = assign[a.id];
    if (ai === undefined) continue;
    const aFailed = s.status[a.id] === 'failed';

    for (let bi = 0; bi < ai; bi++) {
      const ta = terms[bi].t;
      const aOverdue = !aFailed && a.level < ta;
      if (!aFailed && !aOverdue) continue;
      if (!isEligibleAt(a, bi)) continue;
      if (!isReqOkAt(a, bi) || !isCoreSatisfied(a, bi, assign)) continue;

      const termCourses = byTerm[bi];
      if (loads[bi] + a.cr <= terms[bi].max && spanFits(termCourses, a, s.span)) {
        return { courseA: a, termT: ta };
      }

      const isHigherThan = (b: Course): boolean => {
        const bFailed = s.status[b.id] === 'failed';
        return (aFailed && !bFailed) || (!aFailed && !bFailed && a.level < ta && a.level < b.level);
      };

      const kept = new Set<string>(termCourses.filter((b) => !isHigherThan(b)).map((b) => b.id));
      let changed = true;
      while (changed) {
        changed = false;
        for (const x of termCourses) {
          if (!kept.has(x.id)) continue;
          for (const cid of x.core || []) {
            if (assign[cid] === bi && !kept.has(cid)) {
              kept.add(cid);
              changed = true;
            }
          }
        }
      }

      if (kept.size < termCourses.length) {
        const keptCourses = termCourses.filter((x) => kept.has(x.id));
        const keptLoad = keptCourses.reduce((acc, x) => acc + x.cr, 0);
        if (keptLoad + a.cr <= terms[bi].max && spanFits(keptCourses, a, s.span)) {
          const displaced = termCourses.find((x) => !kept.has(x.id));
          return { courseA: a, courseB: displaced, termT: ta };
        }
      }
    }
  }

  return null;
}

export function computeProfileMetadata(
  courses: Course[],
  terms: TermConfig[],
  assignByTermNumber: Record<number | string, number>,
  extras: number[],
  s: PlannerState,
): { authorizationRequired: boolean; singleLevelTerms: boolean[] } {
  const singleLevelTerms = terms.map((term) => {
    const levels = new Set<number>();
    for (const c of courses) {
      if (c.cr > 0 && assignByTermNumber[c.id] === term.t) {
        levels.add(c.level);
      }
    }
    return levels.size <= 1;
  });

  const hasExtras = extras.some((e) => e > 0);
  const relaxedRules = s.priority === false || s.span > 3;
  return {
    authorizationRequired: hasExtras || relaxedRules,
    singleLevelTerms,
  };
}
