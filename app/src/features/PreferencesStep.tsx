import { useState } from 'react';
import { isCoursePassed } from '../domain/policy';
import type { Course, PairPreference, PlannerState } from '../domain/types';

interface PreferencesStepProps {
  courses: Course[];
  state: PlannerState;
  onAddPair: (pair: PairPreference) => void;
  onRemovePair: (index: number) => void;
  onSkipPairsAndRun: () => void;
  onRunWithPairs: () => void;
}

export function PreferencesStep({
  courses,
  state,
  onAddPair,
  onRemovePair,
  onSkipPairsAndRun,
  onRunWithPairs,
}: PreferencesStepProps) {
  const [editorOpen, setEditorOpen] = useState(state.pairs.length > 0);
  const [pairA, setPairA] = useState('');
  const [pairB, setPairB] = useState('');
  const [message, setMessage] = useState('');

  const options = courses.filter((c) => c.cr > 0 && !isCoursePassed(c, state));
  const courseName = (id: string) => courses.find((c) => c.id === id)?.name || id;

  const handleAdd = () => {
    if (!pairA || !pairB || pairA === pairB) {
      setMessage('Selecciona dos materias diferentes.');
      return;
    }
    if (
      state.pairs.some(
        (p) => (p.a === pairA && p.b === pairB) || (p.a === pairB && p.b === pairA),
      )
    ) {
      setMessage('Ya seleccionaste estas materias.');
      return;
    }
    onAddPair({ a: pairA, b: pairB, weight: 3 });
    setPairA('');
    setPairB('');
    setMessage('Materias guardadas. Puedes elegir otras dos.');
  };

  return (
    <section id="preferences" className="screen-enter">
      <div className="section-title">
        <h2>¿Hay materias que quieras cursar en el mismo semestre?</h2>
        <p>
          Por ejemplo, dos materias relacionadas que quieras estudiar al mismo tiempo. Intentaremos
          ponerlas en el mismo semestre sin aumentar los extracréditos ni el costo mínimo.
        </p>
      </div>

      <div className="choice-row">
        <button
          className={state.pairs.length === 0 ? 'primary' : undefined}
          id="pairsNo"
          type="button"
          onClick={onSkipPairsAndRun}
        >
          {state.pairs.length > 0 ? 'No, continuar (sin parejas)' : 'No, continuar'}
        </button>
        <button
          id="pairsYes"
          type="button"
          onClick={() => {
            setEditorOpen(true);
          }}
        >
          Sí, elegir materias
        </button>
      </div>

      <div id="pairEditor" hidden={!editorOpen}>
        <div className="panel">
          <h3>Elige dos materias</h3>
          <div id="pairList">
            {state.pairs.map((p, i) => (
              <div
                key={`${p.a}-${p.b}`}
                className="row between"
                style={{ padding: '10px 0', borderBottom: '1px solid var(--line)' }}
              >
                <div style={{ flex: 1, minWidth: '180px' }}>
                  <strong>
                    {courseName(p.a)} + {courseName(p.b)}
                  </strong>
                </div>
                <button
                  type="button"
                  data-remove-pair={i}
                  aria-label={`Eliminar preferencia ${i + 1}`}
                  onClick={() => {
                    onRemovePair(i);
                    setMessage('Preferencia eliminada.');
                  }}
                >
                  Eliminar
                </button>
              </div>
            ))}
          </div>
          <div className="rule" />
          <div className="fields">
            <label className="field">
              <span>Primera materia</span>
              <select id="pairA" value={pairA} onChange={(e) => setPairA(e.target.value)}>
                <option value="">Seleccionar materia</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (semestre {c.level})
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Segunda materia</span>
              <select id="pairB" value={pairB} onChange={(e) => setPairB(e.target.value)}>
                <option value="">Seleccionar materia</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (semestre {c.level})
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="row" style={{ marginTop: '12px' }}>
            <button
              id="addPair"
              type="button"
              disabled={options.length < 2}
              onClick={handleAdd}
            >
              Guardar estas dos materias
            </button>
            <small id="pairMessage" role="status">
              {message}
            </small>
          </div>
        </div>
      </div>

      <div className="next-action" id="pairNext" hidden={!editorOpen}>
        <button className="primary" id="run" type="button" onClick={onRunWithPairs}>
          Buscar mi plan
        </button>
      </div>
    </section>
  );
}
