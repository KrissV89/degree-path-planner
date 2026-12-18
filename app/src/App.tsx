import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import rawPlanes from '../../data/planes.json';
import rawTarifas from '../../data/tarifas_2027.json';
import { MIN_LOAD_FLOOR, defaultMinLoad } from './domain/policy';
import {
  createDefaultState,
  loadCustomPlans,
  loadSavedState,
  saveCustomPlans,
  saveState,
} from './domain/storage';
import type { CourseStatus, PlannerState, ProgramPlan, Tarifas2027 } from './domain/types';
import { ConfigStep } from './features/ConfigStep';
import { ContactDialog } from './features/ContactDialog';
import { DualNoticeDialog } from './features/DualNoticeDialog';
import { HistoryStep } from './features/HistoryStep';
import { LegalDialog } from './features/LegalDialog';
import { PreferencesStep } from './features/PreferencesStep';
import { ProgramStep } from './features/ProgramStep';
import { ResultsStep } from './features/ResultsStep';
import { SemesterStep } from './features/SemesterStep';
import { SourcesDialog } from './features/SourcesDialog';
import { SupportStep } from './features/SupportStep';
import { WelcomeScreen } from './features/WelcomeScreen';
import { useSolverWorker } from './solver/useSolverWorker';
import { previousStep, STEPS_ORDER, type StepId } from './steps';

const BUILTIN_PLANS = rawPlanes as Record<string, ProgramPlan>;
const TARIFAS = rawTarifas as Tarifas2027;

