import { formatCop } from '../../config/publication';
import { sum } from '../../domain/policy';
import type { Course, PlannerState, ScheduleProfile } from '../../domain/types';

export function unusedCredits(state: PlannerState, profile: ScheduleProfile): number {
  return sum(state.terms.map((t, i) => Math.max(0, t.cover - profile.loads[i])));
}

export function buildPlanText(
  courses: Course[],
  state: PlannerState,
  profile: ScheduleProfile,
  isModified: boolean,
): string {
  const NL = String.fromCharCode(10);
  const title = isModified ? 'Plan personalizado (modificado manualmente)' : 'Plan de grado';
  const header = `${title} · ${profile.extra} extracréditos · ${formatCop(profile.cost)} · ${unusedCredits(state, profile)} créditos sin usar`;
  const body = state.terms
    .map((t, i) => {
      const list = courses
        .filter((c) => profile.assign[c.id] === t.t)
        .map((c) => `- ${c.name} (${c.cr} CR)`)
        .join(NL);
      const unused = Math.max(0, t.cover - profile.loads[i]);
      return `Semestre ${t.t}: ${profile.loads[i]} CR (+${profile.extras[i]} extra, ${unused} sin usar), ${formatCop(profile.extras[i] * t.price)}${NL}${list}`;
    })
    .join(NL + NL);
  const footer = `${NL}${NL}Preferencias juntas: ${profile.pair.met}/${profile.pair.active} (${profile.pair.weight}/${profile.pair.total} puntos).`;
  return `${header}${NL}${body}${footer}`;
}

export function copyToClipboard(text: string): void {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => window.prompt('Copia el plan:', text));
  } else {
    window.prompt('Copia el plan:', text);
  }
}
