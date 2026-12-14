import { describe, expect, it } from 'vitest';
import { solve, verifyScheduleIndependent } from '../src/domain/solver';
import { createDefaultState } from '../src/domain/storage';
import type { PlannerState, ProgramPlan, ScheduleProfile } from '../src/domain/types';
import { course } from './fixtures';

const PLAN: ProgramPlan = {
  name: 'Plan para verificar cronogramas',
  version: '1',
  n: 3,
  cover: 6,
  price: 1,
  courses: [
    course('A', 1),
    course('B', 2, 3, { req: ['A'] }),
    course('C', 2, 3, { core: ['D'] }),
    course('D', 2),
    course('E', 4),
  ],
};

const VALID_ASSIGN: Record<string, number> = { A: 1, D: 1, B: 2, C: 2, E: 3 };

function stateFor(plan: ProgramPlan, patch: Partial<PlannerState> = {}): PlannerState {
  return {
    ...createDefaultState('verificacion', plan),
    terms: [1, 2, 3].map((t) => ({ t, cover: 6, max: 9, price: 1 })),
    ...patch,
  };
}

function profileFor(
  plan: ProgramPlan,
  state: PlannerState,
  assign: Record<string, number>,
): ScheduleProfile {
  const loads = state.terms.map(() => 0);
  for (const c of plan.courses) {
    const idx = state.terms.findIndex((term) => term.t === assign[c.id]);
    if (idx >= 0 && state.status[c.id] !== 'passed') loads[idx] += c.cr;
  }
  const extras = loads.map((load, i) => Math.max(0, load - state.terms[i].cover));
  return {
    loads,
    extras,
    cost: extras.reduce((acc, value, i) => acc + value * state.terms[i].price, 0),
    extra: extras.reduce((acc, value) => acc + value, 0),
    score: [0, 0, 0, 0],
    pair: { active: 0, met: 0, weight: 0, total: 0, penalty: 0 },
    assign,
    count: 1,
    authorizationRequired: false,
    singleLevelTerms: state.terms.map(() => false),
  };
}

function errorsFor(
  assign: Record<string, number>,
  patch: Partial<PlannerState> = {},
  plan: ProgramPlan = PLAN,
): string[] {
  const state = stateFor(plan, patch);
  return verifyScheduleIndependent(plan, state, profileFor(plan, state, assign), 'corrected');
}

describe('el verificador acepta los cronogramas válidos y rechaza cada tipo de violación', () => {
  it('acepta un cronograma que cumple todas las reglas', () => {
    expect(errorsFor(VALID_ASSIGN)).toEqual([]);
  });

  it('acepta el primer perfil que calcula el motor para el mismo plan', () => {
    const state = stateFor(PLAN);
    const result = solve(PLAN, state, { mode: 'corrected' });
    expect(result.profiles.length).toBeGreaterThan(0);
    expect(verifyScheduleIndependent(PLAN, state, result.profiles[0], 'corrected')).toEqual([]);
  });

  it('rechaza una materia colocada antes de su prerrequisito y solo por eso', () => {
    const errors = errorsFor({ A: 2, B: 1, D: 1, C: 2, E: 3 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/prerequisite.*\bB\b/i);
  });

  it('rechaza una materia colocada después de su correquisito y solo por eso', () => {
    const errors = errorsFor({ A: 1, C: 1, D: 2, B: 2, E: 3 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/corequisite.*\bC\b/i);
  });

  it('rechaza un semestre que supera el máximo de créditos y solo por eso', () => {
    const errors = errorsFor(
      { A: 1, D: 1, C: 1, B: 2, E: 3 },
      { terms: [{ t: 1, cover: 6, max: 6, price: 1 }, { t: 2, cover: 6, max: 9, price: 1 }, { t: 3, cover: 6, max: 9, price: 1 }] },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/capacity exceeded.*term 1/i);
  });

  it('rechaza un semestre con materias de niveles demasiado distantes y solo por eso', () => {
    const errors = errorsFor({ A: 1, E: 1, D: 2, C: 2, B: 2 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/span exceeded.*term 1/i);
  });

  it('acepta niveles 1 y 3 en un semestre porque caben en tres semestres consecutivos', () => {
    const plan: ProgramPlan = { ...PLAN, courses: [course('L1', 1), course('L3', 3)] };
    expect(errorsFor({ L1: 1, L3: 1 }, {}, plan)).toEqual([]);
  });

  it('rechaza niveles 1 y 4 en un semestre porque abarcan cuatro semestres', () => {
    const plan: ProgramPlan = { ...PLAN, courses: [course('L1', 1), course('L4', 4)] };
    const errors = errorsFor({ L1: 1, L4: 1 }, {}, plan);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/span exceeded.*term 1/i);
  });

  it('rechaza asignar una materia que el estudiante ya aprobó', () => {
    const errors = errorsFor(
      { A: 1, D: 1, B: 2, C: 2, E: 3 },
      { status: { ...stateFor(PLAN).status, A: 'passed' } },
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/unexpected assigned course A/i);
  });

  it('rechaza un cronograma al que le falta una materia pendiente', () => {
    const errors = errorsFor({ A: 1, D: 1, B: 2, C: 2 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/missing or invalid term for E/i);
  });

  it('rechaza una materia fijada a un semestre cuando se coloca en otro', () => {
    const errors = errorsFor(VALID_ASSIGN, { pins: { B: 3 } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/ineligible assignment B in term 2/i);
  });

  it('rechaza adelantar una electiva profesional cuando la política lo prohíbe', () => {
    const plan: ProgramPlan = {
      ...PLAN,
      courses: [course('P', 3, 3, { professional: true }), course('Q', 1)],
    };
    const errors = errorsFor({ P: 1, Q: 2 }, { professional: 'forbid' }, plan);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/ineligible assignment P in term 1/i);
  });

  it('acepta adelantar esa misma electiva profesional cuando la política lo permite', () => {
    const plan: ProgramPlan = {
      ...PLAN,
      courses: [course('P', 3, 3, { professional: true }), course('Q', 1)],
    };
    expect(errorsFor({ P: 1, Q: 2 }, { professional: 'any' }, plan)).toEqual([]);
  });

  it('rechaza dejar para después una materia reprobada que cabía en un semestre anterior', () => {
    const plan: ProgramPlan = { ...PLAN, courses: [course('F', 1), course('G', 1)] };
    const errors = errorsFor(
      { G: 1, F: 2 },
      { status: { F: 'failed', G: 'pending' } },
      plan,
    );
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/priority violation: F at term 1/i);
  });

  it('detecta un perfil cuyos totales no corresponden a la asignación', () => {
    const state = stateFor(PLAN);
    const honest = profileFor(PLAN, state, VALID_ASSIGN);
    const loadsTampered = { ...honest, loads: [9, 3, 3] };
    const extraTampered = { ...honest, extra: honest.extra + 1 };
    const costTampered = { ...honest, cost: honest.cost + 1 };
    expect(verifyScheduleIndependent(PLAN, state, loadsTampered, 'corrected').join('|')).toMatch(/load mismatch/i);
    expect(verifyScheduleIndependent(PLAN, state, extraTampered, 'corrected').join('|')).toMatch(/extra sum mismatch/i);
    expect(verifyScheduleIndependent(PLAN, state, costTampered, 'corrected').join('|')).toMatch(/cost mismatch/i);
  });
});
