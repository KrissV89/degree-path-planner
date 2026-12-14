# graph/explorer/

Piezas de [`CurriculumExplorer.tsx`](../CurriculumExplorer.tsx).

## Hooks (comportamiento)

| Archivo | Qué maneja |
|---|---|
| `useCamera.ts` | Zoom, desplazamiento, ajustar vista y centrar una materia. |
| `useMoveEditor.ts` | Mover materias a mano: validación, deshacer, restaurar y avisos de costo. |
| `useFullscreen.ts` | Pantalla completa, con un respaldo en CSS si el navegador no la permite. |

## Componentes (dibujo)

| Archivo | Qué dibuja |
|---|---|
| `EdgeLayer.tsx` | Las flechas de prerrequisitos y cuáles se resaltan. |
| `Minimap.tsx` | El minimapa con el área visible. |
| `InspectPanel.tsx` | El panel lateral de la materia seleccionada. |
| `ExplorerLegend.tsx` | La leyenda de colores. |

Los componentes solo reciben datos y funciones por props; el estado vive en `CurriculumExplorer.tsx` y en los hooks.
