import { useEffect, useState } from 'react';
import type { Course, PlannerState, ProgramPlan, ScheduleProfile } from '../domain/types';
import { CurriculumExplorer } from '../graph/CurriculumExplorer';
import type { SolverOutput } from '../solver/useSolverWorker';
import { AlternativesList } from './results/AlternativesList';
import { LoadChart } from './results/LoadChart';
import { PlanBySemester } from './results/PlanBySemester';
import { buildPlanText, copyToClipboard } from './results/planText';
import { ResultHead } from './results/ResultHead';
import { BusyView, IdleView, NoPlanView } from './results/SolveStatusViews';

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

function resultTitle(isModified: boolean, complete: boolean, chosenIndex: number): string {
  if (isModified) return 'Tu plan personalizado';
  if (!complete) return 'Mejor plan encontrado';
  return chosenIndex === 0 ? 'Tu plan estimado con menos extracréditos' : 'Tu plan seleccionado';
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

  useEffect(() => {
    setManualProfile(null);
    setIsModified(false);
  }, [baseProfile]);

  const activeProfile = manualProfile ?? baseProfile;

  if (busy) return <BusyView nodes={nodes} onCancel={onCancelSolve} />;
  if (!output || !main) return <IdleView onRun={onRunSolve} />;
  if (!activeProfile || !baseProfile) {
    return <NoPlanView plan={plan} status={main.status} errors={main.errors} onEditConfig={onEditConfig} />;
  }

  return (
    <section id="results" className="screen-enter">
      <ResultHead
        title={resultTitle(isModified, main.complete, chosenIndex)}
        planId={planId}
        plan={plan}
        courses={courses}
        state={state}
        profile={activeProfile}
        complete={main.complete}
        nodes={main.nodes}
      />

      <div id="resultBody">
        <LoadChart state={state} profile={activeProfile} />

        <CurriculumExplorer
          courses={courses}
          state={state}
          originalProfile={baseProfile}
          currentProfile={activeProfile}
          onManualChange={(next, modified) => {
            setManualProfile(modified ? next : null);
            setIsModified(modified);
          }}
        />

        <PlanBySemester courses={courses} state={state} profile={activeProfile} />

        <AlternativesList
          profiles={main.profiles}
          chosenIndex={chosenIndex}
          onSelect={onSelectAlternative}
        />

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
          <button
            id="copySimple"
            type="button"
            onClick={() => copyToClipboard(buildPlanText(courses, state, activeProfile, isModified))}
          >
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
