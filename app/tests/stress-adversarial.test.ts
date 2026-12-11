import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { evaluateManualPlan } from '../src/domain/manualPlan';
import { solve, verifyScheduleIndependent } from '../src/domain/solver';
import { createDefaultState, validateCustomPlan, validateState } from '../src/domain/storage';
import type { ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

describe('Adversarial & stress test suite', () => {
  it('solves all 14 enabled plans from 1st semester (0 passed) with verified schedules and blocks the 4 pending plans', () => {
    let enabled = 0;
    let blocked = 0;
    for (const [id, plan] of Object.entries(planes)) {
      const s = createDefaultState(id, plan);
      const res = solve(plan, s, { mode: 'v17_corrected', maxNodes: 100_000 });
      if (plan.blocked) {
        blocked++;
        expect(res.status, id).toBe('source_pending');
        expect(res.profiles).toHaveLength(0);
      } else {
        enabled++;
        expect(['optimal', 'feasible_unproven']).toContain(res.status);
        expect(res.profiles.length, id).toBeGreaterThan(0);
        for (const prof of res.profiles.slice(0, 3)) {
          expect(verifyScheduleIndependent(plan, s, prof, 'v17_corrected'), id).toEqual([]);
        }
      }
    }
    expect(enabled).toBe(14);
    expect(blocked).toBe(4);
  }, 30_000);

  it('handles irregular swiss-cheese histories and massive failures without crashing or violating rules', () => {
    const plan = planes.datos;
    const s = createDefaultState('datos', plan);
    s.terms = [7, 8, 9, 10, 11, 12].map((t) => ({
      t,
      cover: plan.cover,
      max: plan.cover + 4,
      price: plan.price,
    }));
    for (const c of plan.courses) {
      if (c.level === 1 || c.level === 2) s.status[c.id] = 'failed';
      else if (c.level === 3 || c.level === 4) s.status[c.id] = 'passed';
      else s.status[c.id] = 'pending';
    }

    const res = solve(plan, s, { mode: 'v17_corrected', maxNodes: 200_000 });
    expect(['optimal', 'feasible_unproven', 'incomplete_unproven']).toContain(res.status);
    for (const prof of res.profiles.slice(0, 5)) {
      expect(verifyScheduleIndependent(plan, s, prof, 'v17_corrected')).toEqual([]);
    }
  });

  it('detects contradictory pins as infeasible_under_model cleanly', () => {
    const plan = planes.datos;
    const s = createDefaultState('datos', plan);
    for (const c of plan.courses) {
      if (c.level <= 6) s.status[c.id] = 'passed';
    }
    s.terms = [
      { t: 7, cover: 19, max: 23, price: plan.price },
      { t: 8, cover: 19, max: 23, price: plan.price },
    ];
    // Pin a course after its dependent or pin prerequisite later than dependent.
    const dep = plan.courses.find((c) => c.req.length > 0 && c.level >= 7);
    expect(dep).toBeDefined();
    if (dep) {
      s.status[dep.req[0]] = 'pending';
      s.pins[dep.id] = 7;
      s.pins[dep.req[0]] = 8;
      const res = solve(plan, s, { mode: 'v17_corrected' });
      expect(res.status).toBe('infeasible_under_model');
      expect(res.count).toBe(0);
    }
  });

  it('rejects adversarial state and custom plan payloads and sanitizes unsafe URLs', () => {
    expect(() => validateState(null, 'datos', planes.datos)).toThrow();
    expect(() => validateState({ version: 3, plan: 'otra' }, 'datos', planes.datos)).toThrow();

    const badState = createDefaultState('datos', planes.datos);
    badState.terms[0].cover = -5;
    expect(() => validateState(badState, 'datos', planes.datos)).toThrow();

    const dupPair = createDefaultState('datos', planes.datos);
    dupPair.pairs = [
      { a: 'MAT1101', b: 'IST2088', weight: 3 },
      { a: 'IST2088', b: 'MAT1101', weight: 3 },
    ];
    expect(() => validateState(dupPair, 'datos', planes.datos)).toThrow(/duplicada/);

    // Unsafe URLs must be stripped to empty string
    const custom = validateCustomPlan({
      name: 'Plan Adversarial',
      version: '1',
      n: 2,
      cover: 6,
      price: 100,
      source: 'javascript:alert(1)',
      courses: [
        { id: 'A1', name: 'A1', level: 1, cr: 3, req: [], core: [], allReq: true, professional: false },
        { id: 'B1', name: 'B1', level: 2, cr: 3, req: ['A1'], core: [], allReq: true, professional: false },
      ],
    });
    expect(custom.source).toBe('');

    // Cyclic custom plan must throw
    expect(() =>
      validateCustomPlan({
        name: 'Cycle',
        version: '1',
        n: 2,
        cover: 6,
        price: 100,
        courses: [
          { id: 'A1', name: 'A1', level: 1, cr: 3, req: ['B1'], core: [], allReq: true, professional: false },
          { id: 'B1', name: 'B1', level: 2, cr: 3, req: ['A1'], core: [], allReq: true, professional: false },
        ],
      }),
    ).toThrow(/circular/);

    // Repeated manual evaluations never mutate input assignment
    const baseAssign = { A1: 1, B1: 2 };
    const snap = JSON.stringify(baseAssign);
    const sCustom = createDefaultState('local_test', custom);
    for (let i = 0; i < 10; i++) {
      evaluateManualPlan(custom.courses, sCustom, { ...baseAssign, B1: (i % 2) + 1 });
    }
    expect(JSON.stringify(baseAssign)).toBe(snap);
  });
});
