import type { Course, TermConfig } from '../types';

export class Board {
  readonly load: number[];
  readonly assign: Record<string, number | undefined>;
  totalLoad = 0;
  private readonly minLvl: number[];
  private readonly maxLvl: number[];
  private readonly undo: number[] = [];

  constructor(
    private readonly terms: TermConfig[],
    private readonly span: number,
    fixed: Record<string, number>,
  ) {
    this.load = new Array<number>(terms.length).fill(0);
    this.minLvl = new Array<number>(terms.length).fill(99);
    this.maxLvl = new Array<number>(terms.length).fill(0);
    this.assign = { ...fixed };
  }

  fits(c: Course, i: number): boolean {
    if (this.load[i] + c.cr > this.terms[i].max) return false;
    const lo = Math.min(this.minLvl[i], c.level);
    const hi = Math.max(this.maxLvl[i], c.level);
    return hi - lo + 1 <= this.span;
  }

  place(c: Course, i: number): void {
    this.undo.push(this.minLvl[i], this.maxLvl[i]);
    this.minLvl[i] = Math.min(this.minLvl[i], c.level);
    this.maxLvl[i] = Math.max(this.maxLvl[i], c.level);
    this.load[i] += c.cr;
    this.totalLoad += c.cr;
    this.assign[c.id] = i;
  }

  unplace(c: Course, i: number): void {
    delete this.assign[c.id];
    this.load[i] -= c.cr;
    this.totalLoad -= c.cr;
    this.maxLvl[i] = this.undo.pop()!;
    this.minLvl[i] = this.undo.pop()!;
  }

  coreBlocks(i: number, reverseCore: readonly string[] | undefined): boolean {
    return (reverseCore ?? []).some((id) => this.assign[id] !== undefined && this.assign[id]! < i);
  }
}
