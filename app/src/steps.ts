export type StepId =
  | 'welcome'
  | 'program'
  | 'semester'
  | 'history'
  | 'config'
  | 'preferences'
  | 'donation'
  | 'results';

export const STEPS_ORDER: readonly StepId[] = [
  'program',
  'semester',
  'history',
  'config',
  'preferences',
  'donation',
  'results',
];

export function previousStep(screen: StepId): StepId {
  if (screen === 'results' || screen === 'donation') return 'preferences';
  const index = STEPS_ORDER.indexOf(screen);
  return index > 0 ? STEPS_ORDER[index - 1] : 'welcome';
}
