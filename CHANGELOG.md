# Registro de cambios

## Sin publicar
- Prerrequisitos y correquisitos de Ingeniería Eléctrica, Electrónica y Doble programa corregidos con la malla actualizada por su autor (22 materias; las flechas de la malla original se habían leído mal). Los demás datos no cambian.
- Aviso en resultados para quien no marcó materias perdidas (no aplica al doble programa).
- Cinco prerrequisitos corregidos contra las flechas de los PDF oficiales: EST1022 (Economía, sin MAT1031), INV4536 (Ciencia Política, tras POL4529), SCO4025, SCO4110 e INV0029 (Relaciones Internacionales).

- Refactor interno sin cambios visibles: el explorador se divide en hooks y componentes, clases `Curriculum`, `Viewport` y `PlanEditor`, resultados en componentes y mapa del código en el README.

## v0.17.0 — 2026-12-11
- Migración completa del prototipo HTML a **React 19 + TypeScript estricto + Vite**.
- Motor curricular (`app/src/domain/`) con AST recursivo `ReqExpr` (`and` / `or` / `course`), poda exacta *forward-checking* y estados explícitos `SolveStatus` (`optimal`, `feasible_unproven`, `infeasible_under_model`, `incomplete_unproven`, `input_invalid`, `cancelled`, `source_pending`).
- Corrección de los bloqueantes de política de búsqueda:
  - Separación de la regla reglamentaria de 3 niveles consecutivos (`span = 3`, art. 51.d) respecto al filtro opcional de ventana `lag`/`advance`.
  - Prioridad reglamentaria factible con desplazamiento por capacidad para materias reprobadas/atrasadas (art. 51).
  - Distinción de escenarios con carga ordinaria vs. sobrecarga sujeta a autorización académica (arts. 51, 52, 65–68).
- Explorador curricular 2D accesible (trayectoria histórica + plan futuro V13, editor manual transaccional V11 compartido con el dominio) y vista 3D opcional bajo demanda (`ThreeDependencyView.tsx`) con cámara ortográfica y respaldo a 2D.
- Documentación pública de arquitectura, modelo matemático, datos/fuentes y despliegue en Cloudflare Pages.
