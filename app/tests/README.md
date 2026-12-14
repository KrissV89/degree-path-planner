# tests/

Pruebas unitarias con Vitest. Se corren con `npm test`.

| Archivo | Qué comprueba |
|---|---|
| `data-integrity.test.ts` | Que `data/planes.json` esté bien formado: códigos únicos, prerrequisitos que existen, créditos. |
| `solver-v17-oracle.test.ts` | Que `solve()` coincida con una verificación independiente en más de 180 casos. |
| `solver-v16-parity.test.ts` | Que el modo anterior (`v16_legacy`) siga igual. |
| `stress-adversarial.test.ts` | Casos extremos y límite de nodos. |
| `manual-and-dual.test.ts` | Edición manual y doble programa. |
| `clean-record.test.ts` | Aviso cuando el estudiante no tiene materias perdidas. |
| `curriculum.test.ts` | La clase `Curriculum`. |
| `viewport.test.ts` | La clase `Viewport`. |
| `plan-editor.test.ts` | La clase `PlanEditor`. |
| `plan-text.test.ts` | El texto del plan que se copia. |

Para agregar una prueba, copia el estilo de la más parecida: nombre que describe el comportamiento y estructura preparar, actuar, verificar.
