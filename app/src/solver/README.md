# solver/

Pone el cálculo de [`domain/solver/`](../domain/solver/README.md) en un Web Worker.

| Archivo | Qué hace |
|---|---|
| `solver.worker.ts` | El worker: recibe un programa y un estado, devuelve el resultado. |
| `useSolverWorker.ts` | Hook de React: `run`, `cancel`, `invalidate`, y el progreso (`busy`, `nodes`, `output`). |

`invalidate()` descarta un resultado viejo cuando el estudiante cambia datos; `cancel()` detiene un cálculo en marcha.
