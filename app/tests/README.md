# tests/

Pruebas unitarias con Vitest. Se corren con `npm test`.

| Archivo | Qué comprueba |
|---|---|
| `min-load.test.ts` | La carga mínima por semestre (casilla de becario): la función `termsBelowMinLoad`, el motor y el verificador con un plan sintético y con Geología, y que los historiales guardados sin la opción sigan abriendo. |
| `data-integrity.test.ts` | Que `data/planes.json` esté bien formado: códigos únicos, prerrequisitos que existen, créditos. |
| `solver-oracle.test.ts` | Que `solve()` coincida con una verificación independiente en más de 180 casos. |
| `solver-legacy-parity.test.ts` | Que el modo anterior (`legacy`) siga igual. |
| `stress-adversarial.test.ts` | Casos extremos y límite de nodos. |
| `manual-and-dual.test.ts` | Edición manual y doble programa. |
| `clean-record.test.ts` | Aviso cuando el estudiante no tiene materias perdidas. |
| `curriculum.test.ts` | La clase `Curriculum`. |
| `viewport.test.ts` | La clase `Viewport`. |
| `plan-editor.test.ts` | La clase `PlanEditor`. |
| `plan-text.test.ts` | El texto del plan que se copia. |
| `structure.test.ts` | Falla si un archivo pasa de 800 líneas y avisa de los que pasan de 400 para que alguien juzgue si se entienden de una pasada, si `domain/` importa la interfaz, si hay rutas absolutas de disco o caracteres de control, o si el código lleva comentarios. |
| `template-roundtrip.test.ts` | Que la plantilla de malla que se descarga de cualquier programa se pueda volver a importar. |

Para agregar una prueba, copia el estilo de la más parecida: nombre que describe el comportamiento y estructura preparar, actuar, verificar.
