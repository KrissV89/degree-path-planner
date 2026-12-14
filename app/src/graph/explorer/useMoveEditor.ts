import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatCop } from '../../config/publication';
import { evaluateManualPlan } from '../../domain/manualPlan';
import type { Course, PlannerState, ScheduleProfile } from '../../domain/types';
import type { ExplorerCourse } from '../layout';

export interface FeedbackState {
  message: string;
  kind: 'info' | 'warn' | 'bad';
  pendingProfile?: ScheduleProfile;
}

interface UseMoveEditorOptions {
  courses: Course[];
  state: PlannerState;
  courseById: ReadonlyMap<string, ExplorerCourse>;
  editing: boolean;
  originalProfile: ScheduleProfile;
  currentProfile: ScheduleProfile;
  onManualChange: (nextProfile: ScheduleProfile, modified: boolean) => void;
}

/** Manual plan edits: validates moves, keeps the undo stack and the messages shown to the student. */
export function useMoveEditor({
  courses,
  state,
  courseById,
  editing,
  originalProfile,
  currentProfile,
  onManualChange,
}: UseMoveEditorOptions) {
  const [undoStack, setUndoStack] = useState<ScheduleProfile[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);

  const isModified = useMemo(
    () =>
      Object.keys(originalProfile.assign).some(
        (id) => currentProfile.assign[id] !== originalProfile.assign[id],
      ),
    [originalProfile, currentProfile],
  );

  // Reset the edit history when the underlying solver baseline changes.
  useEffect(() => {
    setUndoStack([]);
    setFeedback(null);
  }, [originalProfile]);

  const applyProfile = useCallback(
    (next: ScheduleProfile) => {
      setUndoStack((prev) => [...prev, currentProfile]);
      onManualChange(next, true);
      const worse = next.extra > originalProfile.extra || next.cost > originalProfile.cost;
      setFeedback({
        kind: worse ? 'warn' : 'info',
        message: worse
          ? `Cambio aplicado. ${
              next.extra > originalProfile.extra
                ? `Tienes ${next.extra - originalProfile.extra} extracrédito(s) más que en el plan original. `
                : ''
            }${
              next.cost > originalProfile.cost
                ? `Pagarías ${formatCop(next.cost - originalProfile.cost)} más.`
                : ''
            }`
          : 'Cambio aplicado.',
      });
    },
    [currentProfile, originalProfile, onManualChange],
  );

  const proposeMove = useCallback(
    (courseId: string, targetTerm: number) => {
      const course = courseById.get(courseId);
      if (!editing || !course || course.approved || !state.terms.some((t) => t.t === targetTerm)) {
        return;
      }
      if (currentProfile.assign[courseId] === targetTerm) {
        setFeedback({ kind: 'info', message: 'La materia ya está en ese semestre.' });
        return;
      }
      const validation = evaluateManualPlan(courses, state, {
        ...currentProfile.assign,
        [courseId]: targetTerm,
      });
      if (validation.errors.length > 0) {
        setFeedback({
          kind: 'bad',
          message: `No se puede mover. ${validation.errors.join(' ')}`,
        });
        return;
      }
      const p = validation.profile;
      if (p.extra > currentProfile.extra || p.cost > currentProfile.cost) {
        setFeedback({
          kind: 'warn',
          pendingProfile: p,
          message: `Este cambio ${
            p.extra > currentProfile.extra
              ? `añade ${p.extra - currentProfile.extra} extracrédito(s). `
              : ''
          }Costo adicional del plan: ${formatCop(p.cost)} (${
            p.cost >= currentProfile.cost ? '+' : '−'
          }${formatCop(Math.abs(p.cost - currentProfile.cost))}). Ya no conserva necesariamente el mínimo original.`,
        });
        return;
      }
      applyProfile(p);
    },
    [editing, courseById, state, currentProfile, courses, applyProfile],
  );

  const undo = useCallback(() => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    const changed = Object.keys(originalProfile.assign).some(
      (id) => prev.assign[id] !== originalProfile.assign[id],
    );
    onManualChange(prev, changed);
    setFeedback({ kind: 'info', message: 'Último cambio deshecho.' });
  }, [undoStack, originalProfile, onManualChange]);

  const restoreOriginal = useCallback(() => {
    setUndoStack([]);
    onManualChange(originalProfile, false);
    setFeedback({ kind: 'info', message: 'Plan original restaurado.' });
  }, [originalProfile, onManualChange]);

  return {
    undoStack,
    feedback,
    setFeedback,
    isModified,
    applyProfile,
    proposeMove,
    undo,
    restoreOriginal,
  };
}
