interface SemesterStepProps {
  levels: number;
  initialSemester: number;
  onChangeInitialSemester: (sem: number) => void;
  onContinue: () => void;
}

export function SemesterStep({
  levels,
  initialSemester,
  onChangeInitialSemester,
  onContinue,
}: SemesterStepProps) {
  const maxOption = Math.min(16, levels + 2);
  const options = Array.from({ length: maxOption }, (_, i) => i + 1);

  return (
    <div id="programNext" className="screen-enter">
      <div className="section-title">
        <h2>¿Qué semestre vas a empezar?</h2>
        <p>Por ejemplo, si acabas de terminar quinto, selecciona sexto.</p>
      </div>
      <label className="field" htmlFor="initialSemester">
        <span>Próximo semestre</span>
        <select
          id="initialSemester"
          value={initialSemester}
          onChange={(e) => onChangeInitialSemester(Number(e.target.value))}
        >
          {options.map((n) => (
            <option key={n} value={n}>
              {n}.º semestre
            </option>
          ))}
        </select>
      </label>
      <div className="next-action">
        <button className="primary" id="chooseProgram" type="button" onClick={onContinue}>
          Continuar
        </button>
      </div>
    </div>
  );
}
