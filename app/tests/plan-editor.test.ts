import { describe, expect, test } from 'vitest';
import { PlanEditor } from '../src/graph/explorer/planEditor';
import { createDefaultState } from '../src/domain/storage';
import { evaluateManualPlan } from '../src/domain/manualPlan';
import type { Course, PlannerState, ProgramPlan } from '../src/domain/types';

const course = (id: string, level: number, req: string[] = []): Course => ({
  id,
  name: id,
  level,
  cr: 3,
  req,
  core: [],
  allReq: true,
});

const plan: ProgramPlan = {
  name: 'Fixture',
  version: '1',
  n: 3,
  cover: 3,
  price: 10,
  courses: [course('A', 1), course('B', 2, ['A']), course('C', 2)],
};

const state: PlannerState = {
  ...createDefaultState('fixture', plan),
  terms: [
    { t: 1, cover: 3, max: 6, price: 10 },
    { t: 2, cover: 6, max: 6, price: 20 },
    { t: 3, cover: 3, max: 6, price: 30 },
  ],
};

const baseline = evaluateManualPlan(plan.courses, state, { A: 1, B: 2, C: 3 }).profile;
const editor = new PlanEditor(plan.courses, state, baseline, baseline);

describe('PlanEditor', () => {
  test('an unchanged plan is not modified', () => {
    expect(editor.isModified).toBe(false);
  });

  test('moving a course to its own term only informs', () => {
    const outcome = editor.evaluateMove('A', 1);
    expect(outcome.kind).toBe('feedback');
    if (outcome.kind === 'feedback') expect(outcome.feedback.message).toContain('ya está');
  });

  test('moving a course before its prerequisite is rejected with the reasons', () => {
    const outcome = editor.evaluateMove('B', 1);
    expect(outcome.kind).toBe('feedback');
    if (outcome.kind === 'feedback') expect(outcome.feedback.kind).toBe('bad');
  });

  test('a harmless move is applied and then counts as a modification', () => {
    const outcome = editor.evaluateMove('C', 2);
    if (outcome.kind !== 'apply') throw new Error('expected apply');
    expect(PlanEditor.differs(baseline, outcome.profile)).toBe(true);
  });

  test('knows which terms exist', () => {
    expect(editor.hasTerm(3)).toBe(true);
    expect(editor.hasTerm(9)).toBe(false);
  });
});
