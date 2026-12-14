import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hasCleanRecord } from '../src/domain/policy';
import { createDefaultState } from '../src/domain/storage';
import type { ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

describe('hasCleanRecord', () => {
  const plan = planes.datos;
  const sem3 = () => {
    const s = createDefaultState('datos', plan);
    s.terms = s.terms.filter((t) => t.t >= 3);
    return s;
  };

  it('is true after semester 1 with no lost course', () => {
    expect(hasCleanRecord('datos', plan, sem3())).toBe(true);
  });

  it('is true for a second-semester student with no lost course', () => {
    const s = createDefaultState('datos', plan);
    s.terms = s.terms.filter((t) => t.t >= 2);
    expect(hasCleanRecord('datos', plan, s)).toBe(true);
  });

  it('is false when a course is marked as lost', () => {
    const s = sem3();
    s.status[plan.courses[0].id] = 'failed';
    expect(hasCleanRecord('datos', plan, s)).toBe(false);
  });

  it('is false for a first-semester student and for the double program', () => {
    expect(hasCleanRecord('datos', plan, createDefaultState('datos', plan))).toBe(false);
    expect(hasCleanRecord('doble_programa', planes.doble_programa, sem3())).toBe(false);
  });
});
