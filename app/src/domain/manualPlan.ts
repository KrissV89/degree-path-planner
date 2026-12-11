import {
  computeProfileMetadata,
  findPriorityViolation,
  isCoursePassed,
  isCoreSatisfied,
  isTermEligible,
  pairStats,
} from './policy';
import { courseReqAst, evalReqBefore, formatReqSummary } from './requirements';
import type {
  Course,
  ManualValidationResult,
  PlannerState,
  PolicyMode,
} from './types';

/**
 * Validates a complete proposed manual assignment against the exact same domain policy
 * as `solve()`. Never mutates the original profile or academic history.
 */
export function evaluateManualPlan(
  courses: Course[],
  s: PlannerState,
  assign: Record<string, number>,
  mode: PolicyMode = 'v17_corrected',
): ManualValidationResult {
  const terms = s.terms;
  const pending = courses.filter((c) => !isCoursePassed(c, s));
  const idxMap = new Map(terms.map((t, i) => [t.t, i]));
  const names = new Map(courses.map((c) => [c.id, c.name]));

  const A: Record<string, number | undefined> = Object.fromEntries(
    courses.filter((c) => isCoursePassed(c, s)).map((c) => [c.id, -1]),
  );

  const errors: string[] = [];
  const loads = terms.map(() => 0);
  const levels: number[][] = terms.map(() => []);

  for (const c of pending) {
    const i = idxMap.get(assign[c.id]);
    if (i === undefined) {
      errors.push(`${c.name}: falta un semestre válido.`);
      continue;
    }
    A[c.id] = i;
    loads[i] += c.cr;
    levels[i].push(c.level);
    if (!isTermEligible(c, i, s, mode)) {
      errors.push(
        `${c.name} no puede cursarse en el semestre ${terms[i].t} con las condiciones de este plan.`,
      );
    }
  }

  if (Object.keys(assign).some((id) => !pending.some((c) => c.id === id))) {
    errors.push('La distribución contiene materias que no están pendientes.');
  }

  const reqOk = (c: Course, i: number) => evalReqBefore(courseReqAst(c), A, i);
  const coreOk = (c: Course, i: number) => isCoreSatisfied(c, i, A);

  for (const c of pending) {
    const i = A[c.id];
    if (i === undefined) continue;
    if (!reqOk(c, i)) {
      const reqSummary = formatReqSummary(c, names);
      errors.push(`${c.name} requiere cursar antes ${reqSummary}.`);
    }
    if (!coreOk(c, i)) {
      errors.push(
        `${c.name} requiere ${(c.core || []).map((id) => names.get(id) || id).join(', ')} antes o en el mismo semestre.`,
      );
    }
  }

  for (const [i, t] of terms.entries()) {
    if (loads[i] > t.max) {
      errors.push(`Semestre ${t.t}: ${loads[i]} créditos. El máximo es ${t.max}.`);
    }
    if (levels[i].length > 0 && Math.max(...levels[i]) - Math.min(...levels[i]) + 1 > s.span) {
      errors.push(`Semestre ${t.t}: las materias abarcan demasiados niveles de la malla.`);
    }
  }

  if (s.priority !== false && errors.length === 0) {
    const violation = findPriorityViolation(
      pending,
      A,
      terms,
      s,
      mode,
      (c, i) => isTermEligible(c, i, s, mode),
      reqOk,
    );
    if (violation) {
      if (violation.courseB) {
        errors.push(
          `${violation.courseA.name} tiene prioridad sobre ${violation.courseB.name} en el semestre ${violation.termT}.`,
        );
      } else {
        errors.push(
          `${violation.courseA.name} tiene prioridad y puede cursarse en el semestre ${violation.termT}.`,
        );
      }
    }
  }

  const extras = loads.map((v, i) => Math.max(0, v - terms[i].cover));
  const cost = extras.reduce((acc, v, i) => acc + v * terms[i].price, 0);
  const pair = pairStats(s, A);
  const score: [number, number, number, number] = [
    pair.penalty,
    pending.filter((c) => s.professional === 'prefer' && c.professional && assign[c.id] < c.level).length,
    pending.reduce((acc, c) => acc + Math.max(0, c.level - assign[c.id]), 0),
    pending.reduce((acc, c) => acc + Math.max(0, assign[c.id] - c.level), 0),
  ];

  const meta = computeProfileMetadata(courses, terms, assign, extras, s);

  return {
    errors: [...new Set(errors)],
    profile: {
      assign: { ...assign },
      loads,
      extras,
      cost,
      extra: extras.reduce((a, b) => a + b, 0),
      pair,
      score,
      count: 1,
      authorizationRequired: meta.authorizationRequired,
      singleLevelTerms: meta.singleLevelTerms,
    },
  };
}
