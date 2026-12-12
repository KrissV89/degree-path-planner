import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { solve } from '../src/domain/solver';
import type { Course, PlannerState, ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

function lex(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}

/**
 * Independent Cartesian enumeration oracle of the V16 model (written from scratch).
 */
function oracleV16(plan: ProgramPlan, s: PlannerState) {
  const P: Course[] = plan.courses.filter((c) => s.status[c.id] !== 'passed');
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
      c.level <= t.t + s.advance &&
      c.level >= t.t - s.lag &&
      (!s.repeat || s.status[c.id] !== 'failed' || i === 0) &&
      (!s.pins[c.id] || s.pins[c.id] === t.t) &&
      c.cr <= t.max &&
      (s.professional !== 'forbid' || !c.professional || t.t >= c.level) &&
      (!s.project || c.id !== 'INV9732' || t.t === c.level)
    );
  };

  const reqOk = (c: Course, i: number) =>
    !c.req.length || (c.allReq ? c.req.every((k) => A[k] < i) : c.req.some((k) => A[k] < i));

  function rec(k: number) {
    if (k < P.length) {
      const c = P[k];
      for (let i = 0; i < T.length; i++) {
        A[c.id] = i;
        rec(k + 1);
      }
      return;
    }

    const load = T.map(() => 0);
    for (let i = 0; i < T.length; i++) {
      const cs = P.filter((c) => A[c.id] === i);
      load[i] = cs.reduce((a, c) => a + c.cr, 0);
      if (
        load[i] > T[i].max ||
        (cs.length > 0 && Math.max(...cs.map((c) => c.level)) - Math.min(...cs.map((c) => c.level)) + 1 > s.span)
      ) {
        return;
      }
      for (const c of cs) {
        if (!eligible(c, i) || !reqOk(c, i) || (c.core || []).some((id) => A[id] > i)) {
          return;
        }
      }
    }

    if (s.priority) {
      for (const a of P) {
        for (const b of P) {
          const i = A[b.id];
          if (i >= A[a.id]) continue;
          const af = s.status[a.id] === 'failed';
          const bf = s.status[b.id] === 'failed';
          if (
            ((af && !bf) || (!af && !bf && a.level < T[i].t && a.level < b.level)) &&
            eligible(a, i) &&
            reqOk(a, i) &&
            (a.core || []).every((id) => A[id] <= i)
          ) {
            return;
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

describe('V16 solver parity against independent 132-case oracle', () => {
  it('matches count and 8-component lexicographic objective on all 132 curriculum cases', () => {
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
          status: Object.fromEntries(p.courses.map((c) => [c.id, ids.has(c.id) ? 'pending' : 'passed'])),
          assume: false,
          advance: 7,
          lag: 7,
          span: 3,
          repeat: false,
          priority: k % 2 === 0,
          professional: 'prefer',
          project: false,
          pins: {},
          pairs: pending.length > 1 ? [{ a: pending[0].id, b: pending[1].id, weight: 3 }] : [],
          notes: {},
          language: 'unknown',
          enforceWindow: true,
          repeatFirstTermHard: true,
        };

        const actual = solve(p, s, { mode: 'v16_legacy' });
        const expected = oracleV16(p, s);
        const b = actual.profiles[0];

        expect(actual.complete).toBe(true);
        expect(actual.count).toBe(expected.count);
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
        cases++;
      }
    }
    expect(cases).toBe(132);
  });
});
