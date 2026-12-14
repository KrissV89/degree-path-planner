import {
  computeProfileMetadata,
  findPriorityViolation,
  isCoreCompatiblePartial,
  isCoreSatisfied,
  isCoursePassed,
  isTermEligible,
  pairStats,
  sum,
  sumCredits,
} from './policy';
import {
  canSatisfyReqBefore,
  courseReqAst,
  evalReqBefore,
  orderPendingCourses,
} from './requirements';
import type {
  Course,
  PlannerState,
  PolicyMode,
  ProgramPlan,
  ScenarioRow,
  ScheduleProfile,
  SolveOptions,
  SolveResult,
  SolveStatus,
} from './types';

/** Search guardrail: past this many nodes the answer is reported as unproven. */
const DEFAULT_MAX_NODES = 2_000_000;

/** Lexicographic comparison: negative when `a` is the better (smaller) key. */
export function compareLex(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

/** Tie-break order for plans: fewest extra credits, then cost, then the preference scores. */
function profileSortKey(p: ScheduleProfile): number[] {
  return [
    p.extra,
    p.cost,
    p.score[0],
    p.score[1],
    Math.max(...p.extras),
    p.extras[0] ?? 0,
    p.score[2],
    p.score[3],
  ];
}

/**
 * Exact search for the best semester-by-semester plan.
 *
 * 1. Build each pending course's domain: the terms where it may legally go.
 * 2. Order the courses (prerequisites first) and assign one term at a time,
 *    pruning branches that break prerequisites, corequisites or capacity.
 * 3. Keep the best complete plan by `profileSortKey`.
 * 4. Stop at `maxNodes`; the result then says it is unproven, never optimal.
 */
export function solve(
  plan: ProgramPlan,
  s: PlannerState,
  options: SolveOptions = {},
): SolveResult {
  const mode: PolicyMode = options.mode ?? 'v17_corrected';
  const maxNodes = options.maxNodes ?? DEFAULT_MAX_NODES;
  const onProgress = options.onProgress;

  const courses = plan.courses;
  const terms = s.terms;
  const n = terms.length;
  const pending = courses.filter((c) => !isCoursePassed(c, s));
  const passedCourses = courses.filter((c) => isCoursePassed(c, s));
  const fixed: Record<string, number> = Object.fromEntries(passedCourses.map((c) => [c.id, -1]));
  const errors: string[] = [];
  const domains: Record<string, number[]> = {};

  for (const c of pending) {
    domains[c.id] = terms
      .map((_, i) => i)
      .filter((i) => isTermEligible(c, i, s, mode));
    if (domains[c.id].length === 0) {
      errors.push(`${c.name}: no tiene un periodo permitido con las restricciones actuales.`);
    }
  }

  if (plan.blocked) errors.push(plan.blocked);

  const required = sum(pending.map((c) => c.cr));
  const lower = Math.max(0, required - sum(terms.map((t) => t.cover)));
  const totalPlanCredits = sumCredits(courses);
  const result: SolveResult = {
    required,
    lower,
    approved: totalPlanCredits - required,
    unknown: courses.filter((c) => s.status[c.id] === 'unknown').length,
    count: 0,
    profiles: [],
    errors,
    nodes: 0,
    complete: true,
    status: plan.blocked ? 'source_pending' : 'infeasible_under_model',
    mode,
  };

  if (required > sum(terms.map((t) => t.max))) {
    errors.push('Los créditos pendientes superan la capacidad máxima total.');
  }
  if (errors.length > 0) {
    result.status = plan.blocked ? 'source_pending' : 'infeasible_under_model';
    return result;
  }

  let ordered: Course[] = [];
  if (mode === 'v16_legacy') {
    const pendingMap = Object.fromEntries(pending.map((c) => [c.id, c]));
    const remaining = [...pending];
    while (remaining.length > 0) {
      const ready = remaining.filter((c) =>
        c.req.every((id) => !pendingMap[id] || ordered.some((p) => p.id === id)),
      );
      if (ready.length === 0) {
        errors.push('Dependencia circular.');
        result.status = 'infeasible_under_model';
        return result;
      }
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
  } else {
    const passedIds = new Set(passedCourses.map((c) => c.id));
    const ord = orderPendingCourses(pending, passedIds, domains);
    if (ord.hasCycle) {
      errors.push('Dependencia circular.');
      result.status = 'infeasible_under_model';
      return result;
    }
    ordered = ord.ordered;
  }

  const astById = new Map(ordered.map((c) => [c.id, courseReqAst(c)]));
  const reverseCoreById = new Map<string, string[]>();
  for (const c of ordered) {
    for (const cid of c.core || []) {
      const list = reverseCoreById.get(cid);
      if (list) list.push(c.id);
      else reverseCoreById.set(cid, [c.id]);
    }
  }

  // Suffix sum of remaining credits for O(1) capacity lower-bound pruning in v17_corrected.
  const suffixCredits = new Array<number>(ordered.length + 1).fill(0);
  for (let idx = ordered.length - 1; idx >= 0; idx--) {
    suffixCredits[idx] = suffixCredits[idx + 1] + ordered[idx].cr;
  }
  const totalMaxCapacity = sum(terms.map((t) => t.max));

  const load = new Array<number>(n).fill(0);
  const minLvl = new Array<number>(n).fill(99);
  const maxLvl = new Array<number>(n).fill(0);
  const assign: Record<string, number | undefined> = { ...fixed };
  const profiles = new Map<string, ScheduleProfile>();
  let totalAssignedLoad = 0;

  const isEligibleAt = (c: Course, idx: number) => domains[c.id].includes(idx);
  const isReqOkAt = (c: Course, idx: number) =>
    evalReqBefore(astById.get(c.id) ?? null, assign, idx);

  const forwardCheckOk = (nextK: number): boolean => {
    if (totalMaxCapacity - totalAssignedLoad < suffixCredits[nextK]) return false;
    for (let m = nextK; m < ordered.length; m++) {
      const u = ordered[m];
      const uAst = astById.get(u.id) ?? null;
      const uRevCore = reverseCoreById.get(u.id) ?? [];
      let hasValidTerm = false;
      for (const idx of domains[u.id]) {
        if (load[idx] + u.cr > terms[idx].max) continue;
        const lo = Math.min(minLvl[idx], u.level);
        const hi = Math.max(maxLvl[idx], u.level);
        if (hi - lo + 1 > s.span) continue;
        if (!canSatisfyReqBefore(uAst, assign, idx)) continue;
        if ((u.core || []).some((cid) => assign[cid] !== undefined && assign[cid]! > idx)) continue;
        if (uRevCore.some((depId) => assign[depId] !== undefined && assign[depId]! < idx)) continue;
        hasValidTerm = true;
        break;
      }
      if (!hasValidTerm) return false;
    }
    return true;
  };

  function visit(k: number, penalty: number, early: number, delay: number): void {
    if (!result.complete) return;
    result.nodes++;
    if (onProgress && result.nodes % 25_000 === 0) {
      onProgress(result.nodes);
    }
    if (result.nodes > maxNodes) {
      result.complete = false;
      return;
    }

    if (k === ordered.length) {
      for (const c of pending) {
        if (!evalReqBefore(astById.get(c.id) ?? null, assign, assign[c.id]!)) return;
      }
      const violation = findPriorityViolation(
        pending,
        assign,
        terms,
        s,
        mode,
        isEligibleAt,
        isReqOkAt,
      );
      if (violation) return;

      const extras = load.map((v, i) => Math.max(0, v - terms[i].cover));
      const cost = sum(extras.map((v, i) => v * terms[i].price));
      const key = load.join('/');
      const prev = profiles.get(key);
      result.count++;
      const pair = pairStats(s, assign);
      const score: [number, number, number, number] = [pair.penalty, penalty, early, delay];

      if (!prev || compareLex(score, prev.score) < 0) {
        const assignByTermNumber = Object.fromEntries(
          pending.map((c) => [c.id, terms[assign[c.id]!].t]),
        );
        const meta = computeProfileMetadata(courses, terms, assignByTermNumber, extras, s);
        profiles.set(key, {
          loads: [...load],
          extras,
          cost,
          extra: sum(extras),
          score,
          pair,
          assign: assignByTermNumber,
          count: (prev?.count ?? 0) + 1,
          authorizationRequired: meta.authorizationRequired,
          singleLevelTerms: meta.singleLevelTerms,
        });
      } else {
        prev.count++;
      }
      return;
    }

    if (mode === 'v17_corrected' && !forwardCheckOk(k)) {
      return;
    }

    const c = ordered[k];
    const sortedDomains = [...domains[c.id]].sort(
      (a, b) => Math.abs(terms[a].t - c.level) - Math.abs(terms[b].t - c.level) || a - b,
    );

    for (const i of sortedDomains) {
      if (load[i] + c.cr > terms[i].max) continue;
      if (!canSatisfyReqBefore(astById.get(c.id) ?? null, assign, i)) continue;
      if (!isCoreCompatiblePartial(c, i, assign)) continue;
      if ((reverseCoreById.get(c.id) ?? []).some((depId) => assign[depId] !== undefined && assign[depId]! < i)) {
        continue;
      }

      const lo = Math.min(minLvl[i], c.level);
      const hi = Math.max(maxLvl[i], c.level);
      if (hi - lo + 1 > s.span) continue;

      const oldLo = minLvl[i];
      const oldHi = maxLvl[i];
      minLvl[i] = lo;
      maxLvl[i] = hi;
      load[i] += c.cr;
      totalAssignedLoad += c.cr;
      assign[c.id] = i;

      const t = terms[i].t;
      visit(
        k + 1,
        penalty + (s.professional === 'prefer' && c.professional && t < c.level ? 1 : 0),
        early + Math.max(0, c.level - t),
        delay + Math.max(0, t - c.level),
      );

      delete assign[c.id];
      load[i] -= c.cr;
      totalAssignedLoad -= c.cr;
      minLvl[i] = oldLo;
      maxLvl[i] = oldHi;
    }
  }

  visit(0, 0, 0, 0);

  // If v17_corrected hit node budget before finding any feasible solution, run a fast bounded
  // first-feasible pass (never claiming optimality) to surface an unproven feasible candidate if one exists.
  if (mode === 'v17_corrected' && !result.complete && profiles.size === 0) {
    let heuristicNodes = 0;
    const hLoad = new Array<number>(n).fill(0);
    const hMin = new Array<number>(n).fill(99);
    const hMax = new Array<number>(n).fill(0);
    const hAssign: Record<string, number | undefined> = { ...fixed };

    const findFirst = (k: number, penalty: number, early: number, delay: number): boolean => {
      if (++heuristicNodes > 50_000) return false;
      if (k === ordered.length) {
        const violation = findPriorityViolation(
          pending,
          hAssign,
          terms,
          s,
          mode,
          isEligibleAt,
          (c, idx) => evalReqBefore(astById.get(c.id) ?? null, hAssign, idx),
        );
        if (violation) return false;
        const extras = hLoad.map((v, i) => Math.max(0, v - terms[i].cover));
        const cost = sum(extras.map((v, i) => v * terms[i].price));
        const pair = pairStats(s, hAssign);
        const assignByTermNumber = Object.fromEntries(
          pending.map((c) => [c.id, terms[hAssign[c.id]!].t]),
        );
        const meta = computeProfileMetadata(courses, terms, assignByTermNumber, extras, s);
        profiles.set(hLoad.join('/'), {
          loads: [...hLoad],
          extras,
          cost,
          extra: sum(extras),
          score: [pair.penalty, penalty, early, delay],
          pair,
          assign: assignByTermNumber,
          count: 1,
          authorizationRequired: meta.authorizationRequired,
          singleLevelTerms: meta.singleLevelTerms,
        });
        result.count++;
        return true;
      }

      const c = ordered[k];
      const dOrder = [...domains[c.id]].sort((a, b) => {
        const extraA = Math.max(0, hLoad[a] + c.cr - terms[a].cover) - Math.max(0, hLoad[a] - terms[a].cover);
        const extraB = Math.max(0, hLoad[b] + c.cr - terms[b].cover) - Math.max(0, hLoad[b] - terms[b].cover);
        return extraA - extraB || Math.abs(terms[a].t - c.level) - Math.abs(terms[b].t - c.level) || a - b;
      });

      for (const i of dOrder) {
        if (hLoad[i] + c.cr > terms[i].max) continue;
        if (!evalReqBefore(astById.get(c.id) ?? null, hAssign, i)) continue;
        if (!isCoreCompatiblePartial(c, i, hAssign)) continue;
        if ((reverseCoreById.get(c.id) ?? []).some((depId) => hAssign[depId] !== undefined && hAssign[depId]! < i)) {
          continue;
        }
        const lo = Math.min(hMin[i], c.level);
        const hi = Math.max(hMax[i], c.level);
        if (hi - lo + 1 > s.span) continue;

        const oldLo = hMin[i];
        const oldHi = hMax[i];
        hMin[i] = lo;
        hMax[i] = hi;
        hLoad[i] += c.cr;
        hAssign[c.id] = i;

        const t = terms[i].t;
        if (
          findFirst(
            k + 1,
            penalty + (s.professional === 'prefer' && c.professional && t < c.level ? 1 : 0),
            early + Math.max(0, c.level - t),
            delay + Math.max(0, t - c.level),
          )
        ) {
          return true;
        }

        delete hAssign[c.id];
        hLoad[i] -= c.cr;
        hMin[i] = oldLo;
        hMax[i] = oldHi;
      }
      return false;
    };

    findFirst(0, 0, 0, 0);
  }

  result.profiles = [...profiles.values()].sort(
    (a, b) =>
      compareLex(profileSortKey(a), profileSortKey(b)) ||
      a.loads.join('/').localeCompare(b.loads.join('/')),
  );

  let status: SolveStatus;
  if (!result.complete) {
    status = result.profiles.length > 0 ? 'feasible_unproven' : 'incomplete_unproven';
    errors.push(
      'Búsqueda interrumpida por límite de cálculo. Los resultados encontrados no certifican optimalidad.',
    );
  } else if (result.count === 0) {
    status = 'infeasible_under_model';
    errors.push(
      'No existe una distribución completa que satisfaga todos los límites, prerrequisitos y asignaciones fijas.',
    );
  } else {
    status = 'optimal';
  }
  result.status = status;

  if (onProgress) onProgress(result.nodes);
  return result;
}

export function scenarios(
  plan: ProgramPlan,
  s: PlannerState,
  options: SolveOptions = {},
): ScenarioRow[] | null {
  const unknown = plan.courses.filter((c) => s.status[c.id] === 'unknown');
  if (unknown.length > 10) return null;
  const rows: ScenarioRow[] = [];
  for (let mask = 0; mask < 2 ** unknown.length; mask++) {
    const q: PlannerState = JSON.parse(JSON.stringify(s));
    q.assume = false;
    const approved: string[] = [];
    const ids: string[] = [];
    unknown.forEach((c, i) => {
      const isSet = Boolean(mask & (1 << i));
      q.status[c.id] = isSet ? 'passed' : 'pending';
      if (isSet) {
        approved.push(c.name);
        ids.push(c.id);
      }
    });
    const r = solve(plan, q, options);
    rows.push({
      approved,
      ids,
      required: r.required,
      lower: r.lower,
      best: r.profiles[0] ?? null,
      reason: r.errors.join(' '),
    });
  }
  return rows.sort(
    (a, b) =>
      a.approved.length - b.approved.length ||
      (a.best?.extra ?? Infinity) - (b.best?.extra ?? Infinity),
  );
}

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
