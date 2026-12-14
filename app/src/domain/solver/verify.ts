import {
  findPriorityViolation,
  isCoreSatisfied,
  isCoursePassed,
  isTermEligible,
  sum,
} from '../policy';
import { courseReqAst, evalReqBefore } from '../requirements';
import type { PlannerState, PolicyMode, ProgramPlan, ScheduleProfile } from '../types';

/**
 * Independent schedule checker: validates coverage, duplicates, eligibility, AST prerequisites,
 * corequisites, loads, level spans, priority, extras and marginal cost against `plan` and `state`.
 */
export function verifyScheduleIndependent(
  plan: ProgramPlan,
  s: PlannerState,
  profile: ScheduleProfile,
  mode: PolicyMode = 'v17_corrected',
): string[] {
  const errors: string[] = [];
  const pending = plan.courses.filter((c) => !isCoursePassed(c, s));
  const pendingIds = new Set(pending.map((c) => c.id));
  const termIdxByNumber = new Map(s.terms.map((t, i) => [t.t, i]));

  const assignIdx: Record<string, number | undefined> = Object.fromEntries(
    plan.courses.filter((c) => isCoursePassed(c, s)).map((c) => [c.id, -1]),
  );

  for (const id of Object.keys(profile.assign)) {
    if (!pendingIds.has(id)) {
      errors.push(`Unexpected assigned course ${id}`);
    }
  }

  const loads = s.terms.map(() => 0);
  const levels: number[][] = s.terms.map(() => []);

  for (const c of pending) {
    const tNum = profile.assign[c.id];
    const idx = termIdxByNumber.get(tNum);
    if (idx === undefined) {
      errors.push(`Missing or invalid term for ${c.id}: ${String(tNum)}`);
      continue;
    }
    assignIdx[c.id] = idx;
    loads[idx] += c.cr;
    levels[idx].push(c.level);
    if (!isTermEligible(c, idx, s, mode)) {
      errors.push(`Ineligible assignment ${c.id} in term ${tNum}`);
    }
  }

  for (const c of pending) {
    const idx = assignIdx[c.id];
    if (idx === undefined) continue;
    if (!evalReqBefore(courseReqAst(c), assignIdx, idx)) {
      errors.push(`Unsatisfied prerequisite AST for ${c.id} at index ${idx}`);
    }
    if (!isCoreSatisfied(c, idx, assignIdx)) {
      errors.push(`Unsatisfied corequisite for ${c.id} at index ${idx}`);
    }
  }

  for (let i = 0; i < s.terms.length; i++) {
    if (loads[i] !== profile.loads[i]) {
      errors.push(`Load mismatch at term ${s.terms[i].t}: ${loads[i]} vs ${profile.loads[i]}`);
    }
    if (loads[i] > s.terms[i].max) {
      errors.push(`Capacity exceeded at term ${s.terms[i].t}: ${loads[i]} > ${s.terms[i].max}`);
    }
    if (levels[i].length > 0 && Math.max(...levels[i]) - Math.min(...levels[i]) + 1 > s.span) {
      errors.push(`Span exceeded at term ${s.terms[i].t}`);
    }
  }

  const extras = loads.map((v, i) => Math.max(0, v - s.terms[i].cover));
  const extraSum = sum(extras);
  const cost = sum(extras.map((v, i) => v * s.terms[i].price));
  if (extraSum !== profile.extra) errors.push(`Extra sum mismatch: ${extraSum} vs ${profile.extra}`);
  if (cost !== profile.cost) errors.push(`Cost mismatch: ${cost} vs ${profile.cost}`);

  const violation = findPriorityViolation(
    pending,
    assignIdx,
    s.terms,
    s,
    mode,
    (c, idx) => isTermEligible(c, idx, s, mode),
    (c, idx) => evalReqBefore(courseReqAst(c), assignIdx, idx),
  );
  if (violation) {
    errors.push(`Priority violation: ${violation.courseA.id} at term ${violation.termT}`);
  }

  return errors;
}
