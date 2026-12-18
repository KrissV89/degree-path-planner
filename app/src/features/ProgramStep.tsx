import { useMemo, useRef, useState } from 'react';
import { displayPlanName } from '../config/publication';
import { eligible, family, summarize } from '../domain/dual';
import { MIN_LOAD_FLOOR, sumCredits } from '../domain/policy';
import { hashCustomPlanKey, planTemplate, validateCustomPlan } from '../domain/storage';
import type { ProgramPlan, Tarifas2027 } from '../domain/types';

interface ProgramStepProps {
  plans: Record<string, ProgramPlan>;
  tarifas: Tarifas2027;
  planId: string;
  selectedInDropdown: string;
  minLoad: number;
  onMinLoadChange: (value: number) => void;
  jointOrigin: string | null;
  jointTarget: string | null;
  onSelectPlan: (id: string) => void;
  onOpenDualNotice: () => void;
  dualOpen: boolean;
  onCloseDual: () => void;
  onActivateJoint: (origin: string, target: string) => void;
  onExitJoint: () => void;
  onAddCustomPlan: (key: string, plan: ProgramPlan) => boolean;
  onContinue: () => void;
}

export function ProgramStep({
  plans,
  tarifas,
  planId,
  selectedInDropdown,
  minLoad,
  onMinLoadChange,
  jointOrigin,
  jointTarget,
  onSelectPlan,
  onOpenDualNotice,
  dualOpen,
  onCloseDual,
  onActivateJoint,
  onExitJoint,
  onAddCustomPlan,
  onContinue,
}: ProgramStepProps) {
  const [missingOpen, setMissingOpen] = useState(false);
  const [dualTarget, setDualTarget] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [importMsg, setImportMsg] = useState('');
  const planFileRef = useRef<HTMLInputElement | null>(null);

  const currentPlan = plans[planId];
  const totalCredits = sumCredits(currentPlan.courses);

  const individualOptions = useMemo(
    () =>
      Object.entries(plans)
        .filter(([id]) => id !== 'doble_programa')
        .map(([id, p]) => ({ id, label: displayPlanName(id, p) })),
    [plans],
  );

  const dualTargets = useMemo(() => {
    if (!selectedInDropdown || planId === 'doble_programa') return [];
    return Object.entries(plans)
      .filter(([id, p]) => eligible(id, p) && family(id) !== family(planId))
      .map(([id, p]) => ({ id, label: displayPlanName(id, p) }));
  }, [plans, planId, selectedInDropdown]);

  const dualSummary = useMemo(() => {
    if (!dualTarget || !plans[dualTarget] || !selectedInDropdown || planId === 'doble_programa') {
      return null;
    }
    try {
      return summarize(planId, dualTarget, plans, tarifas);
    } catch {
      return null;
    }
  }, [dualTarget, plans, planId, selectedInDropdown, tarifas]);

  const planInfoText = useMemo(() => {
    if (infoMsg) return infoMsg;
    if (!selectedInDropdown) return '';
    if (currentPlan.blocked) return 'Aún no podemos calcular este plan.';
    const prefix =
      jointOrigin && jointTarget && plans[jointTarget]
        ? `Doble programa: ${displayPlanName(jointTarget, plans[jointTarget])} · `
        : '';
    return `${prefix}${currentPlan.n} semestres · ${totalCredits} créditos`;
  }, [infoMsg, selectedInDropdown, currentPlan, jointOrigin, jointTarget, plans, totalCredits]);

  const handleDownloadTemplate = () => {
    const template = planTemplate(currentPlan);
    const blob = new Blob([JSON.stringify(template, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'formato-malla.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 1_000_000) throw new Error('El archivo supera 1 MB.');
      const parsed = JSON.parse(await file.text()) as unknown;
      const valid = validateCustomPlan(parsed);
      const key = hashCustomPlanKey(valid);
      const persisted = onAddCustomPlan(key, valid);
      setImportMsg(
        persisted
          ? 'Malla importada y guardada en este navegador.'
          : 'Malla importada para esta sesión; conserva el archivo original.',
      );
      setInfoMsg('');
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'No se pudo importar la malla.');
    }
  };

  return (
    <div className="panel screen-enter" id="programPanel" style={{ marginBottom: '16px' }}>
      <div className="row between">
        <div>
          <h2>¿Qué estudias?</h2>
        </div>
        <label className="field" style={{ minWidth: 'min(300px, 100%)', width: '100%' }}>
          <span>Tu carrera</span>
          <select
            id="program"
            value={selectedInDropdown}
            onChange={(e) => {
              const id = e.target.value;
              if (!id) return;
              setInfoMsg('');
              setDualTarget('');
              onSelectPlan(id);
            }}
          >
            <option value="" disabled>
              Selecciona tu carrera
            </option>
            {individualOptions.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <p aria-live="polite" className="minor" id="planInfo">
          {planInfoText}
        </p>
      </div>

      <label className="field" id="minLoadField">
        <span>Mínimo de créditos por semestre</span>
        <input
          id="minLoad"
          type="number"
          min={MIN_LOAD_FLOOR}
          max={currentPlan.cover}
          value={minLoad}
          onChange={(e) => {
            const v = Math.round(Number(e.target.value));
            if (Number.isFinite(v)) onMinLoadChange(Math.min(currentPlan.cover, Math.max(0, v)));
          }}
          onBlur={() => onMinLoadChange(Math.min(currentPlan.cover, Math.max(MIN_LOAD_FLOOR, minLoad)))}
        />
      </label>
      <div className="plain-links">
        <button
          className="text-button"
          id="missingToggle"
          type="button"
          onClick={() => {
            setMissingOpen((v) => !v);
            if (dualOpen) onCloseDual();
          }}
        >
          No encuentro mi carrera
        </button>
        <button
          className="text-button"
          id="doubleToggle"
          type="button"
          aria-expanded={dualOpen}
          onClick={() => {
            if (dualOpen) {
              onCloseDual();
              return;
            }
            if (jointOrigin && planId === 'doble_programa') {
              onExitJoint();
              return;
            }
            if (!selectedInDropdown || planId === 'doble_programa') {
              setInfoMsg('Selecciona primero tu programa de origen.');
              return;
            }
            setMissingOpen(false);
            onOpenDualNotice();
          }}
        >
          {jointOrigin ? 'Quitar doble programa' : 'Hago doble programa'}
        </button>
      </div>

      <div className="inline-help" hidden={!missingOpen} id="missingHelp">
        <p>
          Busca tu malla en la{' '}
          <a href="https://www.uninorte.edu.co/carreras" rel="noopener noreferrer" target="_blank">
            página de tu carrera
          </a>{' '}
          y{' '}
          <a href="mailto:enma.university@gmail.com?subject=Malla%20faltante">
            envíanosla por correo
          </a>
          . Incluye tu año de ingreso.
        </p>
      </div>

      <div className="inline-help" hidden={!dualOpen} id="doubleHelp">
        <label className="field">
          <span>Segundo programa</span>
          <select
            id="dualTarget"
            value={dualTarget}
            onChange={(e) => setDualTarget(e.target.value)}
          >
            <option value="">Selecciona tu segundo programa</option>
            {dualTargets.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>

        <div id="dualProjection" aria-live="polite">
          {dualSummary && (
            <div className="dual-projection">
              <strong>
                {dualSummary.sharedCredits} créditos en materias que podrían contar en ambas carreras
              </strong>
              <p>Confirma estas coincidencias con tu coordinación.</p>
              <details>
                <summary>Ver materias coincidentes</summary>
                {dualSummary.matches.length > 0 ? (
                  dualSummary.matches.map((c) => (
                    <div className="plan-course" key={c.id}>
                      <span>
                        {c.origin}
                        {c.origin !== c.target ? ` / ${c.target}` : ''}
                        {c.kind === 'slot' ? ' · electiva' : ''}
                      </span>
                      <b>{c.cr} CR</b>
                    </div>
                  ))
                ) : (
                  <p>No encontramos coincidencias.</p>
                )}
              </details>
              {!dualSummary.officialJoint && (
                <p>Aún no podemos calcular un calendario conjunto para estos programas.</p>
              )}
            </div>
          )}
        </div>

        <button
          id="chooseDouble"
          type="button"
          hidden={!dualSummary?.officialJoint}
          onClick={() => {
            if (!dualTarget || !dualSummary?.officialJoint) return;
            onActivateJoint(planId, dualTarget);
          }}
        >
          Usar plan conjunto
        </button>
        <button id="dualClose" type="button" className="text-button" onClick={onCloseDual}>
          Volver a mi programa
        </button>
      </div>

      <details>
        <summary>Importar malla en formato JSON (opcional)</summary>
        <div className="row">
          <button id="templatePlan" type="button" onClick={handleDownloadTemplate}>
            Descargar formato de malla
          </button>
          <button id="importPlan" type="button" onClick={() => planFileRef.current?.click()}>
            Importar malla propia
          </button>
          <input
            ref={planFileRef}
            accept=".json,application/json"
            hidden
            id="planFile"
            type="file"
            onChange={handleImportFile}
          />
        </div>
        <p className="muted" id="importPlanMsg" role="status">
          {importMsg}
        </p>
      </details>

      <div className="next-action">
        <button
          className="primary"
          id="toSemester"
          type="button"
          hidden={dualOpen}
          disabled={!selectedInDropdown}
          onClick={() => {
            if (currentPlan.blocked) {
              setInfoMsg('Aún no podemos calcular esta malla. Elige otra carrera o escríbenos.');
              return;
            }
            onContinue();
          }}
        >
          Continuar
        </button>
      </div>
    </div>
  );
}
