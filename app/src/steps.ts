export type StepId =
  | 'welcome'
  | 'program'
  | 'semester'
  | 'history'
  | 'config'
  | 'preferences'
  | 'donation'
  | 'results';

/** The seven numbered steps of the journey, in order ("welcome" is outside it). */
export const STEPS_ORDER: readonly StepId[] = [
  'program',
  'semester',
  'history',
  'config',
  'preferences',
  'donation',
  'results',
];

/** Screen the "Atrás" button leads to. Results and donation both go back to preferences. */
export function previousStep(screen: StepId): StepId {
  if (screen === 'results' || screen === 'donation') return 'preferences';
  const index = STEPS_ORDER.indexOf(screen);
  return index > 0 ? STEPS_ORDER[index - 1] : 'welcome';
}
