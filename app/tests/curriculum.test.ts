import { describe, expect, test } from 'vitest';
import rawPlanes from '../../data/planes.json';
import { Curriculum } from '../src/domain/curriculum';
import type { ProgramPlan } from '../src/domain/types';

const sistemas = new Curriculum((rawPlanes as Record<string, ProgramPlan>).sistemas);

describe('Curriculum', () => {
  test('returns prerequisites of a course as Course objects', () => {
    expect(sistemas.prerequisitesOf('IST4031').map((c) => c.id)).toEqual(['IST4021']);
  });

  test('finds the courses that depend on a given course', () => {
    expect(sistemas.dependentsOf('IST4031').map((c) => c.id)).toContain('IST4310');
  });

  test('falls back to the id when the course is unknown', () => {
    expect(sistemas.nameOf('NOEXISTE')).toBe('NOEXISTE');
    expect(sistemas.prerequisitesOf('NOEXISTE')).toEqual([]);
  });

  test('groups courses by level in ascending order and sums credits', () => {
    const levels = [...sistemas.byLevel().keys()];
    expect(levels).toEqual([...levels].sort((a, b) => a - b));
    expect(sistemas.creditsOf(['IST4031', 'IST4021'])).toBe(6);
  });
});
