# Modelo matemático y reglas del motor

> **Alcance:** Este documento describe el modelo formal implementado en `app/src/domain/`. No certifica optimalidad institucional ni sustituye la validación con coordinación académica, Registro o Tesorería.

## 1. Conjuntos, parámetros y variables

- $P$: conjunto de materias pendientes con estado distinto de `passed` / `assumed` (o `unknown` cuando `assume = false`).
- $T = (t_1, \dots, t_n)$: secuencia ordenada de periodos futuros seleccionados.
- Para cada materia $i \in P$: créditos $c_i \in \mathbb{Z}_{\ge 0}$, nivel curricular $\ell_i \in \{1, \dots, N\}$, AST de prerrequisitos $\text{Req}_i$ (`ReqExpr`) y correquisitos $\text{Core}_i$.
- Para cada periodo $k \in \{1, \dots, n\}$: cupo incluido en matrícula $B_k \in \mathbb{Z}_{\ge 0}$, máximo matriculable $M_k \in \mathbb{Z}_{\ge 0}$ y tarifa marginal de referencia $p_k \in \mathbb{Z}_{\ge 0}$ (COP/crédito).
- Variable de decisión: $x_{i,k} \in \{0,1\}$ indica si la materia $i$ se asigna al periodo $k$, con $\sum_{k=1}^n x_{i,k} = 1$ para todo $i \in P$.

## 2. Cargas, extracréditos, costo marginal y piso teórico

Para cada periodo $k$:

$$L_k = \sum_{i \in P} c_i x_{i,k}, \qquad E_k = \max(0, L_k - B_k), \qquad C = \sum_{k=1}^n p_k E_k$$

El piso teórico de extracréditos sobre el horizonte es:

$$\underline{E} = \max\left(0, \sum_{i \in P} c_i - \sum_{k=1}^n B_k\right)$$

**Diferencia entre magnitudes:** $C$ es únicamente el **costo marginal estimado de extracréditos**, no el valor total de matrícula ordinaria. Los créditos incluidos no utilizados ($\max(0, B_k - L_k)$) no se transfieren entre periodos ni generan saldo monetario.

## 3. Restricciones de factibilidad

1. **Capacidad por periodo:** $L_k \le M_k$ para todo $k$.
2. **Rango curricular por periodo (art. 51.d, Reglamento de Estudiantes julio de 2026):** para todo periodo $k$ con al menos una materia asignada ($S_k \neq \emptyset$),
   $$\max_{i \in S_k} \ell_i - \min_{i \in S_k} \ell_i + 1 \le \text{span} \quad (\text{por defecto } \text{span} = 3).$$
   En el modo vigente (`corrected`), el filtro rígido de distancia al número de semestre real (`[t - lag, t + advance]`) está **desactivado por defecto** (`enforceWindow: false`) para no rechazar planes válidos cuyas materias caben en una ventana de 3 niveles consecutivos (caso 1 del ejemplo 2). El código mide el ancho, no la contigüidad: los niveles {1, 3} pasan.
3. **Prerrequisitos (`ReqExpr`):** cada nodo del AST (`course`, `and`, `or`) exige que el curso requerido quede asignado en un periodo estrictamente anterior ($a < k$, o $-1$ si ya fue aprobado).
4. **Correquisitos:** todo $r \in \text{Core}_i$ debe quedar asignado en $a \le k$.
5. **Restricciones específicas y pines:** `fixedLevel`, `professional === 'forbid'` ($\ell_i \le t_k$ si es electiva profesional), `project` (`INV9732` en su nivel) y `pins[i] = t_k`.
6. **Prioridad reglamentaria factible (art. 51, `priority = true`):** una asignación se rechaza solo si existe una materia reprobada (`failed`) o atrasada ($\ell_a < t_b$) asignada después de un periodo $b$ donde ya es elegible y cumple sus requisitos, **y** además:
   - cabe directamente en $b$ sin desplazar materias ($L_b + c_a \le M_b$ y $\text{span}(S_b \cup \{a\}) \le \text{span}$), **o**
   - al retirar de $S_b$ únicamente las materias de prioridad estrictamente menor que $a$ (cerrando correquisitos de las retenidas), queda capacidad y rango suficiente para incluir $a$ (caso 2 del ejemplo 2).

7. **Carga mínima por semestre (`minLoad`, opcional):** si `minLoad = m > 0`, todo periodo registrado ($L_k > 0$) distinto del último registrado cumple $L_k \ge m$. El último queda exento porque solo contiene lo que falta. El valor $m = 14$ lo activa la casilla "Soy becario" y es una condición que declara la persona: no figura en el Reglamento de Estudiantes (julio de 2026), cuyo art. 65 fija la carga normal de pregrado entre 8 y 19 créditos y cuyo art. 68 la fija entre 7 y 17 para Ingenierías desde 2010-10. La regla se aplica al registrar un perfil completo (`search.ts`, `fallback.ts`) y la revisa el verificador independiente (`verify.ts`); el editor manual no la bloquea.

## 4. Función objetivo lexicográfica y estados de búsqueda

Los perfiles agrupados por vector de cargas $(L_1, \dots, L_n)$ se ordenan lexicográficamente por:

