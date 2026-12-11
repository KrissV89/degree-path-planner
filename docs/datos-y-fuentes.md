# Datos, fuentes y guía de contribución

## 1. Esquemas en `data/`

- [`data/planes.json`](../data/planes.json): diccionario `{ [planId]: ProgramPlan }`. Cada curso contiene `id`, `name`, `level`, `cr`, `req` (`string[]`), `core` (`string[]`, opcional), `allReq` (`boolean`, opcional; si falta, se interpreta como `false`/OR para preservar `ELP8124` en `datos`), `professional` (`boolean`), `fixedLevel` (`boolean`, opcional).
- [`data/catalogo_pendiente.json`](../data/catalogo_pendiente.json): 17 programas aún no habilitados con su enlace oficial y estado de incorporación.
- [`data/tarifas_2027.json`](../data/tarifas_2027.json): referencias de Tesorería 2027 (página 2 del documento oficial de derechos pecuniarios).
- [`data/source_manifest.json`](../data/source_manifest.json): inventario SHA-256 de los PDFs consultados localmente (los PDFs originales de terceros no se redistribuyen en el repositorio público).

## 2. Cobertura conciliada de planes

| Estado | Cantidad | Programas / Variantes |
|---|---:|---|
| Habilitados para simulación | 14 | `datos`, `electrica`, `electronica`, `doble_programa` (Eléctrica–Electrónica), `industrial`, `mat_mecanica`, `mat_computacion`, `mat_economia`, `sistemas`, `civil`, `mecanica`, `admin_ber1`, `admin_ber2`, `negocios` |
| Solo historial (bloqueados) | 4 | `contaduria_ber1`, `contaduria_ber2`, `educacion_2026_1`, `educacion_2026_2` |
| Pendientes en catálogo | 17 | Biomédica, Geología, Economía, Medicina, Odontología, Enfermería, Derecho, Ciencia Política, Relaciones Internacionales, Psicología, Comunicación Social, Arquitectura, Diseño Gráfico, Diseño Industrial, Filosofía, Lenguas Modernas, Música |

**Convenciones de identidad:**
- Las rutas de inglés `BER1` / `BER2` en Administración y Contaduría se modelan como variantes separadas y en la interfaz se muestran con el primer curso de inglés correspondiente.
- Electivas o énfasis sin código oficial en el PDF (p. ej. Negocios Internacionales, Educación Infantil) usan identificadores internos estables y se marcan como tales.
- Para obtener los documentos oficiales directamente, consulta el portal de [Carreras Uninorte](https://www.uninorte.edu.co/carreras) y el [Reglamento de Estudiantes (julio 2026)](https://guayacan02.uninorte.edu.co/normatividad_interna/upload/File/reglamento-de-estudiantes-julio-2026.pdf).

## 3. Guía de contribución y pruebas

1. **Reproducir un escenario sin historial privado:**
   - Instala y ejecuta en `app/`: `npm ci`, `npm test` y `npm run dev`.
   - También puedes importar una malla JSON propia desde la pantalla `¿Qué estudias?` → `Importar malla en formato JSON`.
2. **Añadir o corregir una malla en `data/planes.json`:**
   - Mantén créditos por semestre y total conciliados con el documento oficial; no inventes códigos ni homologaciones.
   - Ejecuta `npm test` en `app/` para validar integridad de IDs, referencias `req`/`core` y cumplimiento contra `verifyScheduleIndependent`.
3. **Actualizar tarifas:**
   - Edita `data/tarifas_2027.json` y el campo `price` de los planes afectados en `data/planes.json`, citando el documento oficial de Tesorería y su fecha.
4. **Reportar una discrepancia:**
   - Abre un issue o escribe a `enma.university@gmail.com` indicando carrera, cohorte, materias marcadas y enlace al plan oficial (sin enviar historias académicas personales).
