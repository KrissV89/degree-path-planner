import { formatCop, formatNum } from '../../config/publication';
import { hasCleanRecord } from '../../domain/policy';
import type { Course, PlannerState, ProgramPlan, ScheduleProfile } from '../../domain/types';
import { unusedCredits } from './planText';

interface ResultHeadProps {
  title: string;
  planId: string;
  plan: ProgramPlan;
  courses: Course[];
  state: PlannerState;
  profile: ScheduleProfile;
  complete: boolean;
  nodes: number;
}

export function ResultHead({ title, planId, plan, courses, state, profile, complete, nodes }: ResultHeadProps) {
  const uncertainCount = courses.filter((c) => ['assumed', 'unknown'].includes(state.status[c.id])).length;
  return (
    <div id="resultSummary">
        <div className="result-head">
          <h2>{title}</h2>
          <div className="result-price">{formatCop(profile.cost)}</div>
          <p className="minor">Costo adicional estimado · no incluye matrícula ordinaria</p>
          <div className="result-facts">
            <span>
              <b>{profile.extra}</b>extracréditos
            </span>
            <span>
              <b>{unusedCredits(state, profile)}</b>créditos sin usar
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

          {!complete && (
            <p className="notice warn">
              La búsqueda fue parcial ({formatNum(nodes)} nodos). No se ha demostrado que sea
              el mínimo.
            </p>
          )}

          {profile.authorizationRequired && (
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
  );
}
