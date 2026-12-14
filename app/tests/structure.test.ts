import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(HERE, '../src');
const CODE_DIRS = [SRC, path.resolve(HERE, '../e2e'), HERE];
const REVIEW_FILE_LINES = 400;
const HARD_FILE_LINES = 800;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return /\.(ts|tsx)$/.test(name) ? [full] : [];
  });
}

const files = sourceFiles(SRC).map((full) => ({
  rel: path.relative(SRC, full).split(path.sep).join('/'),
  text: readFileSync(full, 'utf8'),
}));

describe('estructura del código', () => {
  it('ningún archivo pasa del techo duro; los que pasan de 400 se listan para revisar', () => {
    const sized = files.map((f) => ({ rel: f.rel, lines: f.text.split('\n').length }));
    const toReview = sized.filter((f) => f.lines > REVIEW_FILE_LINES);
    if (toReview.length > 0) console.warn('Revisar si se entienden de una pasada:', toReview);
    expect(sized.filter((f) => f.lines > HARD_FILE_LINES)).toEqual([]);
  });

  it('el dominio no importa React ni la interfaz', () => {
    const bad = files
      .filter((f) => f.rel.startsWith('domain/'))
      .filter((f) => /from 'react'|from '\.\.\/(components|features|graph|steps)/.test(f.text));
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it('no hay rutas absolutas de disco ni caracteres de control', () => {
    const bad = files.filter(
      (f) => /[A-Za-z]:[\/](Users|D)[\/]/.test(f.text) || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(f.text),
    );
    expect(bad.map((f) => f.rel)).toEqual([]);
  });

  it('el código no lleva comentarios; la explicación va en los .md', () => {
    const commentLine = /^\s*(\/\/|\/\*|\*)/m;
    const withComments = CODE_DIRS.flatMap(sourceFiles)
      .filter((full) => !full.endsWith('vite-env.d.ts'))
      .filter((full) => commentLine.test(readFileSync(full, 'utf8')))
      .map((full) => path.relative(path.resolve(HERE, '..'), full));
    expect(withComments).toEqual([]);
  });

  it('el repo no lleva etiquetas internas ni referencias a carpetas de trabajo', () => {
    const localList = path.resolve(HERE, '../../.git/info/etiquetas-prohibidas.txt');
    const local = existsSync(localList)
      ? readFileSync(localList, 'utf8').split('\n').map((l) => l.trim()).filter(Boolean)
      : [];
    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    const internal = new RegExp(['\\bV\\d{1,2}\\b', '\\bv\\d{1,2}-', ...local.map(escape)].join('|'));
    const ROOT = path.resolve(HERE, '../..');
    const docs = ['README.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'docs', 'app/README.md']
      .map((rel) => path.join(ROOT, rel))
      .flatMap((full) => (statSync(full).isDirectory() ? readdirSync(full).map((n) => path.join(full, n)) : [full]))
      .filter((full) => full.endsWith('.md'));
    const offenders = [...CODE_DIRS.flatMap(sourceFiles), ...docs]
      .filter((full) => !full.endsWith('structure.test.ts'))
      .filter((full) => internal.test(readFileSync(full, 'utf8')))
      .map((full) => path.relative(ROOT, full));
    expect(offenders).toEqual([]);
  });
});
