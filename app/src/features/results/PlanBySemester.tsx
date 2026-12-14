import type { Course, PlannerState, ScheduleProfile } from '../../domain/types';

interface PlanBySemesterProps {
  courses: Course[];
  state: PlannerState;
  profile: ScheduleProfile;
}

export function PlanBySemester({ courses, state, profile }: PlanBySemesterProps) {
  return (
        <div className="result-block">
          <h3>Materias por semestre</h3>
          {state.terms.map((t, i) => {
            const list = courses
              .filter((c) => c.cr > 0 && profile.assign[c.id] === t.t)
              .sort((a, b) => a.level - b.level || a.name.localeCompare(b.name, 'es'));
            return (
              <details key={t.t} open={i === 0}>
                <summary>
                  Semestre {t.t} · {profile.loads[i]} créditos
                  {profile.extras[i] ? ` · +${profile.extras[i]} extra` : ''}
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
  );
}
