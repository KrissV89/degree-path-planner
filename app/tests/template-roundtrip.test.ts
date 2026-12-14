import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { planTemplate, validateCustomPlan } from '../src/domain/storage';
import type { ProgramPlan } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const planes = JSON.parse(
  readFileSync(path.resolve(HERE, '../../data/planes.json'), 'utf8'),
) as Record<string, ProgramPlan>;

describe('plantilla de malla descargable', () => {
  it.each(Object.keys(planes))('la plantilla de %s se puede volver a importar', (id) => {
    const downloaded = JSON.parse(JSON.stringify(planTemplate(planes[id])));
    expect(() => validateCustomPlan(downloaded)).not.toThrow();
  });
});
