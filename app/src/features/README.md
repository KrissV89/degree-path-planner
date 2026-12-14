# features/

Una pantalla o ventana por archivo. `App.tsx` elige cuál se muestra.

## Pasos del recorrido

| Archivo | Paso |
|---|---|
| `WelcomeScreen.tsx` | Bienvenida |
| `ProgramStep.tsx` | Elegir programa, doble programa e importar malla |
| `SemesterStep.tsx` | Semestre en el que está el estudiante |
| `HistoryStep.tsx` | Marcar materias aprobadas, perdidas o pendientes |
| `ConfigStep.tsx` | Créditos por semestre y horizonte |
| `PreferencesStep.tsx` | Parejas de materias y políticas |
| `SupportStep.tsx` | Aportes voluntarios |
| `ResultsStep.tsx` | Plan calculado, costos y explorador |

## Ventanas

| Archivo | Ventana |
|---|---|
| `LegalDialog.tsx` | Términos que se aceptan al empezar |
| `SourcesDialog.tsx` | Fuentes oficiales de cada programa |
| `ContactDialog.tsx` | Autores y correo de contacto |
| `DualNoticeDialog.tsx` | Aviso antes de comparar doble programa |

`results/` tiene las partes de la pantalla de resultados: encabezado, gráfico de carga, materias por semestre, otros planes, texto para copiar y las vistas de «buscando», «sin resultado» y «sin plan».

Los componentes reciben datos por props; las reglas viven en [`domain/`](../domain/README.md).
