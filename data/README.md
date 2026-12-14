# data/

Los datos que alimentan la aplicación. No son código.

| Archivo | Contenido |
|---|---|
| `planes.json` | Los 26 planes de estudio: materias, créditos, nivel y prerrequisitos. |
| `tarifas_2027.json` | Tarifas de referencia para el costo de créditos adicionales. |
| `source_manifest.json` | Lista de los PDF oficiales usados como fuente, con su huella SHA-256. |
| `catalogo_pendiente.json` | Programas que todavía no están cargados. |

## Forma de una materia en `planes.json`

| Campo | Significado |
|---|---|
| `id` | Código de la materia. |
| `name` | Nombre. |
| `level` | Semestre en la malla original. |
| `cr` | Créditos. |
| `req` | Prerrequisitos (códigos). |
| `core` | Correquisitos. |
| `allReq` | `true` si hay que cumplir todos los prerrequisitos; `false` si basta uno. |
| `professional` | Materia del componente profesional. |
| `fixedLevel` | La materia no se mueve de su semestre (por ejemplo, práctica profesional). |

## Cómo corregir un prerrequisito

1. Abre el PDF oficial del programa.
2. En `planes.json`, busca el programa y la materia, y cambia `req`.
3. Corre `npm test` desde `app/`.
4. Anótalo en `CHANGELOG.md`.

Si el PDF no dibuja un prerrequisito que el repo tiene, no lo quites sin confirmarlo: un prerrequisito de menos puede producir un plan que no se puede cursar.
