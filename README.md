# Malla — Planificador académico y explorador de doble programa

> **Sitio previsto:** https://mallauninorte.soulspacers.com (despliegue estático en Cloudflare Pages)

Malla es una aplicación web independiente para estudiantes universitarios que permite registrar materias aprobadas y perdidas, simular distribuciones de carga por semestre minimizando los extracréditos marginales, explorar dependencias curriculares en 2D/3D y editar manualmente el calendario resultante con validación inmediata.

**Aviso importante:** Malla es un prototipo estudiantil independiente. No pertenece a la Universidad del Norte ni sustituye la asesoría de coordinación académica, Registro o Tesorería.

---

## Cobertura actual y límites del motor

- **Programas cargados:** 20 de 29 pregrados (26 variantes en [`data/planes.json`](data/planes.json)):
  - **22 variantes habilitadas para simulación:** Ciencia de Datos, Ingeniería Eléctrica, Ingeniería Electrónica, Doble Programa Eléctrica–Electrónica, Ingeniería Industrial, Matemáticas (énfasis Ingeniería Mecánica, Ciencias de la Computación y Economía), Ingeniería de Sistemas y Computación, Ingeniería Civil, Ingeniería Mecánica, Administración de Empresas (rutas BER1 y BER2), Negocios Internacionales, Economía, Ciencia Política y Gobierno, Relaciones Internacionales, Comunicación Social y Periodismo, Lenguas Modernas y Cultura, Diseño Gráfico, Diseño Industrial y Arquitectura.
  - **4 variantes en modo solo historial (cálculo deshabilitado):** Contaduría Pública (BER1 y BER2) y Licenciatura en Educación Infantil (cohortes 2026-1 y 2026-2).
  - **9 programas pendientes:** listados en [`data/catalogo_pendiente.json`](data/catalogo_pendiente.json).
- **Límites explícitos:**
  - El optimizador minimiza **extracréditos marginales** y su costo de referencia 2027 bajo un modelo formal explícito. **No** presenta sus resultados como óptimo institucional certificado.
  - **No** incluye valor de matrícula ordinaria, periodos intersemestrales, horarios, oferta real de cupos ni trámites de grado.
  - Los créditos adicionales o excepciones de carga requieren autorización académica conforme al Reglamento de Estudiantes (arts. 51, 52 y 65–68).
  - Las búsquedas que alcanzan el guardarraíl de 2.000.000 de nodos devuelven estado `feasible_unproven` o `incomplete_unproven` y nunca certifican optimalidad.

---

## Instalación, pruebas y compilación desde un clon limpio

Requiere Node.js 22+ (ver [`.nvmrc`](.nvmrc)) y npm.

```bash
cd app
npm ci
npm run typecheck
npm test
npm run build
npm run preview
```

Para ejecutar las pruebas de navegador E2E sobre el build compilado:

```bash
cd app
npm run test:e2e
```

La aplicación compilada queda en `app/dist/` y es 100 % estática (no requiere backend, base de datos ni cuentas).

---

## Cómo leer el código

Orden sugerido para entender el proyecto:

1. `data/planes.json`: los planes de estudio (materias, créditos, prerrequisitos). Todo parte de aquí.
2. `app/src/domain/types.ts` y `curriculum.ts`: qué es una materia, un plan y el estado del estudiante; `Curriculum` responde preguntas sobre un plan.
3. `app/src/domain/solver.ts`: el buscador del mejor plan (lee primero el comentario de `solve`). Sus reglas están en `policy.ts` y `requirements.ts`.
4. `app/src/steps.ts` y `app/src/App.tsx`: los 7 pasos de la pantalla y el estado general.
5. `app/src/graph/CurriculumExplorer.tsx`: el explorador. Su lógica está en hooks (`explorer/useCamera`, `useMoveEditor`, `useFullscreen`) y su dibujo en piezas (`EdgeLayer`, `Minimap`, `InspectPanel`, `ExplorerLegend`).
6. `app/tests/`: pruebas unitarias; `app/e2e/`: recorrido completo en navegador.

---

## Estructura del repositorio

