# Reglas de política del motor

Qué decide cada pieza de `app/src/domain/`. El código no lleva comentarios; esto es lo que antes decían.

## Modos

- `v16_legacy`: reglas del motor anterior, para comparar paridad.
- `v17_corrected` (por defecto): corrige dos heurísticas del anterior que rechazaban planes válidos. La ventana de simulación (`enforceWindow`) y la repetición obligatoria en el primer periodo (`repeatFirstTermHard`) quedan apagadas y se activan solo a pedido.

## `policy.ts`

- **Elegibilidad por periodo** (`isTermEligible`): decide si una materia puede ir en un periodo. En `v16_legacy` siempre exige la ventana `[t - lag, t + advance]` y que una repetida vaya en el primer periodo. En `v17_corrected` esas dos reglas son opcionales, para no rechazar planes que cumplen la regla de 3 niveles por semestre (art. 51.d).
- **Corequisitos parciales** (`isCoreCompatiblePartial`): un correquisito aún sin ubicar sigue siendo compatible hasta que se coloca.
- **Prioridad** (`findPriorityViolation`, art. 51):
  - `v16_legacy` rechaza si un periodo anterior contiene una materia de menor prioridad `b` y la materia `a` podía ir ahí, sin mirar si cabía por créditos o niveles.
  - `v17_corrected` rechaza solo si `a` está perdida o atrasada (`a.level < terms[bi].t`) y además (A) cabe directamente en el periodo `bi` sin desplazar nada, o (B) desplazando un subconjunto no vacío de materias de menor prioridad queda espacio de créditos y de niveles para `a`. Las materias que se conservan se cierran bajo correquisitos: si una exige un correquisito en el mismo periodo, se conserva también.
- **Récord limpio** (`hasCleanRecord`): el estudiante ya pasó el primer semestre y no tiene materias perdidas. No aplica a doble programa.

## `requirements.ts`

- **Prerrequisitos como árbol** (`courseReqAst`): convierte `req` y `allReq` de una materia en un árbol Y/O. Si falta `allReq`, vale `false` (O), para conservar el comportamiento exacto de V16: el plan `datos` no trae `allReq`, y `ELP8124` tiene una lista alternativa O.
- **Cumple antes de un periodo** (`evalReqBefore`): se satisface estrictamente antes del índice de periodo.
- **Posible aún** (`canSatisfyReqBefore`): optimista; da `false` solo si ya es imposible cumplirlo con lo asignado hasta ahora (lo no asignado cuenta como posible).
- **Orden de materias pendientes** (`orderPendingCourses`): una materia queda lista cuando sus prerrequisitos no pendientes están cumplidos; en árboles con O o mixtos, cuando el árbol se puede cumplir con lo ya ubicado. Si queda alguna materia que no bloquea estrictamente, se toma como respaldo para los casos O satisfacibles.

## `dual.ts`

Resuelve el doble programa dirigido con equivalencias confirmadas explícitamente. No une equivalencias `candidate` ni `rejected`, identifica cada materia como `planId:courseId` y modela el cambio marginal de tarifa cuando se completan todas las materias del programa de origen. Las casillas genéricas no son una materia real aunque el código coincida.

## `manualPlan.ts`

`evaluateManualPlan` valida un plan manual completo con la misma política que `solve()`. Nunca modifica el perfil ni el historial original.

## `solver/verify.ts`

Verificador independiente: revisa cobertura, duplicados, elegibilidad, prerrequisitos, correquisitos, cargas, niveles, prioridad, extras y costo marginal contra el plan y el estado.

## `storage.ts`

Las entradas mal formadas y los errores de lectura o escritura del almacenamiento del navegador se ignoran a propósito: la app arranca con el estado por defecto.

## Oráculos de las pruebas

- `solver-v16-parity.test.ts`: enumeración cartesiana independiente del modelo V16.
- `solver-v17-oracle.test.ts`: enumeración cartesiana independiente del modelo V17, sin importar internos del solver ni de la política. Incluye ciclo O (`X ← (Y | Z)`, `Y ← X`), desplazamiento con capacidad, presupuesto truncado (nunca debe dar `infeasible_under_model`) y 50 casos aleatorios con semilla.
