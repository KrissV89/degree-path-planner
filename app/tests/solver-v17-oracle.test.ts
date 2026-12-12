import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { solve, verifyScheduleIndependent } from '../src/domain/solver';
import { createDefaultState } from '../src/domain/storage';
import type { Course, PlannerState, ProgramPlan, ReqExpr } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

function lex(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

function evalAstOracle(expr: ReqExpr | null, A: Record<string, number>, i: number): boolean {
  if (!expr) return true;
  if (expr.kind === 'course') return A[expr.id] < i;
  if (expr.kind === 'and') return expr.items.every((x) => evalAstOracle(x, A, i));
  return expr.items.some((x) => evalAstOracle(x, A, i));
}

function astFromCourseOracle(c: Course): ReqExpr | null {
  if (c.reqAst) return c.reqAst;
  if (!c.req.length) return null;
  if (c.req.length === 1) return { kind: 'course', id: c.req[0] };
  return {
    kind: Boolean(c.allReq) ? 'and' : 'or',
    items: c.req.map((id) => ({ kind: 'course', id })),
  };
}

/**
 * Completely independent Cartesian enumeration oracle for the V17 corrected model.
 * Does not import solver/policy internals.
 */
function oracleEnumerateV17(plan: ProgramPlan, s: PlannerState) {
  const P = plan.courses.filter((c) => s.status[c.id] !== 'passed');
  const T = s.terms;
  const A: Record<string, number> = Object.fromEntries(
    plan.courses.filter((c) => s.status[c.id] === 'passed').map((c) => [c.id, -1]),
  );
  let best: number[] | null = null;
  let count = 0;

  const eligible = (c: Course, i: number) => {
    const t = T[i];
    return (
      (!c.fixedLevel || c.level === t.t) &&
      (!s.enforceWindow || (c.level <= t.t + s.advance && c.level >= t.t - s.lag)) &&
      (!s.repeatFirstTermHard || !s.repeat || s.status[c.id] !== 'failed' || i === 0) &&
      (!s.pins[c.id] || s.pins[c.id] === t.t) &&
      c.cr <= t.max &&
      (s.professional !== 'forbid' || !c.professional || t.t >= c.level) &&
      (!s.project || c.id !== 'INV9732' || t.t === c.level)
    );
  };

  const reqOk = (c: Course, i: number) => evalAstOracle(astFromCourseOracle(c), A, i);

  function rec(k: number) {
    if (k < P.length) {
      const c = P[k];
      for (let i = 0; i < T.length; i++) {
        A[c.id] = i;
        rec(k + 1);
      }
      return;
    }

    const byTerm: Course[][] = T.map(() => []);
    const load = T.map(() => 0);
    for (let i = 0; i < T.length; i++) {
      const cs = P.filter((c) => A[c.id] === i);
      byTerm[i] = cs;
      load[i] = cs.reduce((acc, c) => acc + c.cr, 0);
      if (load[i] > T[i].max) return;
      if (cs.length > 0) {
        const span = Math.max(...cs.map((c) => c.level)) - Math.min(...cs.map((c) => c.level)) + 1;
        if (span > s.span) return;
      }
      for (const c of cs) {
        if (!eligible(c, i) || !reqOk(c, i) || (c.core || []).some((id) => A[id] > i)) {
          return;
        }
      }
    }

    if (s.priority) {
      for (const a of P) {
        const ai = A[a.id];
        const af = s.status[a.id] === 'failed';
        for (let bi = 0; bi < ai; bi++) {
          const ta = T[bi].t;
          if (!af && a.level >= ta) continue;
          if (!eligible(a, bi) || !reqOk(a, bi) || (a.core || []).some((id) => A[id] > bi)) continue;

          const termCourses = byTerm[bi];
          const spanWithA = (xs: Course[]) => {
            const lvls = [...xs.map((x) => x.level), a.level];
            return Math.max(...lvls) - Math.min(...lvls) + 1 <= s.span;
          };

          if (load[bi] + a.cr <= T[bi].max && spanWithA(termCourses)) return;

          const isHigher = (b: Course) => {
            const bf = s.status[b.id] === 'failed';
            return (af && !bf) || (!af && !bf && a.level < ta && a.level < b.level);
          };
          const kept = new Set(termCourses.filter((b) => !isHigher(b)).map((b) => b.id));
          let changed = true;
          while (changed) {
            changed = false;
            for (const x of termCourses) {
              if (!kept.has(x.id)) continue;
              for (const cid of x.core || []) {
                if (A[cid] === bi && !kept.has(cid)) {
                  kept.add(cid);
                  changed = true;
                }
              }
            }
          }
          if (kept.size < termCourses.length) {
            const keptList = termCourses.filter((x) => kept.has(x.id));
            const keptLoad = keptList.reduce((acc, x) => acc + x.cr, 0);
            if (keptLoad + a.cr <= T[bi].max && spanWithA(keptList)) return;
          }
        }
      }
    }

    const extra = load.map((v, i) => Math.max(0, v - T[i].cover));
    const sumArr = (xs: number[]) => xs.reduce((x, y) => x + y, 0);
    const score = [
      sumArr(extra),
      sumArr(extra.map((v, i) => v * T[i].price)),
      sumArr(s.pairs.filter((p) => A[p.a] >= 0 && A[p.b] >= 0 && A[p.a] !== A[p.b]).map((p) => p.weight)),
      P.filter((c) => s.professional === 'prefer' && c.professional && T[A[c.id]].t < c.level).length,
      Math.max(...extra),
      extra[0],
      sumArr(P.map((c) => Math.max(0, c.level - T[A[c.id]].t))),
      sumArr(P.map((c) => Math.max(0, T[A[c.id]].t - c.level))),
    ];
    count++;
    if (!best || lex(score, best) < 0) best = score;
  }

  rec(0);
  return { best, count };
}

function mulberry32(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

describe('V17 corrected solver vs independent Cartesian oracle and V9 blockers', () => {
  it('resolves V9 blocker #1 (lag filter vs 3-consecutive-level span) and reproduces in legacy mode', () => {
    const plan: ProgramPlan = {
      name: 'Fixture V9-1',
      version: '1',
      n: 3,
      cover: 6,
      price: 1,
      courses: [
        { id: 'A', name: 'A', level: 1, cr: 3, req: [], core: [], allReq: true },
        { id: 'B', name: 'B', level: 2, cr: 3, req: [], core: [], allReq: true },
      ],
    };
    const s: PlannerState = {
      ...createDefaultState('fixture', plan),
      terms: [{ t: 5, cover: 6, max: 6, price: 1 }],
      advance: 1,
      lag: 2,
      span: 3,
      repeat: true,
      priority: true,
    };

    const legacy = solve(plan, s, { mode: 'v16_legacy' });
    expect(legacy.count).toBe(0);

    const v17 = solve(plan, s, { mode: 'v17_corrected' });
    expect(v17.status).toBe('optimal');
    expect(v17.count).toBe(1);
    expect(verifyScheduleIndependent(plan, s, v17.profiles[0], 'v17_corrected')).toEqual([]);
  });

  it('resolves V9 blocker #2 (failed courses split across terms + capacity displacement priority)', () => {
    const plan: ProgramPlan = {
      name: 'Fixture V9-2',
      version: '1',
      n: 3,
      cover: 3,
      price: 1,
      courses: [
        { id: 'A', name: 'A', level: 1, cr: 3, req: [], core: [], allReq: true },
        { id: 'B', name: 'B', level: 2, cr: 3, req: [], core: [], allReq: true },
      ],
    };
    const s: PlannerState = {
      ...createDefaultState('fixture', plan),
      terms: [
        { t: 2, cover: 3, max: 3, price: 1 },
        { t: 3, cover: 3, max: 3, price: 1 },
      ],
      status: { A: 'failed', B: 'failed' },
      repeat: true,
      priority: true,
    };

    expect(solve(plan, s, { mode: 'v16_legacy' }).count).toBe(0);
    const v17 = solve(plan, s, { mode: 'v17_corrected' });
    expect(v17.status).toBe('optimal');
    expect(v17.count).toBe(2);

    // Also verify capacity-aware displacement: failed 4 CR + failed 4 CR + normal 2 CR across two 6-CR terms.
    const capPlan: ProgramPlan = {
      name: 'Fixture Cap',
      version: '1',
      n: 3,
      cover: 6,
      price: 1,
      courses: [
        { id: 'F1', name: 'F1', level: 1, cr: 4, req: [], core: [], allReq: true },
        { id: 'F2', name: 'F2', level: 1, cr: 4, req: [], core: [], allReq: true },
        { id: 'N1', name: 'N1', level: 2, cr: 2, req: [], core: [], allReq: true },
      ],
    };
    const capState: PlannerState = {
      ...createDefaultState('cap', capPlan),
      terms: [
        { t: 2, cover: 6, max: 6, price: 1 },
        { t: 3, cover: 6, max: 6, price: 1 },
      ],
      status: { F1: 'failed', F2: 'failed', N1: 'pending' },
      priority: true,
    };
    const capRes = solve(capPlan, capState, { mode: 'v17_corrected' });
    expect(capRes.status).toBe('optimal');
    expect(capRes.count).toBe(4);
    expect(capRes.profiles[0].loads).toEqual([6, 4]);
  });

  it('handles nested AND/OR ASTs, disjunctive OR graphs without false cycles, and incomplete_unproven status', () => {
    const astPlan: ProgramPlan = {
      name: 'AST',
      version: '1',
      n: 3,
      cover: 6,
      price: 100,
      courses: [
        { id: 'A', name: 'A', level: 1, cr: 3, req: [], core: [], allReq: true },
        { id: 'B', name: 'B', level: 1, cr: 3, req: [], core: [], allReq: true },
        { id: 'C', name: 'C', level: 1, cr: 3, req: [], core: [], allReq: true },
        {
          id: 'D',
          name: 'D',
          level: 2,
          cr: 3,
          req: ['A', 'B', 'C'],
          core: [],
          reqAst: {
            kind: 'or',
            items: [
              { kind: 'and', items: [{ kind: 'course', id: 'A' }, { kind: 'course', id: 'B' }] },
              { kind: 'course', id: 'C' },
            ],
          },
        },
        { id: 'Z', name: 'Z', level: 2, cr: 0, req: [], core: ['D'], allReq: true },
      ],
    };
    const s = createDefaultState('ast', astPlan);
    s.terms = [
      { t: 1, cover: 6, max: 6, price: 100 },
      { t: 2, cover: 6, max: 6, price: 100 },
    ];
    const res = solve(astPlan, s, { mode: 'v17_corrected' });
    const expected = oracleEnumerateV17(astPlan, s);
    expect(res.count).toBe(expected.count);

    // Disjunctive OR cycle: X <- (Y | Z), Y <- X, Z <- []. Satisfiable via Z -> X -> Y.
    const orCyclePlan: ProgramPlan = {
      name: 'OR Cycle',
      version: '1',
      n: 3,
      cover: 9,
      price: 100,
      courses: [
        { id: 'Z', name: 'Z', level: 1, cr: 3, req: [], core: [], allReq: true },
        { id: 'X', name: 'X', level: 2, cr: 3, req: ['Y', 'Z'], core: [], allReq: false },
        { id: 'Y', name: 'Y', level: 3, cr: 3, req: ['X'], core: [], allReq: true },
      ],
    };
    const orS = createDefaultState('or', orCyclePlan);
    const orRes = solve(orCyclePlan, orS, { mode: 'v17_corrected' });
    expect(orRes.status).toBe('optimal');
    expect(orRes.profiles[0].assign).toEqual({ Z: 1, X: 2, Y: 3 });

    // Truncated node budget must return incomplete_unproven or feasible_unproven, never infeasible_under_model.
    const truncated = solve(planes.datos, createDefaultState('datos', planes.datos), {
      mode: 'v17_corrected',
      maxNodes: 5,
    });
    expect(truncated.complete).toBe(false);
    expect(['incomplete_unproven', 'feasible_unproven']).toContain(truncated.status);
  });

  it('matches oracleEnumerateV17 on 132 curriculum cases + 50 seeded random instances', () => {
    let cases = 0;
    for (const p of Object.values(planes)) {
      if (p.blocked) continue;
      for (let k = 0; k < 6; k++) {
        const pending = p.courses.slice(-Math.min(5, p.courses.length) - k, -k || undefined);
        const ids = new Set(pending.map((c) => c.id));
        const s: PlannerState = {
          version: 3,
          plan: 'fixture',
          terms: [p.n - 1, p.n, p.n + 1].map((t, i) => ({
            t,
            cover: p.cover,
            max: p.cover + 4,
            price: p.price + i * 100,
          })),
          status: Object.fromEntries(
            p.courses.map((c) => [c.id, ids.has(c.id) ? (k % 3 === 1 ? 'failed' : 'pending') : 'passed']),
          ),
          assume: false,
          advance: 7,
          lag: 7,
          span: 3,
          repeat: true,
          priority: k % 2 === 0,
          professional: 'prefer',
          project: false,
          pins: {},
          pairs: pending.length > 1 ? [{ a: pending[0].id, b: pending[1].id, weight: 3 }] : [],
          notes: {},
          language: 'unknown',
        };
        const actual = solve(p, s, { mode: 'v17_corrected' });
        const expected = oracleEnumerateV17(p, s);
        expect(actual.complete).toBe(true);
        expect(actual.count).toBe(expected.count);
        const b = actual.profiles[0];
        expect(
          b
            ? [
                b.extra,
                b.cost,
                b.score[0],
                b.score[1],
                Math.max(...b.extras),
                b.extras[0],
                b.score[2],
                b.score[3],
              ]
            : null,
        ).toEqual(expected.best);
        if (b) {
          expect(verifyScheduleIndependent(p, s, b, 'v17_corrected')).toEqual([]);
        }
        cases++;
      }
    }
    expect(cases).toBe(132);

    // 50 seeded random instances
    const rng = mulberry32(20261211);
    for (let idx = 0; idx < 50; idx++) {
      const numCourses = 4 + Math.floor(rng() * 3); // 4..6 courses
      const courses: Course[] = [];
      for (let i = 0; i < numCourses; i++) {
        const reqPool = courses.filter(() => rng() < 0.35).map((c) => c.id);
        const corePool =
          i > 0 && rng() < 0.2 ? [courses[Math.floor(rng() * courses.length)].id] : [];
        courses.push({
          id: `C${i}`,
          name: `Course ${i}`,
          level: 1 + Math.floor(rng() * 4),
          cr: rng() < 0.15 ? 0 : 2 + Math.floor(rng() * 3),
          req: reqPool,
          core: corePool,
          allReq: rng() < 0.6,
          professional: rng() < 0.25,
          fixedLevel: rng() < 0.1,
        });
      }
      const plan: ProgramPlan = {
        name: `Rand ${idx}`,
        version: '1',
        n: 4,
        cover: 6,
        price: 1000,
        courses,
      };
      const startT = 1 + Math.floor(rng() * 2);
      const numT = 2 + Math.floor(rng() * 2);
      const s: PlannerState = {
        version: 3,
        plan: 'rand',
        terms: Array.from({ length: numT }, (_, j) => ({
          t: startT + j,
          cover: 5 + Math.floor(rng() * 3),
          max: 8 + Math.floor(rng() * 3),
          price: 500 + j * 250,
        })),
        status: Object.fromEntries(
          courses.map((c) => {
            const r = rng();
            return [c.id, r < 0.2 ? 'passed' : r < 0.45 ? 'failed' : 'pending'];
          }),
        ),
        assume: false,
        advance: 1,
        lag: 2,
        span: 3,
        repeat: true,
        priority: rng() < 0.7,
        professional: rng() < 0.5 ? 'prefer' : 'any',
        project: false,
        pins: {},
        pairs:
          courses.length >= 2 && rng() < 0.4
            ? [{ a: courses[0].id, b: courses[1].id, weight: 3 }]
            : [],
        notes: {},
        language: 'unknown',
      };

      const actual = solve(plan, s, { mode: 'v17_corrected' });
      const expected = oracleEnumerateV17(plan, s);
      expect(actual.complete, `seed case ${idx}`).toBe(true);
      expect(actual.count, `seed case ${idx}`).toBe(expected.count);
      const b = actual.profiles[0];
      expect(
        b
          ? [
              b.extra,
              b.cost,
              b.score[0],
              b.score[1],
              Math.max(...b.extras),
              b.extras[0],
              b.score[2],
              b.score[3],
            ]
          : null,
        `seed case ${idx}`,
      ).toEqual(expected.best);
      if (b) {
        expect(verifyScheduleIndependent(plan, s, b, 'v17_corrected')).toEqual([]);
      }
    }
  });

  it('validates all 22 enabled real plans with independent checker', () => {
    let enabled = 0;
    for (const [id, plan] of Object.entries(planes)) {
      if (plan.blocked) continue;
      enabled++;
      const s = createDefaultState(id, plan);
      // Mid-career scenario (first 5 levels passed) to allow exact completion within node cap.
      for (const c of plan.courses) {
        if (c.level <= Math.max(1, plan.n - 3)) s.status[c.id] = 'passed';
      }
      const start = Math.max(1, plan.n - 2);
      s.terms = Array.from({ length: plan.n - start + 1 }, (_, i) => ({
        t: start + i,
        cover: plan.cover,
        max: plan.cover + (id === 'doble_programa' ? 6 : 4),
        price: plan.price,
      }));
      const res = solve(plan, s, { mode: 'v17_corrected', maxNodes: 250_000 });
      expect(['optimal', 'feasible_unproven', 'incomplete_unproven']).toContain(res.status);
      for (const prof of res.profiles.slice(0, 3)) {
        expect(verifyScheduleIndependent(plan, s, prof, 'v17_corrected'), id).toEqual([]);
      }
    }
    expect(enabled).toBe(22);
  }, 30_000);
});
