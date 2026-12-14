import { describe, expect, it } from 'vitest';
import { solve } from '../src/domain/solver';
import type { TermConfig } from '../src/domain/types';
import { course, oneCoursePerTerm, planOf, stateOf } from './fixtures';

describe('el motor respeta las asignaciones fijas', () => {
  const plan = planOf([course('X', 1, 3), course('Y', 1, 3)]);

  it('sin asignación fija admite las dos formas de ordenar las materias', () => {
    const result = solve(plan, stateOf(plan, oneCoursePerTerm(2)));
    expect(result.status).toBe('optimal');
    expect(result.count).toBe(2);
  });

  it('con una materia fijada al segundo semestre, todos los planes la colocan allí', () => {
    const result = solve(plan, stateOf(plan, oneCoursePerTerm(2), { pins: { X: 2 } }));
    expect(result.status).toBe('optimal');
    expect(result.count).toBe(1);
    expect(result.profiles[0].assign).toEqual({ X: 2, Y: 1 });
  });

  it('si la materia se fija a un semestre que no existe, no hay plan y se explica por qué', () => {
    const result = solve(plan, stateOf(plan, oneCoursePerTerm(2), { pins: { X: 9 } }));
    expect(result.profiles).toEqual([]);
    expect(result.status).toBe('infeasible_under_model');
    expect(result.errors.join(' ')).toContain('Materia X: no tiene un periodo permitido');
  });
});

describe('el motor respeta la política de electivas profesionales', () => {
  const plan = planOf([course('P', 3, 3, { professional: true }), course('Q', 1, 3)]);
  const terms = oneCoursePerTerm(3);

  it('con la política que lo prohíbe, la electiva nunca se cursa antes de su nivel', () => {
    const result = solve(plan, stateOf(plan, terms, { professional: 'forbid' }));
    expect(result.profiles.length).toBeGreaterThan(0);
    expect(result.profiles.every((p) => p.assign.P === 3)).toBe(true);
  });

  it('con la política que lo permite, existen planes que la adelantan', () => {
    const result = solve(plan, stateOf(plan, terms, { professional: 'any' }));
    expect(result.profiles.some((p) => p.assign.P < 3)).toBe(true);
  });

  it('con la política que lo prohíbe y sin un semestre posible, no hay plan', () => {
    const early = oneCoursePerTerm(2);
    const result = solve(plan, stateOf(plan, early, { professional: 'forbid' }));
    expect(result.profiles).toEqual([]);
    expect(result.errors.join(' ')).toContain('Materia P: no tiene un periodo permitido');
  });
});

describe('el motor explica qué materia no cabe en ningún semestre', () => {
  it('nombra la materia cuyos créditos superan el máximo de todos los semestres', () => {
    const plan = planOf([course('GRANDE', 1, 5), course('CHICA', 1, 2)]);
    const terms: TermConfig[] = [
      { t: 1, cover: 4, max: 4, price: 1 },
      { t: 2, cover: 4, max: 4, price: 1 },
    ];
    const result = solve(plan, stateOf(plan, terms));
    expect(result.status).toBe('infeasible_under_model');
    expect(result.errors.join(' ')).toContain('Materia GRANDE: no tiene un periodo permitido');
  });
});

describe('el motor ordena los planes primero por créditos extra y luego por costo', () => {
  it('prefiere el plan con menos créditos extra aunque su costo sea mayor', () => {
    const plan = planOf([course('K', 1, 9), course('M', 1, 3)]);
    const terms: TermConfig[] = [
      { t: 1, cover: 6, max: 9, price: 100 },
      { t: 2, cover: 3, max: 9, price: 1 },
    ];
    const result = solve(plan, stateOf(plan, terms));
    expect(result.status).toBe('optimal');
    expect(result.profiles.map((p) => [p.extra, p.cost])).toEqual([
      [3, 300],
      [6, 6],
    ]);
    expect(result.profiles[0].assign).toEqual({ K: 1, M: 2 });
  });

  it('entre planes con los mismos créditos extra, prefiere el de menor costo', () => {
    const plan = planOf([course('K', 1, 6), course('M', 1, 3)]);
    const terms: TermConfig[] = [
      { t: 1, cover: 3, max: 9, price: 100 },
      { t: 2, cover: 3, max: 9, price: 1 },
    ];
    const result = solve(plan, stateOf(plan, terms));
    expect(result.profiles.map((p) => [p.extra, p.cost])).toEqual([
      [3, 3],
      [3, 300],
      [6, 6],
      [6, 600],
    ]);
    expect(result.profiles[0].assign).toEqual({ K: 2, M: 1 });
  });
});
