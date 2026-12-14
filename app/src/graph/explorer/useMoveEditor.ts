import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Course, PlannerState, ScheduleProfile } from '../../domain/types';
import type { ExplorerCourse } from '../layout';
import { PlanEditor, type FeedbackState } from './planEditor';

export type { FeedbackState };

interface UseMoveEditorOptions {
  courses: Course[];
  state: PlannerState;
  courseById: ReadonlyMap<string, ExplorerCourse>;
  editing: boolean;
  originalProfile: ScheduleProfile;
  currentProfile: ScheduleProfile;
  onManualChange: (nextProfile: ScheduleProfile, modified: boolean) => void;
}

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

  const editor = useMemo(
    () => new PlanEditor(courses, state, originalProfile, currentProfile),
    [courses, state, originalProfile, currentProfile],
  );

  useEffect(() => {
    setUndoStack([]);
    setFeedback(null);
  }, [originalProfile]);

  const applyProfile = useCallback(
    (next: ScheduleProfile) => {
      setUndoStack((stack) => [...stack, currentProfile]);
      onManualChange(next, true);
      setFeedback(editor.appliedFeedback(next));
    },
    [currentProfile, editor, onManualChange],
  );

  const proposeMove = useCallback(
    (courseId: string, term: number) => {
      const course = courseById.get(courseId);
      if (!editing || !course || course.approved || !editor.hasTerm(term)) return;
      const outcome = editor.evaluateMove(courseId, term);
      if (outcome.kind === 'apply') applyProfile(outcome.profile);
      else setFeedback(outcome.feedback);
    },
    [editing, courseById, editor, applyProfile],
  );

  const undo = useCallback(() => {
    const previous = undoStack[undoStack.length - 1];
    if (!previous) return;
    setUndoStack((stack) => stack.slice(0, -1));
    onManualChange(previous, PlanEditor.differs(originalProfile, previous));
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
    isModified: editor.isModified,
    applyProfile,
    proposeMove,
    undo,
    restoreOriginal,
  };
}
