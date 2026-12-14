import type { PlannerState, PolicyMode, ProgramPlan, SolveOptions, SolveResult } from '../types';
import { FirstFeasibleSearch } from './fallback';
import { prepare } from './model';
import { sortProfiles } from './profile';
import { Search } from './search';

export const DEFAULT_MAX_NODES = 2_000_000;

function settle(result: SolveResult): void {
  if (!result.complete) {
    result.status = result.profiles.length > 0 ? 'feasible_unproven' : 'incomplete_unproven';
    result.errors.push(
      'Búsqueda interrumpida por límite de cálculo. Los resultados encontrados no certifican optimalidad.',
    );
  } else if (result.count === 0) {
    result.status = 'infeasible_under_model';
    result.errors.push(
      'No existe una distribución completa que satisfaga todos los límites, prerrequisitos y asignaciones fijas.',
    );
  } else {
    result.status = 'optimal';
  }
}

export function solve(
  plan: ProgramPlan,
  s: PlannerState,
  options: SolveOptions = {},
): SolveResult {
  const mode: PolicyMode = options.mode ?? 'v17_corrected';
  const prepared = prepare(plan, s, mode);
  if (!prepared.ready) return prepared.result;

  const { model, result } = prepared;
  const search = new Search(model, result, options.maxNodes ?? DEFAULT_MAX_NODES, options.onProgress);
  search.run();

  if (mode === 'v17_corrected' && !result.complete && search.profiles.size === 0) {
    new FirstFeasibleSearch(model, result, search.profiles).run();
  }

  result.profiles = sortProfiles(search.profiles.values());
  settle(result);
  options.onProgress?.(result.nodes);
  return result;
}
