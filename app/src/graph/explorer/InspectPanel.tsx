import type { PlannerState } from '../../domain/types';
import { statusLabel, type ExplorerCourse } from '../layout';

interface InspectPanelProps {
  course: ExplorerCourse | null;
  courseById: ReadonlyMap<string, ExplorerCourse>;
  nameById: ReadonlyMap<string, string>;
  terms: PlannerState['terms'];
  upSet: ReadonlySet<string>;
  downSet: ReadonlySet<string>;
  editing: boolean;
  moveTargetTerm: number;
  onMoveTargetChange: (term: number) => void;
  onMove: (courseId: string, term: number) => void;
  onCenter: (courseId: string) => void;
  onSelect: (courseId: string) => void;
  onClose: () => void;
}

/** Side panel with details, move controls and related courses of the selected course. */
export function InspectPanel({
  course,
  courseById,
  nameById,
  terms,
  upSet,
  downSet,
  editing,
  moveTargetTerm,
  onMoveTargetChange,
  onMove,
  onCenter,
  onSelect,
  onClose,
}: InspectPanelProps) {
  const isPlanned = course !== null && !course.approved && course.term !== undefined;

  const sections: ReadonlyArray<readonly [string, readonly string[]]> = course
    ? [
        [
          course.allReq || course.req.length < 2
            ? 'Prerrequisitos directos'
            : 'Prerrequisitos alternativos (uno de ellos)',
          course.req,
        ],
        ...(course.core?.length ? ([['Correquisitos', course.core]] as const) : []),
        ['Prerrequisitos indirectos', [...upSet].filter((a) => !course.req.includes(a))],
        ['Materias dependientes', [...downSet]],
      ]
    : [];

  return (
    <aside className="ex-inspect" hidden={!course} aria-label="Información de materia">
      {course && (
        <>
          <div className="ex-inspect-head">
            <h4>{course.name}</h4>
            <button type="button" aria-label="Cerrar información" onClick={onClose}>
              ×
            </button>
          </div>
          <p className="muted">
            {course.id} · {course.cr} CR · {statusLabel(course)} · Malla original: {course.level}.º
            {isPlanned ? ` · Plan: ${course.term}.º` : ''}
          </p>

          {isPlanned && (
            <button type="button" className="ex-link" onClick={() => onCenter(course.id)}>
              Ver en mi plan
            </button>
          )}

          {editing && isPlanned && (
            <>
              <label>
                Mover al semestre
                <select
                  aria-label="Mover al semestre"
                  value={moveTargetTerm}
                  onChange={(e) => onMoveTargetChange(Number(e.target.value))}
                >
                  {terms.map((t) => (
                    <option key={t.t} value={t.t}>
                      Semestre {t.t}
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" onClick={() => onMove(course.id, moveTargetTerm)}>
                Mover materia
              </button>
            </>
          )}

          {sections.map(([heading, ids]) => (
            <div key={heading}>
              <h5>{heading}</h5>
              {ids.length === 0 ? (
                <p className="muted">Ninguno registrado</p>
              ) : (
                ids.map((id) => {
                  const target = courseById.get(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className="ex-link"
                      disabled={!target}
                      onClick={() => onSelect(id)}
                    >
                      {(target?.name || nameById.get(id) || id) +
                        (target?.approved ? ' · Aprobada' : '')}
                    </button>
                  );
                })
              )}
            </div>
          ))}
        </>
      )}
    </aside>
  );
}
