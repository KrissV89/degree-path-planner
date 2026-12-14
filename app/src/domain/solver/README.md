# domain/solver

Calcula el mejor plan de semestres. Es TypeScript puro, sin React, y corre dentro de un Web Worker (`../../solver/`). Fuera de la carpeta se importa `solve`, `scenarios`, `verifyScheduleIndependent` y `compareLex` desde `domain/solver`, que es `index.ts`.

## Qué hace

Entrada: un plan de estudios (`ProgramPlan`) y el estado del estudiante (`PlannerState`: materias aprobadas, semestres, créditos de cobertura y máximos, precio por crédito, amplitud de niveles). Salida: `SolveResult` con los perfiles de carga posibles, ordenados del mejor al peor, y un `status`.

| `status` | Significa |
|---|---|
| `optimal` | La búsqueda terminó y el primer perfil es el mejor. |
| `feasible_unproven` | Se agotó el presupuesto de nodos; hay planes válidos pero sin garantía de ser los mejores. |
| `incomplete_unproven` | Se agotó el presupuesto y no se encontró ningún plan. |
| `infeasible_under_model` | No existe plan con estas restricciones. |
| `source_pending` | La malla está bloqueada por falta de fuente. |

## Cómo funciona

1. `model.ts` (`prepare`): calcula qué semestres admite cada materia pendiente, detecta errores evidentes (sin periodo posible, créditos que no caben) y ordena las materias para que un prerrequisito se coloque antes que lo que lo exige. Devuelve un `Model` inmutable o un resultado ya terminado.
2. `search.ts` (`Search`): recorre las asignaciones materia por materia con retroceso. Para cada materia prueba los semestres más cercanos a su nivel primero. Poda con `forwardCheckOk`: si alguna materia posterior ya no tiene ningún semestre posible, corta la rama. En cada hoja valida prerrequisitos y prioridades y guarda un perfil por distribución de cargas.
3. `board.ts` (`Board`): el tablero mutable de la búsqueda: carga por semestre, rango de niveles, asignaciones y deshacer. Es lo único que cambia durante la búsqueda.
4. `fallback.ts` (`FirstFeasibleSearch`): solo en `v17_corrected` y si el presupuesto se agotó sin ningún plan, intenta hasta 50 000 nodos por un primer plan factible. Nunca afirma que sea óptimo.
5. `profile.ts`: construye cada `ScheduleProfile` y define el orden lexicográfico de perfiles (`compareLex`, `sortProfiles`).
6. `solve.ts`: une los pasos y decide el `status` final.
7. `scenarios.ts`: si hay hasta 10 materias «sin saber», resuelve las 2ⁿ combinaciones de aprobadas.
8. `verify.ts`: verificador independiente. Revisa un perfil sin usar la búsqueda: cobertura, duplicados, prerrequisitos, correquisitos, cargas, niveles, extras y costo. Lo usan las pruebas como oráculo.

## Modos

- `v17_corrected` (por defecto): con poda forward-checking y pasada de respaldo.
- `v16_legacy`: orden y reglas del motor anterior, para comparar paridad.

## Cómo cambiar algo

| Quiero… | Toco |
|---|---|
| Cambiar la regla de qué semestre admite una materia | `../policy.ts` (`isTermEligible`) |
| Cambiar cómo se ordenan o comparan los planes | `profile.ts` |
| Añadir una poda | `search.ts` (`forwardCheckOk`) |
| Cambiar el presupuesto de nodos | `solve.ts` (`DEFAULT_MAX_NODES`) y `fallback.ts` (`FALLBACK_MAX_NODES`) |
| Cambiar los mensajes o el estado final | `solve.ts` (`settle`) |
| Cambiar qué comprueba el verificador | `verify.ts` |

## Pruebas

`tests/solver-v17-oracle.test.ts` (132 casos más 50 aleatorios, con verificador independiente), `solver-v16-parity.test.ts` y `stress-adversarial.test.ts`. Al partir `solver.ts` en esta carpeta se comparó el resultado viejo y el nuevo en 468 combinaciones (26 mallas, 2 modos, 3 presupuestos, 3 niveles de avance) y el JSON fue idéntico. Esa comparación no quedó como prueba permanente.
