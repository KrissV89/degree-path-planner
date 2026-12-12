import type { Course, CourseStatus, PlannerState, ScheduleProfile } from '../domain/types';
import { isCoursePassed } from '../domain/policy';

export interface ExplorerCourse extends Course {
  approved: boolean;
  term: number | undefined;
  historyStatus: CourseStatus;
}

export interface ExplorerEdge {
  a: string;
  b: string;
  kind: 'required' | 'alternative' | 'core';
}

export interface PositionedNode {
  x: number;
  y: number;
  course: ExplorerCourse;
  historical: boolean;
}

export interface ExplorerColumn {
  label: string;
  term?: number;
  approved: boolean;
  x: number;
  nodes: PositionedNode[];
  approvedCredits: number;
  plannedCredits: number;
  maxCredits: number;
}

export interface ExplorerLayout {
  width: number;
  height: number;
  nodeW: number;
  nodeH: number;
  gap: number;
  columns: ExplorerColumn[];
  canonicalPositions: Map<string, PositionedNode>;
  edges: ExplorerEdge[];
  courses: ExplorerCourse[];
}

export const NODE_W = 202;
export const NODE_H = 62;
export const COL_GAP = 84;
export const ROW_STEP = 79;
export const TOP_OFFSET = 64;
export const PAD = 30;

export function statusLabel(c: ExplorerCourse): string {
  if (c.approved) {
    return c.historyStatus === 'passed' ? 'Aprobada' : 'Aprobada (supuesto)';
  }
  if (c.historyStatus === 'failed') return 'Perdida';
  if (c.historyStatus === 'unknown') return 'Sin confirmar';
  return 'Sin cursar';
}

export function buildExplorerLayout(
  allCourses: Course[],
  state: PlannerState,
  profile: ScheduleProfile,
  showApproved: boolean,
): ExplorerLayout {
  const courses: ExplorerCourse[] = allCourses
    .filter((c) => c.cr > 0 && (isCoursePassed(c, state) || profile.assign[c.id] !== undefined))
    .map((c) => ({
      ...c,
      approved: isCoursePassed(c, state),
      term: profile.assign[c.id],
      historyStatus: state.status[c.id],
    }));

  const byId = new Map(courses.map((c) => [c.id, c]));
  const edges: ExplorerEdge[] = [];
  for (const c of courses) {
    for (const a of c.req) {
      if (byId.has(a)) {
        edges.push({
          a,
          b: c.id,
          kind: !c.allReq && c.req.length > 1 ? 'alternative' : 'required',
        });
      }
    }
    for (const a of c.core || []) {
      if (byId.has(a)) {
        edges.push({ a, b: c.id, kind: 'core' });
      }
    }
  }

  interface RawGroup {
    label: string;
    term?: number;
    approved: boolean;
    cs: ExplorerCourse[];
  }

  const groups: RawGroup[] = [];
  const firstTerm = Math.min(...state.terms.map((t) => t.t));

  if (showApproved) {
    const historyTriggers = courses.filter(
      (c) => c.level < firstTerm || c.approved || c.historyStatus === 'failed',
    );
    const levels = [...new Set(historyTriggers.map((c) => c.level))].sort((a, b) => a - b);
    for (const lvl of levels) {
      groups.push({
        label: `Malla original · ${lvl}.º`,
        approved: true,
        cs: courses.filter((c) => c.level === lvl),
      });
    }
  }

  for (const t of state.terms) {
    groups.push({
      label: `Semestre ${t.t}`,
      term: t.t,
      approved: false,
      cs: courses.filter((c) => !c.approved && c.term === t.t),
    });
  }

  const ranks = new Map<string, number>();
  for (const group of groups) {
    group.cs.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
    group.cs.forEach((c, i) => ranks.set(c.id, i));
  }

  // Stable forward/backward barycentric sweeps within fixed semester columns only.
  for (let pass = 0; pass < 4; pass++) {
    const order = pass % 2 === 1 ? [...groups].reverse() : groups;
    for (const group of order) {
      const scores = new Map<string, number>();
      for (const c of group.cs) {
        const rel = edges
          .filter((e) => (pass % 2 === 1 ? e.a === c.id : e.b === c.id))
          .map((e) => ranks.get(pass % 2 === 1 ? e.b : e.a))
          .filter((v): v is number => Number.isFinite(v));
        scores.set(c.id, rel.length > 0 ? rel.reduce((a, b) => a + b, 0) / rel.length : (ranks.get(c.id) ?? 0));
      }
      group.cs.sort(
        (a, b) =>
          (scores.get(a.id) ?? 0) - (scores.get(b.id) ?? 0) ||
          (ranks.get(a.id) ?? 0) - (ranks.get(b.id) ?? 0),
      );
      group.cs.forEach((c, i) => ranks.set(c.id, i));
    }
  }

  const width = Math.max(280, PAD * 2 + groups.length * (NODE_W + COL_GAP) - COL_GAP);
  const maxRows = Math.max(1, ...groups.map((g) => g.cs.length));
  const height = Math.max(180, TOP_OFFSET + PAD + maxRows * ROW_STEP);

  const canonicalPositions = new Map<string, PositionedNode>();
  const columns: ExplorerColumn[] = groups.map((group, i) => {
    const x = PAD + i * (NODE_W + COL_GAP);
    const termCfg = group.term !== undefined ? state.terms.find((t) => t.t === group.term) : undefined;
    const termIdx = group.term !== undefined ? state.terms.findIndex((t) => t.t === group.term) : -1;
    const nodes: PositionedNode[] = group.cs.map((c, j) => {
      const y = TOP_OFFSET + j * ROW_STEP;
      const historical = group.approved && !c.approved;
      const pos: PositionedNode = { x, y, course: c, historical };
      if (!historical) {
        canonicalPositions.set(c.id, pos);
      }
      return pos;
    });

    return {
      label: group.label,
      term: group.term,
      approved: group.approved,
      x,
      nodes,
      approvedCredits: group.cs.filter((c) => c.approved).reduce((a, c) => a + c.cr, 0),
      plannedCredits:
        termIdx >= 0 && profile.loads[termIdx] !== undefined
          ? profile.loads[termIdx]
          : group.cs.reduce((a, c) => a + c.cr, 0),
      maxCredits: termCfg?.max ?? 0,
    };
  });

  return {
    width,
    height,
    nodeW: NODE_W,
    nodeH: NODE_H,
    gap: COL_GAP,
    columns,
    canonicalPositions,
    edges,
    courses,
  };
}

export function dependencyClosure(
  edges: ExplorerEdge[],
  startId: string,
  direction: 'up' | 'down',
): Set<string> {
  const result = new Set<string>();
  const stack = [startId];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    for (const e of edges) {
      if (e.kind === 'core') continue;
      const next = direction === 'up' ? (e.b === cur ? e.a : null) : e.a === cur ? e.b : null;
      if (next && !result.has(next) && next !== startId) {
        result.add(next);
        stack.push(next);
      }
    }
  }
  return result;
}
