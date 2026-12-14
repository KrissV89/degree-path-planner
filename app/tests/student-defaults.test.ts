import { describe, expect, it } from 'vitest';
import { createDefaultState } from '../src/domain/storage';
import { course, planOf } from './fixtures';

describe('los créditos extra que se pueden matricular por defecto', () => {
  const plan = planOf([course('A', 1)], 17);

  it('son hasta 4 sobre los créditos del semestre en un programa individual', () => {
    const state = createDefaultState('ingenieria', plan);
    expect(state.terms.every((term) => term.max - term.cover === 4)).toBe(true);
  });

  it('son hasta 6 sobre los créditos del semestre en el doble programa', () => {
    const state = createDefaultState('doble_programa', plan);
    expect(state.terms.every((term) => term.max - term.cover === 6)).toBe(true);
  });
});
