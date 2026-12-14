import { formatNum } from '../../config/publication';
import type { ProgramPlan } from '../../domain/types';

interface BusyViewProps {
  nodes: number;
  onCancel: () => void;
}

export function BusyView({ nodes, onCancel }: BusyViewProps) {
  return (
    <section id="results" className="screen-enter">
      <div id="resultSummary">
        <div className="busy-indicator" aria-hidden="true" />
        <h2>Buscando tu plan…</h2>
        <p role="status">Comparando distribuciones de materias ({formatNum(nodes)} nodos explorados).</p>
        <button id="cancel" type="button" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </section>
  );
}

export function IdleView({ onRun }: { onRun: () => void }) {
  return (
    <section id="results" className="screen-enter">
      <div id="resultSummary">
        <h2>Resultado</h2>
        <p className="muted">Ejecuta el optimizador con el historial y las restricciones actuales.</p>
        <button className="primary" id="runInitial" type="button" onClick={onRun}>
          Optimizar ahora
        </button>
      </div>
    </section>
  );
}

interface NoPlanViewProps {
  plan: ProgramPlan;
  status: string;
  errors: string[];
  onEditConfig: () => void;
}

export function NoPlanView({ plan, status, errors, onEditConfig }: NoPlanViewProps) {
  const title = plan.blocked
    ? 'Este plan aún no está disponible'
    : status === 'incomplete_unproven'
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
          {errors.length > 0 && (
            <details>
              <summary>Ver motivo</summary>
              <p>{errors.join(' ')}</p>
            </details>
          )}
        </div>
      </div>
    </section>
  );
}
