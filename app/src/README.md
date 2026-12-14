# app/src/

Código de la aplicación.

| Carpeta o archivo | Qué hace |
|---|---|
| [`domain/`](domain/README.md) | Las reglas: qué es una materia, cuándo se puede cursar, cómo se calcula el mejor plan. No usa React. |
| [`solver/`](solver/README.md) | Ejecuta el cálculo en un hilo aparte para que la pantalla no se congele. |
| [`features/`](features/README.md) | Las pantallas y ventanas que ve el estudiante. |
| [`graph/`](graph/README.md) | El explorador de la malla en 2D y 3D. |
| [`config/`](config/README.md) | Datos fijos de publicación: autores, aportes, formato de dinero. |
| [`styles/`](styles/README.md) | Hojas de estilo. |
| `assets/` | Imágenes: fotos de los autores y código QR de aportes. |
| `steps.ts` | La lista de los 7 pasos del recorrido y a qué paso lleva «Atrás». |
| `App.tsx` | Guarda el estado general y muestra el paso actual. |
| `main.tsx` | Punto de entrada. |

## Recorrido del estudiante

Bienvenida → Programa → Semestre → Historial → Configuración → Preferencias → Aportes → Resultados.