export function App() {
  const [plans, setPlans] = useState<Record<string, ProgramPlan>>(() => ({
    ...BUILTIN_PLANS,
    ...loadCustomPlans(),
  }));

  const [screen, setScreen] = useState<StepId>('welcome');
  const [planId, setPlanId] = useState<string>('datos');
  const [selectedInDropdown, setSelectedInDropdown] = useState<string>('');
  const [jointOrigin, setJointOrigin] = useState<string | null>(null);
  const [jointTarget, setJointTarget] = useState<string | null>(null);

  const [state, setState] = useState<PlannerState>(() =>
    loadSavedState('datos', BUILTIN_PLANS.datos).state,
  );
  const [storageError, setStorageError] = useState<string>(
    () => loadSavedState('datos', BUILTIN_PLANS.datos).error,
  );
  const [chosenIndex, setChosenIndex] = useState(0);

  const [legalOpen, setLegalOpen] = useState(false);
  const [legalStartMode, setLegalStartMode] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [dualNoticeOpen, setDualNoticeOpen] = useState(false);
  const [dualPanelOpen, setDualPanelOpen] = useState(false);
  const [hasSeenSupport, setHasSeenSupport] = useState(false);
  const [hasCalculatedOnce, setHasCalculatedOnce] = useState(false);

  const openSourcesBtnRef = useRef<HTMLButtonElement | null>(null);
  const openContactBtnRef = useRef<HTMLButtonElement | null>(null);
  const { busy, nodes, output, run, cancel, invalidate } = useSolverWorker();

  const currentPlan = useMemo(() => plans[planId] ?? plans.datos, [plans, planId]);

  const recalculateNow = useCallback(() => {
    invalidate();
    setChosenIndex(0);
    setHasCalculatedOnce(true);
    run(currentPlan, state);
    setScreen(hasSeenSupport ? 'results' : 'donation');
  }, [invalidate, run, currentPlan, state, hasSeenSupport]);

  const updateAndSaveState = useCallback(
    (updater: (prev: PlannerState) => PlannerState) => {
      invalidate();
      setChosenIndex(0);
      setState((prev) => {
        const next = updater(prev);
        const err = saveState(planId, next);
        setStorageError(err);
        return next;
      });
    },
    [invalidate, planId],
  );

  const activatePlan = useCallback(
    (nextId: string, dropdownValue?: string, planOverride?: ProgramPlan) => {
      const targetPlan = planOverride ?? plans[nextId];
      if (!targetPlan) return;
      saveState(planId, state);
      invalidate();
      setChosenIndex(0);
      setPlanId(nextId);
      setSelectedInDropdown(dropdownValue ?? (nextId === 'doble_programa' ? '' : nextId));
      const loaded = loadSavedState(nextId, targetPlan);
      const savedMinLoad = loaded.state.minLoad ?? 0;
      setState({
        ...loaded.state,
        minLoad:
          savedMinLoad >= MIN_LOAD_FLOOR
            ? Math.min(savedMinLoad, targetPlan.cover)
            : defaultMinLoad(nextId),
      });
      setStorageError(loaded.error);
    },
    [plans, planId, state, invalidate],
  );

  const updateHorizon = useCallback(
    (first: number, last: number) => {
      const clampedLast = Math.max(first, last);
      const maxExtra = planId === 'doble_programa' ? 6 : 4;
      updateAndSaveState((prev) => {
        const terms = Array.from({ length: clampedLast - first + 1 }, (_, i) => {
          const t = first + i;
          return (
            prev.terms.find((x) => x.t === t) ?? {
              t,
              cover: currentPlan.cover,
              max: currentPlan.cover + maxExtra,
              price: currentPlan.price,
            }
          );
        });
        const pins = Object.fromEntries(
          Object.entries(prev.pins).filter(([, t]) => terms.some((x) => x.t === t)),
        );
        return { ...prev, terms, pins };
      });
    },
    [planId, currentPlan, updateAndSaveState],
  );

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [screen]);

  const stepIndex = STEPS_ORDER.indexOf(screen);

  const goBack = () => setScreen(previousStep(screen));

  return (
    <>
      <header>
        <div className="wrap">
          <div>
            <div className="brand">Malla</div>
          </div>
        </div>
      </header>

      <main className={`wrap${screen === 'results' ? ' results-wide' : ''}`}>
        {screen === 'welcome' ? (
          <WelcomeScreen
            onBegin={() => {
              setLegalStartMode(true);
              setLegalOpen(true);
            }}
          />
        ) : (
          <div id="journey">
            <div aria-live="polite" className="journey" id="journeyBar">
              <button id="journeyBack" type="button" onClick={goBack}>
                Atrás
              </button>
              <progress
                max={7}
                value={stepIndex + 1}
                aria-label={`Paso ${stepIndex + 1} de 7`}
              />
              <span>{stepIndex + 1} / 7</span>
            </div>

            {screen === 'program' && (
              <ProgramStep
                plans={plans}
                tarifas={TARIFAS}
                planId={planId}
                selectedInDropdown={selectedInDropdown}
                minLoad={state.minLoad ?? 0}
                onMinLoadChange={(value) =>
                  updateAndSaveState((prev) => ({ ...prev, minLoad: value }))
                }
                jointOrigin={jointOrigin}
                jointTarget={jointTarget}
                dualOpen={dualPanelOpen}
                onSelectPlan={(id) => {
                  setJointOrigin(null);
                  setJointTarget(null);
                  activatePlan(id, id);
                }}
                onOpenDualNotice={() => setDualNoticeOpen(true)}
                onCloseDual={() => setDualPanelOpen(false)}
                onActivateJoint={(origin, target) => {
                  setJointOrigin(origin);
                  setJointTarget(target);
                  setDualPanelOpen(false);
                  activatePlan('doble_programa', origin);
                }}
                onExitJoint={() => {
                  if (!jointOrigin) return;
                  const orig = jointOrigin;
                  setJointOrigin(null);
                  setJointTarget(null);
                  activatePlan(orig, orig);
                }}
                onAddCustomPlan={(key, plan) => {
                  const nextPlans = { ...plans, [key]: plan };
                  setPlans(nextPlans);
                  const persisted = saveCustomPlans(nextPlans);
                  setJointOrigin(null);
                  setJointTarget(null);
                  activatePlan(key, key, plan);
                  return persisted;
                }}
                onContinue={() => setScreen('semester')}
              />
            )}

            {screen === 'semester' && (
              <SemesterStep
                levels={currentPlan.n}
                initialSemester={state.terms[0].t}
                onChangeInitialSemester={(sem) =>
                  updateHorizon(
                    sem,
                    Math.max(
                      sem,
                      state.terms[state.terms.length - 1]?.t ?? currentPlan.n,
                      currentPlan.n,
                    ),
                  )
                }
                onContinue={() => setScreen('history')}
              />
            )}

            {screen === 'history' && (
              <HistoryStep
                courses={currentPlan.courses}
                levels={currentPlan.n}
                state={state}
                storageError={storageError}
                hasCalculatedOnce={hasCalculatedOnce}
                onSetCourseStatus={(courseId, st: CourseStatus) => {
                  updateAndSaveState((prev) => {
                    const pins = { ...prev.pins };
                    delete pins[courseId];
                    return {
                      ...prev,
                      status: { ...prev.status, [courseId]: st },
                      pins,
                    };
                  });
                }}
                onBulkLevel={(level, st) => {
                  updateAndSaveState((prev) => {
                    const nextStatus = { ...prev.status };
                    const nextPins = { ...prev.pins };
                    for (const c of currentPlan.courses) {
                      if (c.level === level && c.cr > 0) {
                        nextStatus[c.id] = st;
                        delete nextPins[c.id];
                      }
                    }
                    return { ...prev, status: nextStatus, pins: nextPins };
                  });
                }}
                onResetHistory={() => {
                  const d = createDefaultState(planId, currentPlan);
                  invalidate();
                  setState(d);
                  setStorageError(saveState(planId, d));
                }}
                onRecalculate={recalculateNow}
                onContinue={() => setScreen('config')}
              />
            )}

            {screen === 'config' && (
              <ConfigStep
                levels={currentPlan.n}
                courses={currentPlan.courses}
                state={state}
                hasCalculatedOnce={hasCalculatedOnce}
                onChangeEndSemester={(end) => updateHorizon(state.terms[0].t, end)}
                onChangeUniformCover={(cover) =>
                  updateAndSaveState((prev) => ({
                    ...prev,
                    terms: prev.terms.map((t) => ({ ...t, cover })),
                  }))
                }
                onUpdateState={updateAndSaveState}
                onRecalculate={recalculateNow}
                onResetConfig={() => {
                  const d = createDefaultState(planId, currentPlan);
                  updateAndSaveState((prev) => ({
                    ...d,
                    status: prev.status,
                    notes: prev.notes,
                    language: prev.language,
                  }));
                }}
                onContinue={() => setScreen('preferences')}
              />
            )}

            {screen === 'preferences' && (
              <PreferencesStep
                courses={currentPlan.courses}
                state={state}
                onAddPair={(pair) =>
                  updateAndSaveState((prev) => ({ ...prev, pairs: [...prev.pairs, pair] }))
                }
                onRemovePair={(index) =>
                  updateAndSaveState((prev) => ({
                    ...prev,
                    pairs: prev.pairs.filter((_, idx) => idx !== index),
                  }))
                }
                onSkipPairsAndRun={() => {
                  const nextState = { ...state, pairs: [] };
                  invalidate();
                  setChosenIndex(0);
                  setHasCalculatedOnce(true);
                  setState(nextState);
                  setStorageError(saveState(planId, nextState));
                  run(currentPlan, nextState);
                  setScreen(hasSeenSupport ? 'results' : 'donation');
                }}
                onRunWithPairs={() => {
                  invalidate();
                  setChosenIndex(0);
                  setHasCalculatedOnce(true);
                  run(currentPlan, state);
                  setScreen(hasSeenSupport ? 'results' : 'donation');
                }}
              />
            )}

            {screen === 'donation' && (
              <SupportStep
                onContinueWithoutDonating={() => {
                  setHasSeenSupport(true);
                  setScreen('results');
                }}
              />
            )}

            {screen === 'results' && (
              <ResultsStep
                planId={planId}
                plan={currentPlan}
                courses={currentPlan.courses}
                state={state}
                busy={busy}
                nodes={nodes}
                output={output}
                chosenIndex={chosenIndex}
                onSelectAlternative={(idx) => setChosenIndex(idx)}
                onCancelSolve={cancel}
                onRunSolve={() => {
                  invalidate();
                  setChosenIndex(0);
                  run(currentPlan, state);
                }}
                onEditConfig={() => setScreen('config')}
              />
            )}
          </div>
        )}

        <footer className="public-footer">
          <p className="muted">Proyecto estudiantil independiente. No pertenece a la Universidad del Norte.</p>
          <button
            className="text-button"
            id="openTerms"
            type="button"
            onClick={() => {
              setLegalStartMode(false);
              setLegalOpen(true);
            }}
          >
            Términos de uso
          </button>
          <button
            ref={openSourcesBtnRef}
            className="text-button"
            id="openSources"
            type="button"
            onClick={() => setSourcesOpen(true)}
          >
            Documentación usada
          </button>
          <button
            ref={openContactBtnRef}
            className="text-button"
            id="openContact"
            type="button"
            onClick={() => setContactOpen(true)}
          >
            Contacto
          </button>
        </footer>
      </main>

      <LegalDialog
        open={legalOpen}
        startMode={legalStartMode}
        onAccept={() => {
          setLegalOpen(false);
          if (jointOrigin) {
            const origin = jointOrigin;
            setJointOrigin(null);
            setJointTarget(null);
            activatePlan(origin, '');
          } else {
            setSelectedInDropdown('');
          }
          setScreen('program');
        }}
        onClose={() => {
          setLegalOpen(false);
          if (legalStartMode) setScreen('welcome');
        }}
      />

      <SourcesDialog
        open={sourcesOpen}
        onClose={() => {
          setSourcesOpen(false);
          openSourcesBtnRef.current?.focus();
        }}
      />

      <ContactDialog
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        returnFocusRef={openContactBtnRef}
      />

      <DualNoticeDialog
        open={dualNoticeOpen}
        onCancel={() => setDualNoticeOpen(false)}
        onContinue={() => {
          setDualNoticeOpen(false);
          setDualPanelOpen(true);
        }}
      />
    </>
  );
}
export default App;
