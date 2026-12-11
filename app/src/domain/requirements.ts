import type { Course, ReqExpr } from './types';

/**
 * Converts a course's flat `req` + `allReq` fields (or explicit `reqAst`) into a recursive AST.
 * Missing `allReq` defaults to `false` (OR) to preserve exact V16 JS truthiness (`datos` omits `allReq`,
 * and `ELP8124` has an alternative OR prerequisite list).
 */
export function courseReqAst(course: Course): ReqExpr | null {
  if (course.reqAst) return course.reqAst;
  if (!course.req || course.req.length === 0) return null;
  if (course.req.length === 1) return { kind: 'course', id: course.req[0] };
  return {
    kind: Boolean(course.allReq) ? 'and' : 'or',
    items: course.req.map((id) => ({ kind: 'course', id })),
  };
}

export function collectReqIds(expr: ReqExpr | null): string[] {
  if (!expr) return [];
  if (expr.kind === 'course') return [expr.id];
  const out: string[] = [];
  for (const item of expr.items) {
    out.push(...collectReqIds(item));
  }
  return out;
}

/** Evaluates whether `expr` is strictly satisfied strictly before period index `termIdx`. */
export function evalReqBefore(
  expr: ReqExpr | null,
  assign: Record<string, number | undefined>,
  termIdx: number,
): boolean {
  if (!expr) return true;
  if (expr.kind === 'course') {
    const t = assign[expr.id];
    return t !== undefined && t < termIdx;
  }
  if (expr.kind === 'and') {
    return expr.items.every((item) => evalReqBefore(item, assign, termIdx));
  }
  return expr.items.some((item) => evalReqBefore(item, assign, termIdx));
}

/**
 * Optimistic partial-assignment check: returns `false` only if `expr` is already impossible
 * to satisfy before `termIdx` given currently assigned courses (unassigned courses are treated
 * as potentially satisfiable unless `availableIds` says otherwise).
 */
export function canSatisfyReqBefore(
  expr: ReqExpr | null,
  assign: Record<string, number | undefined>,
  termIdx: number,
): boolean {
  if (!expr) return true;
  if (expr.kind === 'course') {
    const t = assign[expr.id];
    return t === undefined || t < termIdx;
  }
  if (expr.kind === 'and') {
    return expr.items.every((item) => canSatisfyReqBefore(item, assign, termIdx));
  }
  return expr.items.some((item) => canSatisfyReqBefore(item, assign, termIdx));
}

export function evalReqSatisfiedSet(expr: ReqExpr | null, satisfied: Set<string>): boolean {
  if (!expr) return true;
  if (expr.kind === 'course') return satisfied.has(expr.id);
  if (expr.kind === 'and') return expr.items.every((item) => evalReqSatisfiedSet(item, satisfied));
  return expr.items.some((item) => evalReqSatisfiedSet(item, satisfied));
}

/**
 * Computes topological order of pending courses using monotone reachability over `ReqExpr`
 * so satisfiable disjunctive OR graphs are not falsely rejected as cycles.
 */
export function orderPendingCourses(
  pending: Course[],
  passedIds: Set<string>,
  domains: Record<string, number[]>,
): { ordered: Course[]; hasCycle: boolean } {
  const pendingMap = new Map(pending.map((c) => [c.id, c]));
  const reachable = new Set<string>(passedIds);

  // Monotone fixed-point reachability to detect true unbreakable cycles.
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const c of pending) {
      if (reachable.has(c.id)) continue;
      if (evalReqSatisfiedSet(courseReqAst(c), reachable)) {
        reachable.add(c.id);
        progressed = true;
      }
    }
  }
  if (pending.some((c) => !reachable.has(c.id))) {
    return { ordered: [], hasCycle: true };
  }

  // Kahn-like ordering: place courses whose requirements are already in `placed` first;
  // for disjunctive OR cycles where one branch is already satisfied, that course is immediately ready.
  const placed = new Set<string>(passedIds);
  const remaining = [...pending];
  const ordered: Course[] = [];

  while (remaining.length > 0) {
    let ready = remaining.filter((c) => {
      const ast = courseReqAst(c);
      if (!ast) return true;
      // For legacy AND lists, keep all pending prerequisites ahead when possible;
      // for OR / mixed ASTs, ready as soon as the AST can be satisfied by `placed`.
      if (ast.kind === 'and' && c.req.length > 0 && Boolean(c.allReq)) {
        return c.req.every((id) => !pendingMap.has(id) || placed.has(id));
      }
      return evalReqSatisfiedSet(ast, placed);
    });
    if (ready.length === 0) {
      // Fallback for any satisfiable OR edge case: pick remaining courses whose requirements do not strictly block.
      ready = remaining.filter((c) => evalReqSatisfiedSet(courseReqAst(c), placed));
    }
    if (ready.length === 0) {
      return { ordered: [], hasCycle: true };
    }
    ready.sort(
      (a, b) =>
        (domains[a.id]?.length ?? 0) - (domains[b.id]?.length ?? 0) ||
        b.cr - a.cr ||
        a.level - b.level ||
        a.id.localeCompare(b.id),
    );
    const chosen = ready[0];
    ordered.push(chosen);
    placed.add(chosen.id);
    remaining.splice(remaining.indexOf(chosen), 1);
  }

  return { ordered, hasCycle: false };
}

export function formatReqSummary(course: Course, nameMap: Map<string, string>): string {
  const ast = courseReqAst(course);
  if (!ast) return '';
  const fmt = (e: ReqExpr): string => {
    if (e.kind === 'course') return nameMap.get(e.id) || e.id;
    const sep = e.kind === 'and' ? ' y ' : ' o ';
    const inner = e.items.map(fmt).join(sep);
    return e.items.length > 1 ? `(${inner})` : inner;
  };
  return fmt(ast);
}
