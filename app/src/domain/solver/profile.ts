import { computeProfileMetadata, sum } from '../policy';
import type { ScheduleProfile } from '../types';
import type { Board } from './board';
import type { Model } from './model';

export function compareLex(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}

function profileSortKey(p: ScheduleProfile): number[] {
  return [
    p.extra,
    p.cost,
    p.score[0],
    p.score[1],
    Math.max(...p.extras),
    p.extras[0] ?? 0,
    p.score[2],
    p.score[3],
  ];
}

export function sortProfiles(profiles: Iterable<ScheduleProfile>): ScheduleProfile[] {
  return [...profiles].sort(
    (a, b) =>
      compareLex(profileSortKey(a), profileSortKey(b)) ||
      a.loads.join('/').localeCompare(b.loads.join('/')),
  );
}

export function buildProfile(
  model: Model,
  board: Board,
  pair: ScheduleProfile['pair'],
  score: ScheduleProfile['score'],
  count: number,
): ScheduleProfile {
  const { courses, terms, state, pending } = model;
  const extras = board.load.map((v, i) => Math.max(0, v - terms[i].cover));
  const assign = Object.fromEntries(pending.map((c) => [c.id, terms[board.assign[c.id]!].t]));
  const meta = computeProfileMetadata(courses, terms, assign, extras, state);
  return {
    loads: [...board.load],
    extras,
    cost: sum(extras.map((v, i) => v * terms[i].price)),
    extra: sum(extras),
    score,
    pair,
    assign,
    count,
    authorizationRequired: meta.authorizationRequired,
    singleLevelTerms: meta.singleLevelTerms,
  };
}