1. Total de extracréditos: $\sum_k E_k$
2. Costo marginal total: $C$
3. Penalización ponderada por preferencias de materias juntas incumplidas (`pair.penalty`)
4. Electivas profesionales adelantadas cuando `professional === 'prefer'`
5. Pico máximo de extracréditos: $\max_k E_k$
6. Extracréditos del primer periodo futuro: $E_1$
7. Suma de adelantos $\sum_i \max(0, \ell_i - t(i))$
8. Suma de atrasos $\sum_i \max(0, t(i) - \ell_i)$

Cuando se alcanza el límite de 2.000.000 de nodos, el motor devuelve `feasible_unproven` (si halló al menos una distribución válida, usando en caso extremo una pasada constructiva acotada de 50.000 nodos) o `incomplete_unproven` (si no halló ninguna), **nunca** `infeasible_under_model`. Todo perfil con $E_k > 0$, `priority = false` o `span > 3` marca `authorizationRequired = true` conforme a los arts. 51, 52 y 65–68 del Reglamento de Estudiantes.

## 5. Trazabilidad fórmula → código → prueba → fuente

| Concepto / Regla | Símbolo en código | Prueba que lo verifica | Fuente / Naturaleza |
|---|---|---|---|
| Cargas, extras y costo $C$ | `solve`, `evaluateManualPlan` (`solver/`, `manualPlan.ts`) | `solver-legacy-parity.test.ts`, `manual-and-dual.test.ts` | Modelo marginal · Tesorería 2027 (`tarifas_2027.json`) |
| AST `ReqExpr` y ciclos OR | `courseReqAst`, `orderPendingCourses` (`requirements.ts`) | `solver-oracle.test.ts` | Mallas curriculares (`planes.json`) |
| Regla de 3 niveles consecutivos (sin `lag` rígido) | `isTermEligible` (`policy.ts`) | `solver-oracle.test.ts` (plan que el filtro anterior rechazaba) | Reglamento julio 2026, art. 51.d |
| Prioridad factible de reprobadas/atrasadas | `findPriorityViolation` (`policy.ts`) | `solver-oracle.test.ts` (materias perdidas repartidas + desplazamiento) | Reglamento julio 2026, art. 51 (política conservadora) |
| Sobrecarga sujeta a autorización | `computeProfileMetadata` (`policy.ts`) | `solver-oracle.test.ts`, `stress-adversarial.test.ts` | Reglamento julio 2026, arts. 51, 52, 65–68 |
| Estados de búsqueda y poda exacta | `solve` (`solver/`) | `solver-oracle.test.ts` (casos curriculares + 50 aleatorios con semilla) | Guardarraíl computacional |
| Doble programa y tarifa especial | `summarize`, `solveConfirmedDual` (`dual.ts`) | `manual-and-dual.test.ts` | Admisiones + Disposiciones financieras cap. III 3.1 + Tesorería 2027 |

## 6. Ejemplos numéricos verificables a mano

### Ejemplo 1: dos periodos con extracréditos y tarifa COP
Supón un plan con cupo incluido $B_1 = B_2 = 17$ CR, máximo $M_1 = M_2 = 21$ CR, tarifa $p_1 = p_2 = \$1.019.600$ COP y 36 créditos pendientes:
- **Distribución A:** $L_1 = 19$, $L_2 = 17 \Rightarrow E_1 = 2, E_2 = 0 \Rightarrow \sum E_k = 2$, $C = 2 \times 1.019.600 = \$2.039.200$ COP.
- **Distribución B:** $L_1 = 18$, $L_2 = 18 \Rightarrow E_1 = 1, E_2 = 1 \Rightarrow \sum E_k = 2$, $C = \$2.039.200$ COP, pero menor pico ($\max E_k = 1 < 2$) y menor $E_1 = 1 < 2$, por lo que gana en el desempate lexicográfico.
- **Piso teórico:** $\underline{E} = \max(0, 36 - 34) = 2$ CR (alcanzado).

### Ejemplo 2: bloqueo por prerrequisito y los dos casos que el modo `legacy` rechaza
1. **Prerrequisito:** si `B` (3 CR) requiere `A` (3 CR), `A` y `B` no pueden cursarse en el mismo periodo $t_1$; `evaluateManualPlan` rechaza `{ A: 1, B: 1 }` indicando que `B` requiere cursar antes `A`.
2. **Caso 1, filtro de ventana:** estudiante en 5.º semestre ($t_1 = 5$) con dos materias pendientes de nivel 1 y 2 (3 CR cada una) y cupo 6. Su rango es $2 - 1 + 1 = 2 \le 3$ (cumple art. 51.d). El modo `legacy` devolvía 0 planes por `lag = 2` ($1 < 5 - 2$); `corrected` devuelve 1 plan válido.
3. **Caso 2, materias perdidas repartidas:** dos materias reprobadas de 3 CR en dos periodos de máximo 3 CR cada uno ($t_1=2, t_2=3$). El modo `legacy` exigía ambas en el primer periodo (`repeat = true`), devolviendo 0 planes; `corrected` permite distribuir una en cada periodo (`count = 2`) porque al evaluar prioridad en $t_1$, ya está ocupado por otra materia reprobada de 3 CR y no cabe una segunda.
