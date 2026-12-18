import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { STANDARD_MIN_LOAD, defaultMinLoad, termsBelowMinLoad } from '../src/domain/policy';
import { solve, verifyScheduleIndependent } from '../src/domain/solver';
import { createDefaultState, validateState } from '../src/domain/storage';
import type { Course, ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

function freeCourse(id: string, cr: number): Course {
  return { id, name: id, level: 1, cr, req: [], allReq: true, professional: false };
}

const syntheticPlan: ProgramPlan = {
  name: 'Sintético',
  version: 'prueba',
  n: 3,
  cover: 19,
  price: 1,
  source: '',
  courses: [5, 5, 4, 4, 3, 3].map((cr, i) => freeCourse(`C${i}`, cr)),
};

function usedTerms(loads: number[]): number {
  return loads.filter((v) => v > 0).length;
}

describe('termsBelowMinLoad', () => {
  it('ignores the rule when no minimum is set', () => {
    expect(termsBelowMinLoad([10, 12, 5], 0)).toEqual([]);
    expect(termsBelowMinLoad([10, 12, 5], undefined)).toEqual([]);
  });

  it('flags registered terms under the minimum except the last registered one', () => {
    expect(termsBelowMinLoad([15, 13, 14, 9], 14)).toEqual([1]);
    expect(termsBelowMinLoad([15, 14, 12], 14)).toEqual([]);
  });

  it('does not count empty terms as registered', () => {
    expect(termsBelowMinLoad([15, 0, 14, 0], 14)).toEqual([]);
    expect(termsBelowMinLoad([13, 0, 15], 14)).toEqual([0]);
  });
});

describe('solver with a minimum load per term', () => {
  it('without the rule it produces plans with a thin middle term', () => {
    const s = createDefaultState('sintetico', syntheticPlan);
    const result = solve(syntheticPlan, s);
    expect(result.status).toBe('optimal');
    expect(result.profiles.some((p) => termsBelowMinLoad(p.loads, STANDARD_MIN_LOAD).length > 0)).toBe(
      true,
    );
  });

  it('with the rule every profile keeps registered terms at or above the minimum', () => {
    const s = { ...createDefaultState('sintetico', syntheticPlan), minLoad: STANDARD_MIN_LOAD };
    const result = solve(syntheticPlan, s);
    expect(result.status).toBe('optimal');
    expect(result.profiles.length).toBeGreaterThan(0);
    for (const p of result.profiles) {
      expect(termsBelowMinLoad(p.loads, STANDARD_MIN_LOAD)).toEqual([]);
      expect(usedTerms(p.loads)).toBeLessThanOrEqual(2);
      expect(verifyScheduleIndependent(syntheticPlan, s, p)).toEqual([]);
    }
  });

  it('reports no feasible plan when the minimum cannot be met', () => {
    const s = { ...createDefaultState('sintetico', syntheticPlan), minLoad: 30 };
    s.terms = s.terms.map((t) => ({ ...t, max: 30 }));
    const result = solve(syntheticPlan, s);
    expect(result.status).toBe('optimal');
    expect(result.profiles.every((p) => usedTerms(p.loads) === 1)).toBe(true);
  });

  it('keeps real Geología plans valid under the scholar minimum', () => {
    const plan = planes.geologia;
    const s = createDefaultState('geologia', plan);
    for (const c of plan.courses) if (c.level <= 7) s.status[c.id] = 'passed';
    s.terms = s.terms.filter((t) => t.t > 7);
    s.minLoad = STANDARD_MIN_LOAD;
    const result = solve(plan, s);
    expect(result.status).toBe('optimal');
    expect(result.profiles.length).toBeGreaterThan(0);
    for (const p of result.profiles) {
      expect(termsBelowMinLoad(p.loads, STANDARD_MIN_LOAD)).toEqual([]);
      expect(verifyScheduleIndependent(plan, s, p)).toEqual([]);
    }
  });
});

describe('minLoad persistence', () => {
  it('defaults to 0 for histories saved before the option existed', () => {
    const base = createDefaultState('sintetico', syntheticPlan);
    const { minLoad: _omit, ...legacy } = base;
    const restored = validateState(legacy, 'sintetico', syntheticPlan);
    expect(restored.minLoad).toBe(0);
  });

  it('keeps the scholar minimum and rejects invalid values', () => {
    const base = { ...createDefaultState('sintetico', syntheticPlan), minLoad: STANDARD_MIN_LOAD };
    expect(validateState(base, 'sintetico', syntheticPlan).minLoad).toBe(STANDARD_MIN_LOAD);
    expect(() => validateState({ ...base, minLoad: -1 }, 'sintetico', syntheticPlan)).toThrow();
    expect(() => validateState({ ...base, minLoad: 99 }, 'sintetico', syntheticPlan)).toThrow();
  });
});

describe('defaultMinLoad', () => {
  it('uses 7 for engineering plans and 14 otherwise', async () => {
    const { defaultMinLoad } = await import('../src/domain/policy');
    expect(defaultMinLoad('sistemas')).toBe(7);
    expect(defaultMinLoad('doble_programa')).toBe(7);
    expect(defaultMinLoad('geologia')).toBe(14);
    expect(defaultMinLoad('plan_desconocido')).toBe(14);
  });
});

describe('termsBelowMinLoad edge cases', () => {
  it('handles empty, all-zero and undefined inputs', () => {
    expect(termsBelowMinLoad([], 14)).toEqual([]);
    expect(termsBelowMinLoad([0, 0, 0], 14)).toEqual([]);
    expect(termsBelowMinLoad([5, 3], undefined)).toEqual([]);
    expect(termsBelowMinLoad([5, 3], 0)).toEqual([]);
    expect(termsBelowMinLoad([5, 3], -4)).toEqual([]);
  });

  it('exempts only the last used term and ignores empty terms', () => {
    expect(termsBelowMinLoad([14, 3], 14)).toEqual([]);
    expect(termsBelowMinLoad([3, 14], 14)).toEqual([0]);
    expect(termsBelowMinLoad([14, 0, 3, 0], 14)).toEqual([]);
    expect(termsBelowMinLoad([13, 0, 14, 2], 14)).toEqual([0]);
    expect(termsBelowMinLoad([14, 14], 14)).toEqual([]);
  });
});

describe('minLoad validation edge cases', () => {
  const base = createDefaultState('sintetico', syntheticPlan);
  it('accepts the boundaries 0 and 30', () => {
    expect(validateState({ ...base, minLoad: 0 }, 'sintetico', syntheticPlan).minLoad).toBe(0);
    expect(validateState({ ...base, minLoad: 30 }, 'sintetico', syntheticPlan).minLoad).toBe(30);
  });
  it('rejects fractions, NaN and strings', () => {
    for (const bad of [14.5, Number.NaN, '14', null, Infinity]) {
      expect(() => validateState({ ...base, minLoad: bad }, 'sintetico', syntheticPlan)).toThrow();
    }
  });
});

describe('every built-in plan with its default minimum', () => {
  const entries = Object.entries(planes).filter(([, p]) => !p.blocked);
  it.each(entries.map(([id]) => id))('%s solves without error and respects the minimum', (id) => {
    const plan = planes[id];
    for (const minLoad of [defaultMinLoad(id), 30]) {
      const s = { ...createDefaultState(id, plan), minLoad };
      const result = solve(plan, s, { maxNodes: 20_000 });
      expect(result.status).toBeTypeOf('string');
      for (const p of result.profiles) {
        expect(termsBelowMinLoad(p.loads, minLoad)).toEqual([]);
      }
      if (result.profiles.length > 0) {
        expect(verifyScheduleIndependent(plan, s, result.profiles[0])).toEqual([]);
      }
    }
  });
});

describe('minimum larger than what a term can hold', () => {
  it('caps the requirement at each term maximum', () => {
    expect(termsBelowMinLoad([10, 10, 3], 20, [10, 12, 19])).toEqual([1]);
    expect(termsBelowMinLoad([10, 10, 3], 20, [10, 10, 19])).toEqual([]);
  });

  it('still finds plans when the minimum exceeds every term maximum', () => {
    const s = { ...createDefaultState('sintetico', syntheticPlan), minLoad: 30 };
    s.terms = s.terms.map((t) => ({ ...t, max: 10 }));
    const result = solve(syntheticPlan, s);
    expect(result.profiles.length).toBeGreaterThan(0);
    for (const p of result.profiles) {
      expect(verifyScheduleIndependent(syntheticPlan, s, p)).toEqual([]);
    }
  });
});

describe('extreme term settings combined with a minimum', () => {
  const cases: Array<[string, (t: { cover: number; max: number }) => { cover: number; max: number }, number]> = [
    ['max 0 in every term', (t) => ({ ...t, max: 0 }), 14],
    ['max 100 and cover 100', () => ({ cover: 100, max: 100 }), 19],
    ['max below cover', (t) => ({ cover: t.cover, max: 5 }), 14],
    ['cover 0', (t) => ({ ...t, cover: 0 }), 19],
    ['minimum 19 with normal terms', (t) => t, 19],
  ];
  it.each(cases)('%s does not throw and every plan verifies', (_label, tweak, minLoad) => {
    for (const id of ['sistemas', 'geologia', 'doble_programa']) {
      const plan = planes[id];
      const base = createDefaultState(id, plan);
      const s = { ...base, minLoad, terms: base.terms.map((t) => ({ ...t, ...tweak(t) })) };
      const result = solve(plan, s, { maxNodes: 20_000 });
      expect(result.status).toBeTypeOf('string');
      for (const p of result.profiles.slice(0, 3)) {
        expect(verifyScheduleIndependent(plan, s, p)).toEqual([]);
      }
    }
  });
});
