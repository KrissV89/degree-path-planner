import { findPriorityViolation, isCoreCompatiblePartial, pairStats, termsBelowMinLoad } from '../policy';
import { canSatisfyReqBefore, evalReqBefore } from '../requirements';
import type { ScheduleProfile, SolveResult } from '../types';
import { Board } from './board';
import { isEligibleAt, reqOkAt, type Model } from './model';
import { buildProfile, compareLex } from './profile';

export const PROGRESS_EVERY_NODES = 25_000;

export class Search {
  readonly board: Board;
  readonly profiles = new Map<string, ScheduleProfile>();

  constructor(
    private readonly model: Model,
    private readonly result: SolveResult,
    private readonly maxNodes: number,
    private readonly onProgress?: (nodes: number) => void,
  ) {
    this.board = new Board(model.terms, model.state.span, model.fixed);
  }

  run(): void {
    this.visit(0, 0, 0, 0);
  }

  private forwardCheckOk(nextK: number): boolean {
    const { model, board } = this;
    const { ordered, domains, astById, reverseCoreById } = model;
    if (model.totalMaxCapacity - board.totalLoad < model.suffixCredits[nextK]) return false;
    for (let m = nextK; m < ordered.length; m++) {
      const u = ordered[m];
      const uAst = astById.get(u.id) ?? null;
      const hasValidTerm = domains[u.id].some(
        (idx) =>
          board.fits(u, idx) &&
          canSatisfyReqBefore(uAst, board.assign, idx) &&
          !(u.core || []).some((cid) => board.assign[cid] !== undefined && board.assign[cid]! > idx) &&
          !board.coreBlocks(idx, reverseCoreById.get(u.id)),
      );
      if (!hasValidTerm) return false;
    }
    return true;
  }

  private recordLeaf(penalty: number, early: number, delay: number): void {
    const { model, board, result, profiles } = this;
    const { pending, state, terms, mode } = model;
    for (const c of pending) {
      if (!evalReqBefore(model.astById.get(c.id) ?? null, board.assign, board.assign[c.id]!)) return;
    }
    const violation = findPriorityViolation(
      pending,
      board.assign,
      terms,
      state,
      mode,
      isEligibleAt(model),
      reqOkAt(model, board.assign),
    );
    if (violation) return;
    if (termsBelowMinLoad(board.load, state.minLoad, state.terms.map((t) => t.max)).length > 0) return;

    const key = board.load.join('/');
    const prev = profiles.get(key);
    result.count++;
    const pair = pairStats(state, board.assign);
    const score: [number, number, number, number] = [pair.penalty, penalty, early, delay];
    if (!prev || compareLex(score, prev.score) < 0) {
      profiles.set(key, buildProfile(model, board, pair, score, (prev?.count ?? 0) + 1));
    } else {
      prev.count++;
    }
  }

  private visit(k: number, penalty: number, early: number, delay: number): void {
    const { model, board, result } = this;
    if (!result.complete) return;
    result.nodes++;
    if (this.onProgress && result.nodes % PROGRESS_EVERY_NODES === 0) this.onProgress(result.nodes);
    if (result.nodes > this.maxNodes) {
      result.complete = false;
      return;
    }

    if (k === model.ordered.length) {
      this.recordLeaf(penalty, early, delay);
      return;
    }
    if (model.mode === 'corrected' && !this.forwardCheckOk(k)) return;

    const c = model.ordered[k];
    const { terms, state } = model;
    const closestFirst = [...model.domains[c.id]].sort(
      (a, b) => Math.abs(terms[a].t - c.level) - Math.abs(terms[b].t - c.level) || a - b,
    );
    for (const i of closestFirst) {
      if (!board.fits(c, i)) continue;
      if (!canSatisfyReqBefore(model.astById.get(c.id) ?? null, board.assign, i)) continue;
      if (!isCoreCompatiblePartial(c, i, board.assign)) continue;
      if (board.coreBlocks(i, model.reverseCoreById.get(c.id))) continue;

      board.place(c, i);
      const t = terms[i].t;
      this.visit(
        k + 1,
        penalty + (state.professional === 'prefer' && c.professional && t < c.level ? 1 : 0),
        early + Math.max(0, c.level - t),
        delay + Math.max(0, t - c.level),
      );
      board.unplace(c, i);
    }
  }
}
