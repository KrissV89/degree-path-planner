import { describe, expect, it } from 'vitest';
import { evaluateManualPlan } from '../src/domain/manualPlan';
import type { PlannerState, ProgramPlan } from '../src/domain/types';
import { course, planOf, stateOf } from './fixtures';

const PLAN: ProgramPlan = planOf([
  course('A', 1),
  course('B', 2, 3, { req: ['A'] }),
  course('C', 2, 3, { core: ['D'] }),
  course('D', 2),
  course('E', 4),
]);

const TERMS = [1, 2, 3].map((t) => ({ t, cover: 6, max: 9, price: 1 }));

function errorsOf(assign: Record<string, number>, patch: Partial<PlannerState> = {}, plan: ProgramPlan = PLAN): string[] {
  return evaluateManualPlan(plan.courses, stateOf(plan, TERMS, patch), assign).errors;
}

const VALID = { A: 1, D: 1, B: 2, C: 2, E: 3 };

describe('el validador del plan manual acepta lo válido y explica cada violación', () => {
  it('acepta una distribución que cumple todas las reglas', () => {
    expect(errorsOf(VALID)).toEqual([]);
  });

  it('rechaza una materia antes de su prerrequisito y nombra el prerrequisito', () => {
    const errors = errorsOf({ A: 2, B: 1, D: 1, C: 2, E: 3 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Materia B requiere cursar antes/);
  });

  it('rechaza una materia después de su correquisito', () => {
    const errors = errorsOf({ A: 1, C: 1, D: 2, B: 2, E: 3 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Materia C requiere .* antes o en el mismo semestre/);
  });

  it('rechaza un semestre que supera el máximo de créditos', () => {
    const terms = [{ t: 1, cover: 6, max: 6, price: 1 }, { t: 2, cover: 6, max: 9, price: 1 }, { t: 3, cover: 6, max: 9, price: 1 }];
    const errors = evaluateManualPlan(PLAN.courses, stateOf(PLAN, terms), { A: 1, D: 1, C: 1, B: 2, E: 3 }).errors;
    expect(errors).toEqual(['Semestre 1: 9 créditos. El máximo es 6.']);
  });

  it('rechaza un semestre con materias de los niveles 1 y 4, que abarcan cuatro semestres', () => {
    const errors = errorsOf({ A: 1, E: 1, D: 2, C: 2, B: 2 });
    expect(errors).toEqual(['Semestre 1: las materias abarcan demasiados niveles de la malla.']);
  });

  it('acepta un semestre con materias de los niveles 1 y 3, que caben en tres semestres consecutivos', () => {
    const plan = planOf([course('L1', 1), course('L3', 3)]);
    expect(errorsOf({ L1: 1, L3: 1 }, {}, plan)).toEqual([]);
  });

  it('acepta cuatro niveles de ancho si el estudiante amplía el máximo permitido', () => {
    expect(errorsOf({ A: 1, E: 1, D: 2, C: 2, B: 2 }, { span: 4 })).toEqual([]);
  });

  it('rechaza una materia fijada a otro semestre', () => {
    const errors = errorsOf(VALID, { pins: { B: 3 } });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Materia B no puede cursarse en el semestre 2/);
  });

  it('avisa de una materia pendiente a la que no se le dio semestre', () => {
    const errors = errorsOf({ A: 1, D: 1, B: 2, C: 2 });
    expect(errors).toEqual(['Materia E: falta un semestre válido.']);
  });

  it('rechaza dejar para después una materia perdida que cabía antes', () => {
    const plan = planOf([course('F', 1), course('G', 1)]);
    const errors = errorsOf({ G: 1, F: 2 }, { status: { F: 'failed', G: 'pending' } }, plan);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Materia F tiene prioridad/);
  });
});
