import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  eligible,
  family,
  solveConfirmedDualFixture,
  summarize,
} from '../src/domain/dual';
import { evaluateManualPlan } from '../src/domain/manualPlan';
import { solve } from '../src/domain/solver';
import { createDefaultState, validateCustomPlan, validateState } from '../src/domain/storage';
import type { Course, PlannerState, ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

describe('Manual plan validator, dual preview and storage contracts', () => {
  it('matches solver feasible count on exhaustive 4-course fixture including 0-cr corequisite', () => {
    const c = (id: string, level: number, cr: number, req: string[] = [], core: string[] = []): Course => ({
      id,
      name: id,
      level,
      cr,
      req,
      core,
      allReq: true,
    });
    const plan: ProgramPlan = {
      name: 'Manual Fixture',
      version: '1',
      n: 3,
      cover: 3,
      price: 10,
      courses: [c('A', 1, 3), c('B', 2, 3, ['A']), c('C', 2, 3), c('D', 2, 0, [], ['B'])],
    };
    const s: PlannerState = {
      ...createDefaultState('fixture', plan),
      terms: [
        { t: 1, cover: 3, max: 6, price: 10 },
        { t: 2, cover: 6, max: 6, price: 20 },
        { t: 3, cover: 3, max: 6, price: 30 },
      ],
      span: 3,
      repeat: false,
      priority: false,
      professional: 'any',
      project: false,
      pairs: [{ a: 'B', b: 'C', weight: 1 }],
    };

    const a = { A: 1, B: 2, C: 2, D: 2 };
    const baseline = JSON.stringify(a);
    expect(evaluateManualPlan(plan.courses, s, a).errors).toEqual([]);
    expect(evaluateManualPlan(plan.courses, s, { ...a, C: 1 }).profile.cost).toBe(30);
    expect(evaluateManualPlan(plan.courses, s, { ...a, B: 1 }).errors.length).toBeGreaterThan(0);
    expect(evaluateManualPlan(plan.courses, s, { ...a, D: 1 }).errors.length).toBeGreaterThan(0);
    expect(evaluateManualPlan(plan.courses, s, { ...a, A: 2 }).errors.some((x) => x.includes('máximo'))).toBe(true);
    expect(JSON.stringify(a)).toBe(baseline);

    let valid = 0;
    for (let A = 1; A <= 3; A++) {
      for (let B = 1; B <= 3; B++) {
        for (let C = 1; C <= 3; C++) {
          for (let D = 1; D <= 3; D++) {
            if (evaluateManualPlan(plan.courses, s, { A, B, C, D }).errors.length === 0) valid++;
          }
        }
      }
    }
    expect(valid).toBe(solve(plan, s, { mode: 'v17_corrected' }).count);
  });

  it('preserves dual preview directional tariffs, slot separation, and confirmed-only dual fixture solver', () => {
    const a = summarize('datos', 'mat_computacion', planes);
    const b = summarize('mat_computacion', 'datos', planes);
    expect(a.rate).toBe(453800);
    expect(b.rate).toBe(914300);
    expect(a.maximum).toBe(25);
    expect(a.sharedCredits).toBe(b.sharedCredits);
    expect(a.estimatedCredits).toBe(a.separateCredits - a.sharedCredits);
    expect(summarize('electrica', 'electronica', planes).officialJoint).toBe(true);
    expect(() => summarize('mat_economia', 'mat_computacion', planes)).toThrow();
    expect(() => summarize('datos', 'datos', planes)).toThrow();

    for (const [i, p] of Object.entries(planes)) {
      for (const [j, q] of Object.entries(planes)) {
        if (eligible(i, p) && eligible(j, q) && family(i) !== family(j)) {
          const r = summarize(i, j, planes);
          expect(r.estimatedCredits).toBeGreaterThanOrEqual(Math.max(r.originCredits, r.targetCredits));
          expect(r.sharedCredits).toBeLessThanOrEqual(Math.min(r.originCredits, r.targetCredits));
          expect(r.maximum).toBe(p.cover + 6);
        }
      }
    }

    const origin: ProgramPlan = {
      name: 'Origin',
      version: '1',
      n: 2,
      cover: 6,
      price: 1019600,
      courses: [{ id: 'MAT1', name: 'Calc', level: 1, cr: 4, req: [], core: [], allReq: true }],
    };
    const target: ProgramPlan = {
      name: 'Target',
      version: '1',
      n: 2,
      cover: 6,
      price: 914300,
      courses: [
        { id: 'MAT1', name: 'Calc', level: 1, cr: 4, req: [], core: [], allReq: true },
        { id: 'ECO1', name: 'Micro', level: 2, cr: 3, req: ['MAT1'], core: [], allReq: true },
      ],
    };
    const dualRes = solveConfirmedDualFixture(
      'ing',
      origin,
      'economia',
      target,
      [
        {
          originPlanId: 'ing',
          originCourseId: 'MAT1',
          targetPlanId: 'economia',
          targetCourseId: 'MAT1',
          status: 'confirmed',
          evidence: 'Acta FCP9',
        },
      ],
      {
        version: 3,
        assume: false,
        advance: 1,
        lag: 2,
        span: 3,
        repeat: true,
        priority: true,
        professional: 'prefer',
        project: false,
        terms: [
          { t: 1, cover: 6, max: 10, price: 1019600 },
          { t: 2, cover: 6, max: 10, price: 1019600 },
        ],
        pins: {},
        pairs: [],
        notes: {},
        language: 'unknown',
      },
    );
    expect(dualRes.originDoneTerm).toBe(1);
    expect(dualRes.switchedToTargetRate).toBe(true);
    expect(dualRes.termRates).toEqual([1019600, 453800]);
  });

  it('rejects malformed state and duplicate custom plan codes', () => {
    expect(() => validateState({ version: 1 }, 'datos', planes.datos)).toThrow();
    expect(() =>
      validateCustomPlan({
        name: 'Bad',
        version: '1',
        n: 2,
        cover: 3,
        price: 100,
        courses: [
          { id: 'T1', name: 'A', level: 1, cr: 3, req: [], core: [], allReq: true, professional: false },
          { id: 'T1', name: 'B', level: 1, cr: 3, req: [], core: [], allReq: true, professional: false },
        ],
      }),
    ).toThrow(/código repetido/);
  });
});
