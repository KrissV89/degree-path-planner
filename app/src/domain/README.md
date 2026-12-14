# domain/

Las reglas del problema, sin pantallas. Todo aquí es TypeScript puro y se puede probar sin navegador.

| Archivo | Responsabilidad |
|---|---|
| `types.ts` | Los tipos: materia, programa, estado del estudiante, resultado del cálculo. Léelo primero. |
| `curriculum.ts` | Clase `Curriculum`: envuelve un programa y responde preguntas como «qué necesita esta materia» o «qué depende de ella». |
| `requirements.ts` | Prerrequisitos como expresión (`y` / `o`) y cómo evaluarlos. |
| `policy.ts` | Reglas del reglamento: créditos, rezagados, correquisitos, historial sin materias perdidas. |
| `solver/` | `solve()`: busca el mejor plan semestre por semestre. Ver [`solver/README.md`](solver/README.md). Ver [`docs/modelo-matematico.md`](../../../docs/modelo-matematico.md). |
| `manualPlan.ts` | Valida un plan que el estudiante editó a mano. |
| `dual.ts` | Comparación y plan para doble programa. |
| `storage.ts` | Guardar y cargar en el navegador (`localStorage`) y validar mallas importadas. |

## Cómo se conectan

1. `storage.ts` entrega el estado del estudiante.
2. `solver/` usa `policy.ts` y `requirements.ts` para decidir qué semestres son válidos para cada materia.
3. `solve()` devuelve un `status`: `optimal`, `feasible_unproven`, `infeasible_under_model`, `incomplete_unproven`, `input_invalid`, `cancelled` o `source_pending`.
4. Si la búsqueda llega a 2.000.000 de nodos, el resultado nunca se declara óptimo.

## Si cambias algo aquí

Corre `npm test`. El archivo `tests/solver-oracle.test.ts` compara `solve()` con una verificación independiente en más de 180 casos.
