import { formatCop } from '../../config/publication';
import { evaluateManualPlan } from '../../domain/manualPlan';
import type { Course, PlannerState, ScheduleProfile } from '../../domain/types';

export interface FeedbackState {
  message: string;
  kind: 'info' | 'warn' | 'bad';
  pendingProfile?: ScheduleProfile;
}

export type MoveOutcome =
  | { kind: 'feedback'; feedback: FeedbackState }
  | { kind: 'apply'; profile: ScheduleProfile };

export class PlanEditor {
  constructor(
    private readonly courses: Course[],
    private readonly state: PlannerState,
    private readonly original: ScheduleProfile,
    private readonly current: ScheduleProfile,
  ) {}

  static differs(original: ScheduleProfile, profile: ScheduleProfile): boolean {
    return Object.keys(original.assign).some((id) => profile.assign[id] !== original.assign[id]);
  }

  get isModified(): boolean {
    return PlanEditor.differs(this.original, this.current);
  }

  hasTerm(term: number): boolean {
    return this.state.terms.some((t) => t.t === term);
  }

  evaluateMove(courseId: string, term: number): MoveOutcome {
    if (this.current.assign[courseId] === term) {
      return { kind: 'feedback', feedback: { kind: 'info', message: 'La materia ya está en ese semestre.' } };
    }
    const validation = evaluateManualPlan(this.courses, this.state, {
      ...this.current.assign,
      [courseId]: term,
    });
    if (validation.errors.length > 0) {
      return {
        kind: 'feedback',
        feedback: { kind: 'bad', message: `No se puede mover. ${validation.errors.join(' ')}` },
      };
    }
    const next = validation.profile;
    if (next.extra > this.current.extra || next.cost > this.current.cost) {
      return {
        kind: 'feedback',
        feedback: { kind: 'warn', pendingProfile: next, message: this.confirmationMessage(next) },
      };
    }
    return { kind: 'apply', profile: next };
  }

  appliedFeedback(next: ScheduleProfile): FeedbackState {
    const extraMore = next.extra - this.original.extra;
    const costMore = next.cost - this.original.cost;
    if (extraMore <= 0 && costMore <= 0) return { kind: 'info', message: 'Cambio aplicado.' };
    const extraNote = extraMore > 0 ? `Tienes ${extraMore} extracrédito(s) más que en el plan original. ` : '';
    const costNote = costMore > 0 ? `Pagarías ${formatCop(costMore)} más.` : '';
    return { kind: 'warn', message: `Cambio aplicado. ${extraNote}${costNote}` };
  }

  private confirmationMessage(next: ScheduleProfile): string {
    const extraNote =
      next.extra > this.current.extra ? `añade ${next.extra - this.current.extra} extracrédito(s). ` : '';
    const sign = next.cost >= this.current.cost ? '+' : '−';
    const delta = formatCop(Math.abs(next.cost - this.current.cost));
    return `Este cambio ${extraNote}Costo adicional del plan: ${formatCop(next.cost)} (${sign}${delta}). Ya no conserva necesariamente el mínimo original.`;
  }
}
