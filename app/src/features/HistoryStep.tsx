import { useMemo, useState } from 'react';
import { normalizeText } from '../config/publication';
import { isCoursePassed, sumCredits } from '../domain/policy';
import type { Course, CourseStatus, PlannerState } from '../domain/types';

interface HistoryStepProps {
  courses: Course[];
  levels: number;
  state: PlannerState;
  storageError: string;
  hasCalculatedOnce?: boolean;
  onSetCourseStatus: (courseId: string, status: CourseStatus) => void;
  onBulkLevel: (level: number, status: CourseStatus) => void;
  onResetHistory: () => void;
  onRecalculate?: () => void;
  onContinue: () => void;
}

const STATUS_BUTTONS: Array<{ value: CourseStatus; label: string }> = [
  { value: 'pending', label: 'Sin cursar' },
  { value: 'passed', label: 'Aprobada' },
  { value: 'failed', label: 'Perdida' },
];

export function HistoryStep({
  courses,
  levels,
  state,
  storageError,
  hasCalculatedOnce = false,
  onSetCourseStatus,
  onBulkLevel,
  onResetHistory,
  onRecalculate,
  onContinue,
}: HistoryStepProps) {
  const [search, setSearch] = useState('');

  const totalCredits = useMemo(() => sumCredits(courses), [courses]);
  const verifiedCredits = useMemo(
    () => sumCredits(courses.filter((c) => state.status[c.id] === 'passed')),
    [courses, state.status],
  );
  const assumedCredits = useMemo(
    () => sumCredits(courses.filter((c) => isCoursePassed(c, state))) - verifiedCredits,
    [courses, state, verifiedCredits],
  );
  const pendingCredits = totalCredits - verifiedCredits - assumedCredits;
  const percent = totalCredits > 0 ? Math.round((100 * verifiedCredits) / totalCredits) : 0;

  const query = normalizeText(search.trim());
  const matches = (c: Course) =>
    !query || normalizeText(`${c.name} ${c.id}`).includes(query);

  const matchCount = useMemo(
    () => (query ? courses.filter(matches).length : 0),
    [query, courses],
  );

  const uncertainCount = useMemo(
    () => courses.filter((c) => state.status[c.id] === 'assumed' || state.status[c.id] === 'unknown').length,
    [courses, state.status],
  );

  const zeroCreditCourses = useMemo(() => courses.filter((c) => c.cr === 0), [courses]);

  return (
    <section id="history" className="screen-enter">
      <div className="section-title">
        <h2>¿Qué materias has cursado?</h2>
        <p>
          Marca las que aprobaste y las que perdiste, de cualquier semestre. Deja las demás como
          «Sin cursar».
        </p>
        <p>Las materias que perdiste tendrán prioridad en tu próximo semestre.</p>
      </div>

      <div aria-live="polite" className="progress-overview" id="progressOverview">
        <div className="row between">
          <strong>Créditos aprobados</strong>
          <b className="num">{percent}%</b>
        </div>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Créditos aprobados"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <i style={{ width: `${percent}%` }} />
        </div>
        <small>
          {verifiedCredits} de {totalCredits} créditos aprobados · {pendingCredits} por cursar
          {assumedCredits > 0 ? ` · ${assumedCredits} provisionales` : ''}
        </small>
      </div>

      <div className="history-tools">
        <label className="field">
          <span>Buscar materia</span>
          <input
            id="courseSearch"
            placeholder="Buscar una materia"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span className="muted" id="searchCount" role="status">
          {query ? `${matchCount} coincidencias` : ''}
        </span>
      </div>

      <p className="minor" id="historyNotice" role="status">
        {storageError ||
          (uncertainCount > 0
            ? `${uncertainCount} materias sin estado definitivo. Revisa sus estados antes de calcular.`
            : '')}
      </p>

      <div className="history-options history-main">
        <button
          id="newHistory"
          type="button"
          onClick={() => {
            if (
              window.confirm(
                '¿Marcar todas las materias como pendientes y comenzar desde primer semestre?',
              )
            ) {
              onResetHistory();
            }
          }}
        >
          Borrar selección
        </button>
      </div>

      <div className="term-grid" id="historyGrid">
        {Array.from({ length: levels }, (_, i) => {
          const level = i + 1;
          const all = courses.filter((c) => c.level === level);
          const visible = all.filter((c) => c.cr > 0 && matches(c));
          if (visible.length === 0) return null;

          const approvedInLevel = sumCredits(all.filter((c) => isCoursePassed(c, state)));
          const totalInLevel = sumCredits(all);
          const allPassed = all
            .filter((c) => c.cr > 0)
            .every((c) => state.status[c.id] === 'passed');

          return (
            <article className="term" key={level}>
              <div className="row between">
                <h3>
                  Semestre {level} <small>· {approvedInLevel}/{totalInLevel} CR</small>
                </h3>
                <button
                  type="button"
                  data-bulk={allPassed ? 'pending' : 'passed'}
                  data-level={level}
                  onClick={() => onBulkLevel(level, allPassed ? 'pending' : 'passed')}
                >
                  {allPassed ? 'Desmarcar todas' : 'Aprobar todas'}
                </button>
              </div>
              {visible.map((c) => (
                <div className="course history-course" key={c.id}>
                  <div className="course-title">
                    <strong>{c.name}</strong>
                    <span className="credits">{c.cr} créditos</span>
                  </div>
                  <div className="status-choices" role="group" aria-label={`Estado de ${c.name}`}>
                    {[
                      ...STATUS_BUTTONS,
                      ...(state.status[c.id] === 'assumed'
                        ? [{ value: 'assumed' as CourseStatus, label: 'Aprobada provisional' }]
                        : state.status[c.id] === 'unknown'
                          ? [{ value: 'unknown' as CourseStatus, label: 'Sin confirmar' }]
                          : []),
                    ].map((btn) => (
                      <button
                        key={btn.value}
                        type="button"
                        data-status-id={c.id}
                        data-status-value={btn.value}
                        aria-pressed={state.status[c.id] === btn.value}
                        onClick={() => onSetCourseStatus(c.id, btn.value)}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </article>
          );
        })}
      </div>

      {zeroCreditCourses.length > 0 && (
        <details id="milestones">
          <summary>Otros componentes de mi plan</summary>
          <div>
            {zeroCreditCourses.map((c) => (
              <label className="course-label" key={c.id}>
                <input
                  type="checkbox"
                  data-approval={c.id}
                  checked={isCoursePassed(c, state)}
                  onChange={(e) => onSetCourseStatus(c.id, e.target.checked ? 'passed' : 'pending')}
                />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
        </details>
      )}

      <div className="next-action">
        {hasCalculatedOnce && onRecalculate ? (
          <>
            <button
              className="primary"
              id="recalculateFromHistory"
              type="button"
              onClick={onRecalculate}
            >
              Recalcular plan
            </button>
            <button id="goConfigBottom" type="button" onClick={onContinue}>
              Continuar a configuración
            </button>
          </>
        ) : (
          <button className="primary" id="goConfigBottom" type="button" onClick={onContinue}>
            Continuar
          </button>
        )}
      </div>
    </section>
  );
}
