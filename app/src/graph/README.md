# graph/

El explorador de la malla: se ve el historial y el plan futuro como columnas de materias con flechas de prerrequisitos.

| Archivo | Qué hace |
|---|---|
| `layout.ts` | Calcula posiciones, columnas y flechas a partir del plan. Sin React. |
| `CurriculumExplorer.tsx` | El explorador 2D: junta los hooks y las piezas de abajo. |
| `ThreeDependencyView.tsx` | Vista 3D con Three.js; se carga solo cuando se pide. |
| [`explorer/`](explorer/README.md) | Hooks y piezas del explorador 2D. |

## Flujo

`layout.ts` produce un `ExplorerLayout` → `CurriculumExplorer.tsx` lo dibuja con `EdgeLayer`, `Minimap` e `InspectPanel`, y mueve la vista con `useCamera`.
