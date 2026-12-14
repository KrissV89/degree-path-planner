import { describe, expect, test } from 'vitest';
import { buildPlanText, unusedCredits } from '../src/features/results/planText';
import { evaluateManualPlan } from '../src/domain/manualPlan';
import { createDefaultState } from '../src/domain/storage';
import type { Course, PlannerState, ProgramPlan } from '../src/domain/types';

const course = (id: string, level: number): Course => ({ id, name: `Materia ${id}`, level, cr: 3, req: [], core: [], allReq: true });
const plan: ProgramPlan = { name: 'F', version: '1', n: 2, cover: 6, price: 10, courses: [course('A', 1), course('B', 2)] };
const state: PlannerState = {
  ...createDefaultState('f', plan),
  terms: [
    { t: 1, cover: 6, max: 9, price: 10 },
    { t: 2, cover: 6, max: 9, price: 20 },
  ],
};
const profile = evaluateManualPlan(plan.courses, state, { A: 1, B: 2 }).profile;

describe('plan text', () => {
  test('counts credits left unused in each semester', () => {
    expect(unusedCredits(state, profile)).toBe(6);
  });

  test('lists every semester with its courses', () => {
    const text = buildPlanText(plan.courses, state, profile, false);
    expect(text).toContain('Plan de grado');
    expect(text).toContain('Semestre 1: 3 CR');
    expect(text).toContain('- Materia B (3 CR)');
  });

  test('marks a manually edited plan', () => {
    expect(buildPlanText(plan.courses, state, profile, true)).toContain('modificado manualmente');
  });
});
