# graph/explorer/

Piezas de [`CurriculumExplorer.tsx`](../CurriculumExplorer.tsx).

## Clases (lógica sin pantalla, con pruebas)

| Archivo | Qué hace |
|---|---|
| `viewport.ts` | `Viewport`: posición y zoom de la vista. Cada operación (`panBy`, `zoomAt`, `fitTo`, `centeredOn`) devuelve una vista nueva. |
| `planEditor.ts` | `PlanEditor`: decide si mover una materia es posible, necesita confirmación o se aplica, y redacta el aviso. |

## Hooks (estado de React)

| Archivo | Qué maneja |
|---|---|
| `useCamera.ts` | Guarda el `Viewport`; ajusta, centra y hace zoom con rueda. |
| `useViewportPointers.ts` | Arrastrar la malla, pellizcar, arrastrar una materia a otro semestre y atajos de teclado. |
| `useMoveEditor.ts` | Usa `PlanEditor` y guarda el historial para deshacer. |
| `useFullscreen.ts` | Pantalla completa, con un respaldo en CSS. |

## Componentes (dibujo)

| Archivo | Qué dibuja |
|---|---|
| `SearchBar.tsx` | Búsqueda de materia. |
| `EditToolbar.tsx` | Editar, deshacer, restaurar y avisos. |
| `ColumnsLayer.tsx` | Columnas por semestre y cada materia. |
| `EdgeLayer.tsx` | Flechas de prerrequisitos. |
| `Minimap.tsx` | Minimapa con el área visible. |
| `InspectPanel.tsx` | Panel de la materia seleccionada. |
| `ExplorerLegend.tsx` | Leyenda de colores. |

Los componentes reciben datos y funciones por props; el estado vive en `CurriculumExplorer.tsx` y en los hooks.
