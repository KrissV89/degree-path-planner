import { formatCop } from '../../config/publication';
import type { PlannerState, ScheduleProfile } from '../../domain/types';

interface LoadChartProps {
  state: PlannerState;
  profile: ScheduleProfile;
}

export function LoadChart({ state, profile }: LoadChartProps) {
  const chartCap = Math.max(
    1,
    ...state.terms.map((t) => t.max),
    ...state.terms.map((t) => t.cover),
    ...profile.loads,
  );
  return (
        <div className="panel load-panel">
          <div className="row between">
            <div>
              <h2>Créditos por semestre</h2>
            </div>
            <strong>{formatCop(profile.cost)} adicionales</strong>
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
              const included = Math.min(profile.loads[i], t.cover);
              const unused = Math.max(0, t.cover - profile.loads[i]);
              const extra = profile.extras[i];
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
                    {profile.loads[i]} CR <small>+{extra}</small>
                  </span>
                  <span className="load-cost">{formatCop(extra * t.price)}</span>
                </div>
              );
            })}
          </div>
        </div>
  );
}
