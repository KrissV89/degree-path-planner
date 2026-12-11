import { scenarios, solve } from '../domain/solver';
import type { PlannerState, ProgramPlan, ScenarioRow, SolveResult } from '../domain/types';

export interface SolverWorkerRequest {
  plan: ProgramPlan;
  state: PlannerState;
}

export type SolverWorkerResponse =
  | { type: 'progress'; nodes: number }
  | { type: 'done'; main: SolveResult; scenarios: ScenarioRow[] | null }
  | { type: 'error'; message: string };

self.onmessage = (event: MessageEvent<SolverWorkerRequest>) => {
  try {
    const { plan, state } = event.data;
    const main = solve(plan, state, {
      mode: 'v17_corrected',
      onProgress: (nodes) => {
        self.postMessage({ type: 'progress', nodes } satisfies SolverWorkerResponse);
      },
    });
    const unknownCount = plan.courses.filter((c) => state.status[c.id] === 'unknown').length;
    const sc =
      unknownCount > 0 && unknownCount <= 6 && state.terms.length <= 4
        ? scenarios(plan, state, { mode: 'v17_corrected' })
        : null;
    self.postMessage({ type: 'done', main, scenarios: sc } satisfies SolverWorkerResponse);
  } catch (err) {
    self.postMessage({
      type: 'error',
      message: err instanceof Error ? err.message : 'Error inesperado en el motor.',
    } satisfies SolverWorkerResponse);
  }
};
