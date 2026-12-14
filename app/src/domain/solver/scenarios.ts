import type { PlannerState, ProgramPlan, ScenarioRow, SolveOptions } from '../types';
import { solve } from './solve';

export function scenarios(
  plan: ProgramPlan,
  s: PlannerState,
  options: SolveOptions = {},
): ScenarioRow[] | null {
  const unknown = plan.courses.filter((c) => s.status[c.id] === 'unknown');
  if (unknown.length > 10) return null;
  const rows: ScenarioRow[] = [];
  for (let mask = 0; mask < 2 ** unknown.length; mask++) {
    const q: PlannerState = JSON.parse(JSON.stringify(s));
    q.assume = false;
    const approved: string[] = [];
    const ids: string[] = [];
    unknown.forEach((c, i) => {
      const isSet = Boolean(mask & (1 << i));
      q.status[c.id] = isSet ? 'passed' : 'pending';
      if (isSet) {
        approved.push(c.name);
        ids.push(c.id);
      }
    });
    const r = solve(plan, q, options);
    rows.push({
      approved,
      ids,
      required: r.required,
      lower: r.lower,
      best: r.profiles[0] ?? null,
      reason: r.errors.join(' '),
    });
  }
  return rows.sort(
    (a, b) =>
      a.approved.length - b.approved.length ||
      (a.best?.extra ?? Infinity) - (b.best?.extra ?? Infinity),
  );
}
