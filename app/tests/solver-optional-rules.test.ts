import { describe, expect, it } from 'vitest';
import { solve } from '../src/domain/solver';
import type { TermConfig } from '../src/domain/types';
import { course, oneCoursePerTerm, planOf, stateOf } from './fixtures';

describe('la ventana opcional de semestres solo permite materias cercanas al semestre cursado', () => {
  const plan = planOf([course('L1', 1), course('L2', 2), course('L5', 5), course('L6', 6)], 12);
  const terms: TermConfig[] = [{ t: 4, cover: 12, max: 12, price: 1 }];

  it('con la ventana activa rechaza las materias fuera de [semestre − 2, semestre + 1]', () => {
    const result = solve(plan, stateOf(plan, terms, { enforceWindow: true, advance: 1, lag: 2 }));
    const errors = result.errors.join(' ');
    expect(errors).toContain('Materia L1: no tiene un periodo permitido');
    expect(errors).toContain('Materia L6: no tiene un periodo permitido');
    expect(errors).not.toContain('Materia L2: no tiene un periodo permitido');
    expect(errors).not.toContain('Materia L5: no tiene un periodo permitido');
  });

  it('sin la ventana ninguna materia queda excluida por su nivel', () => {
    const result = solve(plan, stateOf(plan, terms, { enforceWindow: false }));
    expect(result.errors.join(' ')).not.toContain('no tiene un periodo permitido');
  });
});

describe('la repetición obligatoria en el primer periodo', () => {
  const plan = planOf([course('F', 1), course('G', 1)]);

  it('cuando está activa, una materia perdida solo se coloca en el primer semestre', () => {
    const state = stateOf(plan, oneCoursePerTerm(2), {
      priority: false,
      repeat: true,
      repeatFirstTermHard: true,
      status: { F: 'failed', G: 'pending' },
    });
    const result = solve(plan, state);
    expect(result.count).toBe(1);
    expect(result.profiles[0].assign.F).toBe(1);
  });

  it('cuando no está activa, la misma materia puede cursarse después', () => {
    const state = stateOf(plan, oneCoursePerTerm(2), {
      priority: false,
      repeat: true,
      repeatFirstTermHard: false,
      status: { F: 'failed', G: 'pending' },
    });
    expect(solve(plan, state).count).toBe(2);
  });
});

describe('el proyecto de grado de Ciencia de Datos se cursa en su nivel', () => {
  const plan = planOf([course('INV9732', 3), course('X', 1)]);

  it('con el proyecto activo, solo se coloca en el semestre de su nivel', () => {
    const result = solve(plan, stateOf(plan, oneCoursePerTerm(3), { project: true }));
    expect(result.profiles.length).toBeGreaterThan(0);
    expect(result.profiles.every((p) => p.assign.INV9732 === 3)).toBe(true);
  });

  it('sin el proyecto activo, la misma materia puede ir en otro semestre', () => {
    const result = solve(plan, stateOf(plan, oneCoursePerTerm(3), { project: false }));
    expect(result.profiles.some((p) => p.assign.INV9732 !== 3)).toBe(true);
  });
});

describe('las materias asumidas y desconocidas', () => {
  const plan = planOf([course('A', 1), course('B', 1)]);
  const terms = oneCoursePerTerm(2);

  it('una materia asumida como aprobada no se vuelve a programar', () => {
    const result = solve(plan, stateOf(plan, terms, { status: { A: 'assumed', B: 'pending' } }));
    expect(result.required).toBe(3);
    expect(Object.keys(result.profiles[0].assign)).toEqual(['B']);
  });

  it('una materia desconocida se programa salvo que se asuma aprobada', () => {
    const status = { A: 'unknown', B: 'pending' } as const;
    expect(solve(plan, stateOf(plan, terms, { status, assume: false })).required).toBe(6);
    expect(solve(plan, stateOf(plan, terms, { status, assume: true })).required).toBe(3);
  });
});

describe('el plan indica cuándo necesita autorización académica', () => {
  const plan = planOf([course('X', 1), course('Y', 1)]);
  const authorization = (cover: number, patch = {}) => {
    const terms: TermConfig[] = [{ t: 1, cover, max: 6, price: 1 }];
    return solve(plan, stateOf(plan, terms, patch)).profiles[0].authorizationRequired;
  };

  it('no la exige si la carga cabe en los créditos del semestre y se siguen las reglas', () => {
    expect(authorization(6)).toBe(false);
  });

  it('la exige si hay créditos extra', () => {
    expect(authorization(3)).toBe(true);
  });

  it('la exige si se relaja la prioridad de materias perdidas', () => {
    expect(authorization(6, { priority: false })).toBe(true);
  });

  it('la exige si se amplía el ancho de niveles por semestre', () => {
    expect(authorization(6, { span: 4 })).toBe(true);
  });
});

describe('el plan marca los semestres cuyas materias son todas del mismo nivel', () => {
  it('distingue el semestre con dos niveles del que tiene uno', () => {
    const plan = planOf([course('A', 1, 3), course('B', 1, 2), course('C', 2, 4)]);
    const terms: TermConfig[] = [
      { t: 1, cover: 7, max: 7, price: 1 },
      { t: 2, cover: 2, max: 2, price: 1 },
    ];
    const result = solve(plan, stateOf(plan, terms));
    expect(result.count).toBe(1);
    expect(result.profiles[0].singleLevelTerms).toEqual([false, true]);
  });
});

describe('el desempate entre planes con los mismos créditos extra y costo', () => {
  it('prefiere el menor pico de extras y después los menos extras del primer semestre', () => {
    const plan = planOf([course('a', 1, 2), course('b', 1, 2), course('c', 1, 3), course('d', 1, 3)]);
    const terms: TermConfig[] = [
      { t: 1, cover: 3, max: 8, price: 1 },
      { t: 2, cover: 3, max: 8, price: 1 },
    ];
    const result = solve(plan, stateOf(plan, terms));
    const order = result.profiles.filter((p) => p.extra === 4).map((p) => p.loads.join('/'));
    expect(order).toEqual(['5/5', '4/6', '6/4', '3/7', '7/3']);
  });
});