```text
.
├── app/                         # Aplicación React + TypeScript + Vite
│   ├── src/
│   │   ├── domain/              # Dominio puro, AST de requisitos, solver, validador manual y dual
│   │   ├── solver/              # Web Worker y hook de ejecución/cancelación
│   │   ├── graph/               # Layout por columnas, explorador 2D SVG y vista 3D lazy (Three.js)
│   │   │   └── explorer/        # Piezas del explorador: flechas, minimapa, panel de materia, leyenda
│   │   ├── features/            # Recorrido guiado y diálogos legales/fuentes
│   │   ├── config/              # Configuración de medios y formato local
│   │   └── styles/              # Hojas de estilo con tokens claro/oscuro y movimiento reducido
│   ├── tests/                   # Pruebas unitarias, paridad V16, oráculo independiente V17 y stress tests
│   └── e2e/                     # Pruebas E2E con Playwright
├── data/                        # Planes curriculares, catálogo pendiente, tarifas 2027 y manifiesto
├── docs/                        # Arquitectura, modelo matemático, datos/fuentes y despliegue
└── .github/workflows/ci.yml     # Integración continua (typecheck, test, build)
```

---

## Documentación técnica

- [Arquitectura de la aplicación](docs/arquitectura.md)
- [Modelo matemático y reglas del motor](docs/modelo-matematico.md)
- [Datos, fuentes y guía de contribución](docs/datos-y-fuentes.md)
- [Despliegue en Cloudflare Pages y lista previa a publicación](docs/despliegue-cloudflare.md)
- [Registro de cambios](CHANGELOG.md) · [Seguridad y privacidad](SECURITY.md)

---

## Hecho con asistencia de IA

- **Qué hizo la IA:** migró el prototipo HTML/JS a React, TypeScript y Vite; implementó el AST de requisitos `ReqExpr`, la poda exacta *forward-checking*, las correcciones a los dos contraejemplos de política de la auditoría previa, la vista 3D bajo demanda con Three.js, las suites de oráculo independiente y Playwright, y la documentación técnica.
- **Qué revisaron y decidieron personas:** el diseño del recorrido centrado en estudiantes, las decisiones de producto (términos de uso, flujo de aportes voluntarios con QR fijo de $20.000 COP y llave Bre-B, acceso inmediato sin pago), la selección de planes y el control de publicación.
- **Qué se verificó:**
  - `tsc --noEmit` sin errores en modo estricto.
  - Paridad 84/84 en modo heredado y verificación exacta en 84 casos curriculares + 50 instancias aleatorias con semilla frente a un oráculo cartesiano independiente escrito desde cero en [`app/tests/solver-v17-oracle.test.ts`](app/tests/solver-v17-oracle.test.ts).
  - Stress tests sobre los 14 planes habilitados (desde 1.er semestre e historiales irregulares) y entradas adversarias.
  - Flujo completo renderizado en Chromium headless (`320`, `390`, `768`, `1280` px, claro/oscuro) y reproducibilidad de `app/dist/` desde un clon git limpio.
- **Qué no se verificó:**
  - Validez reglamentaria caso por caso con coordinación académica de cada programa.
  - Lectura real del código QR bancario y titular de la llave Bre-B en una aplicación bancaria.
  - Pruebas en dispositivos táctiles físicos iOS/Android o con lectores de pantalla.
  - Revisión jurídica profesional independiente de las cláusulas ampliadas de los términos de uso.

---

## Autoría y licencia

- **Autores:** Alejandro Villate Acevedo (Ingeniería Eléctrica e Ingeniería Electrónica, 6.º semestre) y Enmanuel David Diaz Molinares (Ciencia de Datos, 6.º semestre).
- **Contacto:** `enma.university@gmail.com` · licenciamiento comercial: `edmolinares@soulspacers.com`.
- **Licencia:** **PolyForm Noncommercial License 1.0.0** ([`LICENSE`](LICENSE)). El uso personal, académico, educativo y de investigación sin ánimo de lucro es gratuito; cualquier uso comercial o empresarial requiere licencia comercial paga por separado. Esta licencia aplica únicamente al código propio del repositorio (`app/` y configuración de build/CI); los planes curriculares (`data/`), dependencias de terceros, fotografías personales y el QR bancario conservan los derechos y condiciones de sus respectivos titulares.
