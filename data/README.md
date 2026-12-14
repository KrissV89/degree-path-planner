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

## Cómo agregar un programa

1. En la app, entra a «¿Qué estudias?» → «Descargar formato de malla». Es una plantilla con la forma exacta que acepta la importación.
2. Llena `name`, `version` (cohorte), `n` (semestres), `cover` (créditos que cubre la matrícula base), `price` (valor por crédito adicional) y `source` (el documento oficial).
3. Escribe las materias con los campos de la tabla de arriba, copiando códigos y créditos del PDF oficial.
4. Pruébala con «Importar malla propia». Si algo está mal, el mensaje dice qué materia falla.
5. Para incluirla en el repo, añade el programa a `planes.json` con una clave nueva y corre `npm test` desde `app/`: la integridad de los datos se revisa ahí.
6. Cada programa nuevo necesita su PDF oficial como fuente y una línea en `CHANGELOG.md`.
