import { useCallback, useEffect, useRef, useState } from 'react';
import { solve } from '../domain/solver';
import type { PlannerState, ProgramPlan, ScenarioRow, SolveResult } from '../domain/types';
import type { SolverWorkerResponse } from './solver.worker';

export interface SolverOutput {
  main: SolveResult;
  scenarios: ScenarioRow[] | null;
}

export function useSolverWorker() {
  const [busy, setBusy] = useState(false);
  const [nodes, setNodes] = useState(0);
  const [output, setOutput] = useState<SolverOutput | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const jobRef = useRef(0);

  const cancel = useCallback(() => {
    jobRef.current++;
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setBusy(false);
    setNodes(0);
  }, []);

  const invalidate = useCallback(() => {
    cancel();
    setOutput(null);
  }, [cancel]);

  const run = useCallback(
    (plan: ProgramPlan, state: PlannerState) => {
      cancel();
      if (plan.blocked) {
        setOutput({
          main: {
            required: 0,
            lower: 0,
            approved: 0,
            unknown: 0,
            count: 0,
            profiles: [],
            errors: [plan.blocked],
            nodes: 0,
            complete: false,
            status: 'source_pending',
            mode: 'v17_corrected',
          },
          scenarios: null,
        });
        return;
      }

      const myJob = ++jobRef.current;
      setBusy(true);
      setNodes(0);
      setOutput(null);

      try {
        const w = new Worker(new URL('./solver.worker.ts', import.meta.url), {
          type: 'module',
        });
        workerRef.current = w;

        w.onmessage = (event: MessageEvent<SolverWorkerResponse>) => {
          if (myJob !== jobRef.current) return;
          const msg = event.data;
          if (msg.type === 'progress') {
            setNodes(msg.nodes);
            return;
          }
          w.terminate();
          workerRef.current = null;
          setBusy(false);
          if (msg.type === 'error') {
            setOutput({
              main: {
                required: 0,
                lower: 0,
                approved: 0,
                unknown: 0,
                count: 0,
                profiles: [],
                errors: [msg.message],
                nodes: 0,
                complete: false,
                status: 'input_invalid',
                mode: 'v17_corrected',
              },
              scenarios: null,
            });
          } else {
            setOutput({ main: msg.main, scenarios: msg.scenarios });
          }
        };

        w.onerror = (err) => {
          if (myJob !== jobRef.current) return;
          w.terminate();
          workerRef.current = null;
          setBusy(false);
          setOutput({
            main: {
              required: 0,
              lower: 0,
              approved: 0,
              unknown: 0,
              count: 0,
              profiles: [],
              errors: [`No se pudo ejecutar el motor: ${err.message}`],
              nodes: 0,
              complete: false,
              status: 'input_invalid',
              mode: 'v17_corrected',
            },
            scenarios: null,
          });
        };

        w.postMessage({ plan, state });
      } catch {
        // Fallback when Worker construction is blocked in a restricted environment.
        setTimeout(() => {
          if (myJob !== jobRef.current) return;
          try {
            const main = solve(plan, state, { mode: 'v17_corrected' });
            setOutput({ main, scenarios: null });
          } catch (err) {
            setOutput({
              main: {
                required: 0,
                lower: 0,
                approved: 0,
                unknown: 0,
                count: 0,
                profiles: [],
                errors: [err instanceof Error ? err.message : 'Error en motor'],
                nodes: 0,
                complete: false,
                status: 'input_invalid',
                mode: 'v17_corrected',
              },
              scenarios: null,
            });
          }
          setBusy(false);
        }, 20);
      }
    },
    [cancel],
  );

  useEffect(() => () => cancel(), [cancel]);

  return { busy, nodes, output, run, cancel, invalidate };
}
