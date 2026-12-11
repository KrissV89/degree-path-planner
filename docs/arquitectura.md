# Arquitectura de la aplicación

## Flujo de ejecución

```mermaid
flowchart LR
  U["Estudiante (UI React)"] --> S["Estado y localStorage"]
  S --> V["Validador de esquema (storage.ts)"]
  V --> W["Web Worker (solver.worker.ts)"]
  W --> M["Motor puro (solver.ts + policy.ts + requirements.ts)"]
  M --> R["Resultados y alternativas (ResultsStep.tsx)"]
  R --> G["Explorador 2D SVG (CurriculumExplorer.tsx)"]
  R --> G3["Vista 3D lazy (ThreeDependencyView.tsx)"]
  G --> E["Editor manual transaccional (evaluateManualPlan)"]
  E --> M
```

## Separación de responsabilidades

1. **Dominio puro (`app/src/domain/`):**
   - Sin dependencias de React ni del DOM.
   - `types.ts`: contratos de planes, AST `ReqExpr`, estados de búsqueda `SolveStatus` y perfiles.
   - `requirements.ts`: conversión de prerrequisitos planos a `ReqExpr`, evaluación exacta/parcial y orden topológico monótono sin falsos ciclos en grafos disyuntivos (`OR`).
   - `policy.ts`: reglas de elegibilidad por periodo, prioridad reglamentaria factible con desplazamiento por capacidad y metadatos de autorización (`authorizationRequired`).
   - `solver.ts`: búsqueda lexicográfica con poda *forward-checking*, pasada acotada de respaldo y `verifyScheduleIndependent`.
   - `manualPlan.ts`: validación transaccional del editor manual compartiendo exactamente `policy.ts` y `requirements.ts` para evitar divergencia entre lo optimizado y lo editado.
   - `dual.ts`: proyección comparativa `DualPreview` (`summarize`) y planificador dirigido de doble programa sobre equivalencias `confirmed`.
   - `storage.ts`: esquema versionado en `localStorage` (`malla-public-v4:<plan>`, `malla-terms-acceptance`, `malla-custom-plans-v1`), migración tolerante y validación de planes JSON importados.

2. **Cómputo aislado (`app/src/solver/`):**
   - `solver.worker.ts` y `useSolverWorker.ts` ejecutan `solve` y `scenarios` fuera del hilo principal, reportando nodos reales explorados y permitiendo cancelación inmediata (`worker.terminate()`). Incluye fallback síncrono acotado si el entorno bloquea Web Workers.

3. **Interfaz y visualización (`app/src/features/` y `app/src/graph/`):**
   - Flujo guiado por tareas (`WelcomeScreen` → `LegalDialog` → `ProgramStep` → `SemesterStep` → `HistoryStep` → `ConfigStep` → `PreferencesStep` → `SupportStep` → `ResultsStep`).
   - `layout.ts`: layout determinista por columnas fijas de semestres (`Malla original · k.º` + `Semestre t`) con barrido baricéntrico de 4 pasadas.
   - `CurriculumExplorer.tsx`: lienzo HTML+SVG accesible con zoom/pan/rueda/pinch/teclado, minimapa, inspector contextual, pantalla completa y editor manual transaccional.
   - `ThreeDependencyView.tsx`: chunk diferido (`React.lazy`) con cámara ortográfica, elevación en Z de cadenas relacionadas al seleccionar una materia, render bajo demanda y retorno limpio a 2D si WebGL no está disponible.

## Evaluación de librerías de grafo (Ponytail Full)

- **`@xyflow/react` y `elkjs`:** descartados. El lienzo exige columnas fijas por semestre (sin reordenamiento horizontal por capas de ELK) y un contrato transaccional propio de arrastre entre semestres con confirmación de sobrecosto. El barrido baricéntrico en `layout.ts` (~150 líneas) evita añadir >1,4 MB de runtime de `elkjs` y mantiene control total sobre accesibilidad, teclado y minimapa.
- **`three`:** adoptado exclusivamente como vista opcional cargada bajo demanda (`ThreeDependencyView.tsx`, chunk separado en `vite.config.ts`) para inspeccionar profundidad de dependencias sin bloquear la vista 2D accesible.
