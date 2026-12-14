import { useEffect, useState } from 'react';
import { formatCop, formatNum } from '../config/publication';
import { hasCleanRecord, sum } from '../domain/policy';
import type { Course, PlannerState, ProgramPlan, ScheduleProfile } from '../domain/types';
import { CurriculumExplorer } from '../graph/CurriculumExplorer';
import type { SolverOutput } from '../solver/useSolverWorker';

interface ResultsStepProps {
  planId: string;
  plan: ProgramPlan;
  courses: Course[];
  state: PlannerState;
  busy: boolean;
  nodes: number;
  output: SolverOutput | null;
  chosenIndex: number;
  onSelectAlternative: (index: number) => void;
  onCancelSolve: () => void;
  onRunSolve: () => void;
  onEditConfig: () => void;
}

export function ResultsStep({
  planId,
  plan,
  courses,
  state,
  busy,
  nodes,
  output,
  chosenIndex,
  onSelectAlternative,
  onCancelSolve,
  onRunSolve,
  onEditConfig,
}: ResultsStepProps) {
  const main = output?.main;
  const baseProfile = main ? main.profiles[chosenIndex] ?? main.profiles[0] ?? null : null;

  const [manualProfile, setManualProfile] = useState<ScheduleProfile | null>(null);
  const [isModified, setIsModified] = useState(false);
  const [visibleCount, setVisibleCount] = useState(30);

  useEffect(() => {
    setManualProfile(null);
    setIsModified(false);
    setVisibleCount(30);
  }, [baseProfile]);

  const activeProfile = manualProfile ?? baseProfile;
  const unusedCredits = (p: ScheduleProfile) =>
    sum(state.terms.map((t, i) => Math.max(0, t.cover - p.loads[i])));

  const copyPlanText = () => {
    if (!activeProfile) return;
    const header = `${
      isModified ? 'Plan personalizado (modificado manualmente)' : 'Plan de grado'
    } · ${activeProfile.extra} extracréditos · ${formatCop(activeProfile.cost)} · ${unusedCredits(
      activeProfile,
    )} créditos sin usar`;
    const body = state.terms
      .map((t, i) => {
        const list = courses
          .filter((c) => activeProfile.assign[c.id] === t.t)
          .map((c) => `- ${c.name} (${c.cr} CR)`)
          .join('\n');
        return `Semestre ${t.t}: ${activeProfile.loads[i]} CR (+${activeProfile.extras[i]} extra, ${Math.max(
          0,
          t.cover - activeProfile.loads[i],
        )} sin usar), ${formatCop(activeProfile.extras[i] * t.price)}\n${list}`;
      })
      .join('\n\n');
    const footer = `\n\nPreferencias juntas: ${activeProfile.pair.met}/${activeProfile.pair.active} (${activeProfile.pair.weight}/${activeProfile.pair.total} puntos).`;
    const text = `${header}\n${body}${footer}`;
    if (navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => window.prompt('Copia el plan:', text));
    } else {
      window.prompt('Copia el plan:', text);
    }
  };

  if (busy) {
    return (
      <section id="results" className="screen-enter">
        <div id="resultSummary">
          <div className="busy-indicator" aria-hidden="true" />
          <h2>Buscando tu plan…</h2>
          <p role="status">
            Comparando distribuciones de materias ({formatNum(nodes)} nodos explorados).
          </p>
          <button id="cancel" type="button" onClick={onCancelSolve}>
            Cancelar
          </button>
        </div>
      </section>
    );
  }

  if (!output || !main) {
    return (
      <section id="results" className="screen-enter">
        <div id="resultSummary">
          <h2>Resultado</h2>
          <p className="muted">Ejecuta el optimizador con el historial y las restricciones actuales.</p>
          <button className="primary" id="runInitial" type="button" onClick={onRunSolve}>
            Optimizar ahora
          </button>
        </div>
      </section>
    );
  }

  if (!activeProfile) {
    const title = plan.blocked
      ? 'Este plan aún no está disponible'
      : main.status === 'incomplete_unproven'
        ? 'No pudimos completar la búsqueda'
        : 'No encontramos un plan con estas condiciones';

    return (
      <section id="results" className="screen-enter">
        <div id="resultSummary">
          <div className="result-head">
            <h2>{title}</h2>
            <p>Revisa las materias pendientes y el semestre de graduación.</p>
            <button className="primary" type="button" onClick={onEditConfig}>
              Cambiar mi objetivo
            </button>
            {main.errors.length > 0 && (
              <details>
                <summary>Ver motivo</summary>
                <p>{main.errors.join(' ')}</p>
              </details>
            )}
          </div>
        </div>
      </section>
    );
  }

  const uncertainCount = courses.filter((c) =>
    ['assumed', 'unknown'].includes(state.status[c.id]),
  ).length;
  const chartCap = Math.max(
    1,
    ...state.terms.map((t) => t.max),
    ...state.terms.map((t) => t.cover),
    ...activeProfile.loads,
  );

  const title = isModified
    ? 'Tu plan personalizado'
    : main.complete
      ? chosenIndex === 0
        ? 'Tu plan estimado con menos extracréditos'
        : 'Tu plan seleccionado'
      : 'Mejor plan encontrado';

  return (
    <section id="results" className="screen-enter">
      <div id="resultSummary">
        <div className="result-head">
          <h2>{title}</h2>
          <div className="result-price">{formatCop(activeProfile.cost)}</div>
          <p className="minor">Costo adicional estimado · no incluye matrícula ordinaria</p>
          <div className="result-facts">
            <span>
              <b>{activeProfile.extra}</b>extracréditos
            </span>
            <span>
              <b>{unusedCredits(activeProfile)}</b>créditos sin usar
            </span>
            <span>
              <b>{state.terms[state.terms.length - 1].t}.º</b>semestre objetivo
            </span>
          </div>
          <p id="resultParamsSummary" className="minor" style={{ marginTop: '8px' }}>
            Semestre inicial: {state.terms[0].t}.º · Objetivo:{' '}
            {state.terms[state.terms.length - 1].t}.º · Matrícula:{' '}
            {state.terms.every((t) => t.cover === state.terms[0].cover)
              ? `${state.terms[0].cover} cr/sem`
              : 'Varía por semestre'}{' '}
            · Parejas juntas: {state.pairs.length}
          </p>

          {hasCleanRecord(planId, plan, state) && (
            <p id="cleanRecordNotice" className="notice">
              No marcaste materias perdidas. Si vas al día, tu plan natural es seguir la malla
              semestre a semestre; esta herramienta sirve sobre todo para graduarte antes o simular
              créditos extra. Si perdiste alguna materia, vuelve al historial y márcala para que el
              plan la tenga en cuenta.
            </p>
          )}

          {!main.complete && (
            <p className="notice warn">
              La búsqueda fue parcial ({formatNum(main.nodes)} nodos). No se ha demostrado que sea
              el mínimo.
            </p>
          )}

          {activeProfile.authorizationRequired && (
            <p className="notice warn">
              Este plan incluye créditos adicionales o excepciones de simulación que requieren
              autorización académica según el Reglamento de Estudiantes (arts. 51–52).
            </p>
          )}

          <p className="result-disclaimer">
            Esta es una simulación. Confirma con tu coordinación las materias disponibles y los
            permisos para cursar créditos adicionales.
          </p>

          {(uncertainCount > 0 || planId !== 'datos') && (
            <details>
              <summary>Condiciones de esta estimación</summary>
              <p>
                {uncertainCount > 0
                  ? `Resultado condicionado a ${uncertainCount} materias sin estado definitivo. `
                  : ''}
                {planId !== 'datos'
                  ? 'Plan de referencia: confirma la malla, los prerrequisitos y la cohorte con tu programa antes de usar el resultado para matricular.'
                  : ''}
              </p>
            </details>
          )}
        </div>
      </div>

      <div id="resultBody">
        <div className="panel load-panel">
          <div className="row between">
            <div>
              <h2>Créditos por semestre</h2>
            </div>
            <strong>{formatCop(activeProfile.cost)} adicionales</strong>
          </div>
          <div className="legend">
            <span>
              <i className="included" />
              Incluidos
            </span>
            <span>
              <i className="extra-key" />
              Extracréditos
            </span>
            <span>
              <i className="unused-key" />
              Sin usar
            </span>
          </div>
          <div className="load-chart">
            {state.terms.map((t, i) => {
              const included = Math.min(activeProfile.loads[i], t.cover);
              const unused = Math.max(0, t.cover - activeProfile.loads[i]);
              const extra = activeProfile.extras[i];
              return (
                <div className="load-row" key={t.t}>
                  <b>S{t.t}</b>
                  <div
                    className="load-track"
                    role="img"
                    aria-label={`Semestre ${t.t}: ${included} incluidos, ${extra} adicionales, ${unused} sin usar`}
                  >
                    <i className="included" style={{ width: `${(included / chartCap) * 100}%` }} />
                    <i className="extra-key" style={{ width: `${(extra / chartCap) * 100}%` }} />
                    <i className="unused-key" style={{ width: `${(unused / chartCap) * 100}%` }} />
                  </div>
                  <span className="load-total">
                    {activeProfile.loads[i]} CR <small>+{extra}</small>
                  </span>
                  <span className="load-cost">{formatCop(extra * t.price)}</span>
                </div>
              );
            })}
          </div>
        </div>

        <CurriculumExplorer
          courses={courses}
          state={state}
          originalProfile={baseProfile!}
          currentProfile={activeProfile}
          onManualChange={(next, mod) => {
            setManualProfile(mod ? next : null);
            setIsModified(mod);
          }}
        />

        <div className="result-block">
          <h3>Materias por semestre</h3>
          {state.terms.map((t, i) => {
            const list = courses
              .filter((c) => c.cr > 0 && activeProfile.assign[c.id] === t.t)
              .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
            return (
              <details key={t.t} open={i === 0}>
                <summary>
                  Semestre {t.t} · {activeProfile.loads[i]} créditos
                  {activeProfile.extras[i] ? ` · +${activeProfile.extras[i]} extra` : ''}
                </summary>
                {list.length > 0 ? (
                  list.map((c) => (
                    <div className="plan-course" key={c.id}>
                      <span>
                        {c.name}
                        {c.level !== t.t ? ` · Malla ${c.level}.º` : ''}
                        {state.status[c.id] === 'failed' ? ' · Repetición' : ''}
                      </span>
                      <b>{c.cr} CR</b>
                    </div>
                  ))
                ) : (
                  <p>Sin materias.</p>
                )}
              </details>
            );
          })}
        </div>

        <details className="result-block">
          <summary>Ver otros planes</summary>
          <div className="simple-alternatives">
            {main.profiles.slice(0, visibleCount).map((q, i) => (
              <div className="alt-row" key={q.loads.join('/')}>
                <span>
                  <b>{i === 0 ? 'Primera opción' : `Opción ${i + 1}`}</b>
                  <br />
                  <small>
                    {q.extra} extracréditos · {formatCop(q.cost)} · {q.loads.join(' / ')} créditos
                  </small>
                </span>
                <button
                  type="button"
                  data-pick={i}
                  disabled={i === chosenIndex}
                  onClick={() => onSelectAlternative(i)}
                >
                  {i === chosenIndex ? 'Elegida' : 'Ver'}
                </button>
              </div>
            ))}
            {main.profiles.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 30)}
              >
                Mostrar más opciones ({main.profiles.length - visibleCount} restantes)
              </button>
            )}
          </div>
        </details>

        <div className="result-actions">
          <button
            className="primary"
            id="recalculateResults"
            type="button"
            disabled={busy}
            onClick={onRunSolve}
          >
            Recalcular plan
          </button>
          <button id="editResult" type="button" onClick={onEditConfig}>
            Cambiar objetivo
          </button>
          <button id="copySimple" type="button" onClick={copyPlanText}>
            Copiar plan
          </button>
          <button id="printSimple" type="button" onClick={() => window.print()}>
            Imprimir
          </button>
        </div>
      </div>
    </section>
  );
}
