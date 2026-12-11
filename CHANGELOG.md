# Registro de cambios

## v0.17.0 — 2026-12-11
- Migración completa del prototipo HTML a **React 19 + TypeScript estricto + Vite**.
- Motor curricular (`app/src/domain/`) con AST recursivo `ReqExpr` (`and` / `or` / `course`), poda exacta *forward-checking* y estados explícitos `SolveStatus` (`optimal`, `feasible_unproven`, `infeasible_under_model`, `incomplete_unproven`, `input_invalid`, `cancelled`, `source_pending`).
- Corrección de los bloqueantes de política de búsqueda:
  - Separación de la regla reglamentaria de 3 niveles consecutivos (`span = 3`, art. 51.d) respecto al filtro opcional de ventana `lag`/`advance`.
  - Prioridad reglamentaria factible con desplazamiento por capacidad para materias reprobadas/atrasadas (art. 51).
  - Distinción de escenarios con carga ordinaria vs. sobrecarga sujeta a autorización académica (arts. 51, 52, 65–68).
- Explorador curricular 2D accesible (trayectoria histórica + plan futuro V13, editor manual transaccional V11 compartido con el dominio) y vista 3D opcional bajo demanda (`ThreeDependencyView.tsx`) con cámara ortográfica y respaldo a 2D.
- Documentación pública de arquitectura, modelo matemático, datos/fuentes y despliegue en Cloudflare Pages.
