import { useEffect, useState } from 'react';
import { formatCop } from '../../config/publication';
import type { ScheduleProfile } from '../../domain/types';

const PAGE_SIZE = 30;

interface AlternativesListProps {
  profiles: ScheduleProfile[];
  chosenIndex: number;
  onSelect: (index: number) => void;
}

export function AlternativesList({ profiles, chosenIndex, onSelect }: AlternativesListProps) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [profiles]);

  return (
        <details className="result-block">
          <summary>Ver otros planes</summary>
          <div className="simple-alternatives">
            {profiles.slice(0, visibleCount).map((q, i) => (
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
                  onClick={() => onSelect(i)}
                >
                  {i === chosenIndex ? 'Elegida' : 'Ver'}
                </button>
              </div>
            ))}
            {profiles.length > visibleCount && (
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
              >
                Mostrar más opciones ({profiles.length - visibleCount} restantes)
              </button>
            )}
          </div>
        </details>
  );
}
