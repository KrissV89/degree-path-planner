import { findPriorityViolation, isCoreCompatiblePartial, pairStats, termsBelowMinLoad } from '../policy';
import { evalReqBefore } from '../requirements';
import type { ScheduleProfile, SolveResult } from '../types';
import { Board } from './board';
import { isEligibleAt, reqOkAt, type Model } from './model';
import { buildProfile } from './profile';

export const FALLBACK_MAX_NODES = 50_000;

export class FirstFeasibleSearch {
  private readonly board: Board;
  private nodes = 0;

  constructor(
    private readonly model: Model,
    private readonly result: SolveResult,
    private readonly profiles: Map<string, ScheduleProfile>,
  ) {
    this.board = new Board(model.terms, model.state.span, model.fixed);
  }

  run(): void {
    this.find(0, 0, 0, 0);
  }

  private extraCreditsIfPlaced(c: { cr: number }, i: number): number {
    const cover = this.model.terms[i].cover;
    const load = this.board.load[i];
    return Math.max(0, load + c.cr - cover) - Math.max(0, load - cover);
  }

  private accept(penalty: number, early: number, delay: number): boolean {
    const { model, board } = this;
    const violation = findPriorityViolation(
      model.pending,
      board.assign,
      model.terms,
      model.state,
      model.mode,
      isEligibleAt(model),
      reqOkAt(model, board.assign),
    );
    if (violation) return false;
    if (termsBelowMinLoad(
        board.load,
        model.state.minLoad,
        model.state.terms.map((t) => t.max),
      ).length > 0) return false;
    const pair = pairStats(model.state, board.assign);
    const score: [number, number, number, number] = [pair.penalty, penalty, early, delay];
    this.profiles.set(board.load.join('/'), buildProfile(model, board, pair, score, 1));
    this.result.count++;
    return true;
  }

  private find(k: number, penalty: number, early: number, delay: number): boolean {
    const { model, board } = this;
    if (++this.nodes > FALLBACK_MAX_NODES) return false;
    if (k === model.ordered.length) return this.accept(penalty, early, delay);

    const c = model.ordered[k];
    const { terms, state } = model;
    const cheapestFirst = [...model.domains[c.id]].sort(
      (a, b) =>
        this.extraCreditsIfPlaced(c, a) - this.extraCreditsIfPlaced(c, b) ||
        Math.abs(terms[a].t - c.level) - Math.abs(terms[b].t - c.level) ||
        a - b,
    );
    for (const i of cheapestFirst) {
      if (!board.fits(c, i)) continue;
      if (!evalReqBefore(model.astById.get(c.id) ?? null, board.assign, i)) continue;
      if (!isCoreCompatiblePartial(c, i, board.assign)) continue;
      if (board.coreBlocks(i, model.reverseCoreById.get(c.id))) continue;

      board.place(c, i);
      const t = terms[i].t;
      const found = this.find(
        k + 1,
        penalty + (state.professional === 'prefer' && c.professional && t < c.level ? 1 : 0),
        early + Math.max(0, c.level - t),
        delay + Math.max(0, t - c.level),
      );
      if (found) return true;
      board.unplace(c, i);
    }
    return false;
  }
}
