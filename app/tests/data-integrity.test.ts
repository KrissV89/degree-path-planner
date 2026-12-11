import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import type { CatalogPendingItem, ProgramPlan, Tarifas2027 } from '../src/domain/types';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(HERE, '../../data');
const ASSETS_DIR = path.resolve(HERE, '../src/assets');

const planes = JSON.parse(readFileSync(path.join(DATA_DIR, 'planes.json'), 'utf8')) as Record<
  string,
  ProgramPlan
>;
const catalogo = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'catalogo_pendiente.json'), 'utf8'),
) as CatalogPendingItem[];
const tarifas = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'tarifas_2027.json'), 'utf8'),
) as Tarifas2027;
const manifest = JSON.parse(
  readFileSync(path.join(DATA_DIR, 'source_manifest.json'), 'utf8'),
) as Array<{ file: string; sha256: string }>;

describe('Data and assets integrity', () => {
  it('loads 18 plans (14 enabled, 4 blocked) with valid course IDs and references', () => {
    const entries = Object.entries(planes);
    expect(entries).toHaveLength(18);
    const blockedKeys = entries.filter(([, p]) => Boolean(p.blocked)).map(([k]) => k).sort();
    expect(blockedKeys).toEqual([
      'contaduria_ber1',
      'contaduria_ber2',
      'educacion_2026_1',
      'educacion_2026_2',
    ]);

    for (const [key, plan] of entries) {
      const ids = new Set(plan.courses.map((c) => c.id));
      expect(ids.size, key).toBe(plan.courses.length);
      for (const c of plan.courses) {
        expect(c.level, `${key}:${c.id}`).toBeGreaterThanOrEqual(1);
        expect(c.level, `${key}:${c.id}`).toBeLessThanOrEqual(plan.n);
        expect(c.cr, `${key}:${c.id}`).toBeGreaterThanOrEqual(0);
        for (const r of [...c.req, ...(c.core || [])]) {
          expect(ids.has(r), `${key}:${c.id}->${r}`).toBe(true);
        }
      }
    }
  });

  it('loads 17 pending catalog items and 2027 tariffs', () => {
    expect(catalogo).toHaveLength(17);
    expect(tarifas.moneda).toBe('COP');
    expect(tarifas.adicional.doble_destino_especial).toBe(453800);
    expect(manifest.length).toBeGreaterThanOrEqual(20);
  });

  it('keeps the original bank-issued $20.000 QR PNG byte-identical', () => {
    const raw = readFileSync(path.join(ASSETS_DIR, 'donacion-20000.png'));
    const sha256 = createHash('sha256').update(raw).digest('hex');
    expect(sha256).toBe('9468f40f8a982594e22436b4bc2cbf464f6f59de888a0b4bb462ef9f353325b4');
  });
});
