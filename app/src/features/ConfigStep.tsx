import { useEffect, useState } from 'react';
import type { Course, PlannerState, ProfessionalPolicy } from '../domain/types';

interface ConfigStepProps {
  levels: number;
  courses: Course[];
  state: PlannerState;
  hasCalculatedOnce?: boolean;
  onChangeEndSemester: (end: number) => void;
  onChangeUniformCover: (cover: number) => void;
  onUpdateState: (updater: (prev: PlannerState) => PlannerState) => void;
  onResetConfig: () => void;
  onRecalculate?: () => void;
  onContinue: () => void;
}

export function ConfigStep({
  levels,
  courses,
  state,
  hasCalculatedOnce = false,
  onChangeEndSemester,
  onChangeUniformCover,
  onUpdateState,
  onResetConfig,
  onRecalculate,
  onContinue,
}: ConfigStepProps) {
  const first = state.terms[0].t;
  const last = state.terms[state.terms.length - 1].t;
  const maxEnd = Math.max(levels + 2, first);
  const endOptions = Array.from({ length: maxEnd - first + 1 }, (_, i) => first + i);

  const uniformCover = state.terms.every((t) => t.cover === state.terms[0].cover);
  const [coverInput, setCoverInput] = useState(
    uniformCover ? String(state.terms[0].cover) : '',
  );

  useEffect(() => {
    const isUniform = state.terms.every((t) => t.cover === state.terms[0].cover);
    setCoverInput(isUniform ? String(state.terms[0].cover) : '');
  }, [state.terms]);

  const commitCover = (raw: string) => {
    const v = Number(raw);
    if (!raw || !Number.isSafeInteger(v) || v < 0 || v > 100) {
      setCoverInput(uniformCover ? String(state.terms[0].cover) : '');
      return;
    }
    const minMax = Math.min(...state.terms.map((t) => t.max));
    if (v > minMax) {
      window.alert(
        `El valor supera el máximo que admite esta simulación (${minMax} créditos).`,
      );
      setCoverInput(uniformCover ? String(state.terms[0].cover) : '');
      return;
    }
    onChangeUniformCover(v);
  };

  return (
    <section id="config" className="screen-enter">
      <div className="section-title">
        <h2>¿En qué semestre quieres terminar?</h2>
        <p>Por ejemplo, si quieres terminar tu carrera en octavo, elige 8.º semestre.</p>
      </div>

      <div className="basic-settings">
        <div className="fields">
          <label className="field" htmlFor="end">
            <span>Semestre objetivo</span>
            <select
              id="end"
              value={last}
              onChange={(e) => onChangeEndSemester(Number(e.target.value))}
            >
              {endOptions.map((n) => (
                <option key={n} value={n}>
                  {n}.º semestre
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div id="creditOptional" className="credit-main">
        <h3>¿Cuántos créditos incluye tu matrícula?</h3>
        <p>
          Son los créditos que puedes tomar sin pagar de más. Te mostramos un valor de referencia
          para tu carrera; si tu matrícula incluye otra cantidad, cámbiala aquí.
        </p>
        <label className="field" htmlFor="quickCover">
          <span>Créditos incluidos por semestre</span>
          <input
            id="quickCover"
            type="number"
            min={0}
            max={100}
            step={1}
            placeholder={uniformCover ? undefined : 'Varían por semestre'}
            value={coverInput}
            onChange={(e) => {
              const raw = e.target.value;
              setCoverInput(raw);
              if (raw === '') return;
              const v = Number(raw);
              const minMax = Math.min(...state.terms.map((t) => t.max));
              if (Number.isSafeInteger(v) && v >= 0 && v <= 100 && v <= minMax) {
                onChangeUniformCover(v);
              }
            }}
            onBlur={(e) => commitCover(e.target.value)}
          />
        </label>
      </div>

      <details>
        <summary>Ajustes avanzados de simulación (opcional)</summary>
        <div className="fields">
          <label className="field">
            <span>Rango curricular por periodo</span>
            <select
              value={state.span}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, span: Number(e.target.value) }))
              }
            >
              {Array.from({ length: levels }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 3 ? '(máximo 3 niveles consecutivos)' : 'niveles'}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>Electivas profesionales</span>
            <select
              value={state.professional}
              onChange={(e) =>
                onUpdateState((prev) => ({
                  ...prev,
                  professional: e.target.value as ProfessionalPolicy,
                }))
              }
            >
              <option value="prefer">Evitar adelantar (preferencia)</option>
              <option value="forbid">No adelantar (obligatorio)</option>
              <option value="any">Sin preferencia</option>
            </select>
          </label>
        </div>

        <label className="check">
          <input
            type="checkbox"
            checked={state.priority}
            onChange={(e) =>
              onUpdateState((prev) => ({ ...prev, priority: e.target.checked }))
            }
          />
          <span>Priorizar materias reprobadas y atrasadas (regla conservadora del art. 51).</span>
        </label>

        <label className="check">
          <input
            type="checkbox"
            checked={Boolean(state.enforceWindow)}
            onChange={(e) =>
              onUpdateState((prev) => ({ ...prev, enforceWindow: e.target.checked }))
            }
          />
          <span>
            Restringir distancia al semestre real ({state.lag} atrás / {state.advance} adelante).
          </span>
        </label>

        {state.plan === 'datos' && (
          <label className="check">
            <input
              type="checkbox"
              checked={state.project}
              onChange={(e) =>
                onUpdateState((prev) => ({ ...prev, project: e.target.checked }))
              }
            />
            <span>Reservar Proyecto de grado para su semestre curricular (Ciencia de Datos).</span>
          </label>
        )}

        <div className="notice">
          Los cupos incluidos y máximos son parámetros de simulación. Los créditos adicionales
          pueden requerir autorización académica según el Reglamento de Estudiantes (arts. 51, 52 y
          65–68).
        </div>

        <div className="term-grid">
          {state.terms.map((t) => (
            <div className="term" key={t.t}>
              <h3>Semestre {t.t}</h3>
              <div className="fields">
                <label className="field">
                  <span>Incluidos</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={t.cover}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isSafeInteger(val) || val < 0 || val > 100) return;
                      onUpdateState((prev) => ({
                        ...prev,
                        terms: prev.terms.map((x) => (x.t === t.t ? { ...x, cover: val } : x)),
                      }));
                    }}
                  />
                </label>
                <label className="field">
                  <span>Máximo</span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={t.max}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isSafeInteger(val) || val < 0 || val > 100) return;
                      onUpdateState((prev) => ({
                        ...prev,
                        terms: prev.terms.map((x) => (x.t === t.t ? { ...x, max: val } : x)),
                      }));
                    }}
                  />
                </label>
                <label className="field">
                  <span>Precio extracrédito (COP)</span>
                  <input
                    type="number"
                    min={0}
                    max={100_000_000}
                    value={t.price}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (!Number.isSafeInteger(val) || val < 0 || val > 100_000_000) return;
                      onUpdateState((prev) => ({
                        ...prev,
                        terms: prev.terms.map((x) => (x.t === t.t ? { ...x, price: val } : x)),
                      }));
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>

        {courses.some((c) => state.status[c.id] !== 'passed') && (
          <details>
            <summary>Fijar materias a un semestre (opcional)</summary>
            {courses
              .filter((c) => state.status[c.id] !== 'passed' && c.cr > 0)
              .map((c) => (
                <div className="plan-course" key={c.id}>
                  <span>
                    {c.name} <small>({c.cr} CR · S{c.level})</small>
                  </span>
                  <select
                    aria-label={`Fijar ${c.name}`}
                    value={state.pins[c.id] || 0}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      onUpdateState((prev) => {
                        const pins = { ...prev.pins };
                        if (v > 0) pins[c.id] = v;
                        else delete pins[c.id];
                        return { ...prev, pins };
                      });
                    }}
                  >
                    <option value={0}>Automático</option>
                    {state.terms.map((t) => (
                      <option key={t.t} value={t.t}>
                        Semestre {t.t}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
          </details>
        )}

        <button type="button" onClick={onResetConfig}>
          Restaurar configuración inicial
        </button>
      </details>

      <div className="next-action">
        {hasCalculatedOnce && onRecalculate ? (
          <>
            <button
              className="primary"
              id="recalculateFromConfig"
              type="button"
              onClick={onRecalculate}
            >
              Recalcular plan
            </button>
            <button id="toPairs" type="button" onClick={onContinue}>
              Editar preferencias de materias
            </button>
          </>
        ) : (
          <button className="primary" id="toPairs" type="button" onClick={onContinue}>
            Continuar
          </button>
        )}
      </div>
    </section>
  );
}
