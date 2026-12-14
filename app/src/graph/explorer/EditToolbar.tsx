import type { ScheduleProfile } from '../../domain/types';
import type { FeedbackState } from './useMoveEditor';

interface EditToolbarProps {
  editing: boolean;
  canUndo: boolean;
  isModified: boolean;
  summary: string;
  feedback: FeedbackState | null;
  onToggleEditing: () => void;
  onUndo: () => void;
  onRestore: () => void;
  onApply: (profile: ScheduleProfile) => void;
  onDismiss: () => void;
}

export function EditToolbar({
  editing,
  canUndo,
  isModified,
  summary,
  feedback,
  onToggleEditing,
  onUndo,
  onRestore,
  onApply,
  onDismiss,
}: EditToolbarProps) {
  return (
    <>
      <div className="ex-editbar">
        <button type="button" className="ex-edit" aria-pressed={editing} onClick={onToggleEditing}>
          {editing ? 'Terminar edición' : 'Editar mi plan'}
        </button>
        <button type="button" className="ex-undo" hidden={!editing || !canUndo} onClick={onUndo}>
          Deshacer
        </button>
        <button type="button" className="ex-reset" hidden={!isModified} onClick={onRestore}>
          Restaurar plan original
        </button>
        <span className="ex-edit-summary">{isModified ? summary : ''}</span>
      </div>

      <p className="ex-edit-help" hidden={!editing}>
        Arrastra una materia a otro semestre o selecciónala para moverla. Te avisaremos si el cambio no es posible o aumenta el costo.
      </p>

      {feedback && (
        <div className={`ex-feedback ${feedback.kind}`} role="status" aria-live="polite">
          <span>{feedback.message}</span>
          {feedback.pendingProfile && (
            <>
              <button type="button" onClick={() => onApply(feedback.pendingProfile!)}>
                Aplicar cambio
              </button>
              <button type="button" onClick={onDismiss}>
                Cancelar
              </button>
            </>
          )}
        </div>
      )}
    </>
  );
}
