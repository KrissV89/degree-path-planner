# Malla

Planificador académico para estudiantes. Registras lo que aprobaste y lo que perdiste, y Malla reparte el resto por semestre con la menor cantidad posible de créditos extra. También dibuja la malla con sus dependencias en 2D y 3D y te deja mover materias a mano, con el plan validado en cada cambio.

Es un proyecto estudiantil independiente. No pertenece a la Universidad del Norte y no reemplaza a coordinación académica, Registro ni Tesorería.

Sitio previsto: https://mallauninorte.soulspacers.com (estático, en Cloudflare Pages).

## Qué cubre

- **Programas cargados:** 21 de 29 pregrados (27 variantes en [`data/planes.json`](data/planes.json)):
  - **23 variantes habilitadas para simulación:** Ciencia de Datos, Ingeniería Eléctrica, Ingeniería Electrónica, Doble Programa Eléctrica–Electrónica, Ingeniería Industrial, Matemáticas (énfasis Ingeniería Mecánica, Ciencias de la Computación y Economía), Ingeniería de Sistemas y Computación, Ingeniería Civil, Ingeniería Mecánica, Administración de Empresas (rutas BER1 y BER2), Negocios Internacionales, Economía, Ciencia Política y Gobierno, Relaciones Internacionales, Comunicación Social y Periodismo, Lenguas Modernas y Cultura, Diseño Gráfico, Diseño Industrial, Arquitectura y Geología.
  - **4 variantes en modo solo historial (cálculo deshabilitado):** Contaduría Pública (BER1 y BER2) y Licenciatura en Educación Infantil (cohortes 2026-1 y 2026-2).
  - **8 programas pendientes:** listados en [`data/catalogo_pendiente.json`](data/catalogo_pendiente.json).

## Qué no hace

- Minimiza créditos extra y su costo de referencia 2027. Si marcas que eres becario, además exige al menos 14 créditos en cada semestre que curses, salvo el último. No certifica nada como óptimo institucional.
- No incluye matrícula ordinaria, periodos intersemestrales, horarios, cupos ni trámites de grado.
- Los créditos adicionales y las excepciones de carga necesitan autorización académica (Reglamento de Estudiantes, arts. 51, 52 y 65–68).
- Si la búsqueda llega a 2 000 000 de nodos, el estado es `feasible_unproven` o `incomplete_unproven`: hay un plan o no, pero sin garantía de ser el mejor.

## Correrlo

Necesitas Node.js 22 o superior ([`.nvmrc`](.nvmrc)).

```bash
cd app
npm ci
npm run dev
```

Para comprobarlo todo:

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

El resultado de `npm run build` queda en `app/dist/`. Es estático: sin servidor, base de datos ni cuentas.

## Dónde está cada cosa

Cada carpeta de código y datos tiene un `README.md` con su contenido. Para leer el código en orden:

1. [`data/`](data/README.md): los planes de estudio. Todo parte de ahí.
2. [`app/src/domain/`](app/src/domain/README.md): las reglas y el buscador del mejor plan.
3. [`app/src/features/`](app/src/features/README.md): las pantallas del recorrido.
4. [`app/src/graph/`](app/src/graph/README.md): el explorador de la malla.
5. [`app/tests/`](app/tests/README.md) y [`app/e2e/`](app/e2e/README.md): las pruebas.

```text
app/        aplicación React, TypeScript y Vite
data/       planes curriculares, catálogo pendiente, tarifas 2027 y manifiesto de fuentes
docs/       arquitectura, modelo matemático, reglas, datos y despliegue
.github/    integración continua
```

Más detalle: [arquitectura](docs/arquitectura.md), [modelo matemático](docs/modelo-matematico.md), [reglas de política](docs/reglas-de-politica.md), [datos y fuentes](docs/datos-y-fuentes.md), [despliegue](docs/despliegue-cloudflare.md), [cómo aportar](CONTRIBUTING.md), [cambios](CHANGELOG.md), [seguridad y privacidad](SECURITY.md).

## Hecho con asistencia de IA

La IA migró el prototipo HTML y JavaScript a React, TypeScript y Vite, escribió el motor de búsqueda, las pruebas, la vista 3D y la documentación. Las personas decidieron el diseño del recorrido, los términos de uso, el flujo de aportes voluntarios, qué planes se cargan y cuándo se publica.

Está verificado con el compilador en modo estricto, pruebas unitarias contra un oráculo independiente del motor, pruebas de estrés y un recorrido completo en Chromium a 320, 390, 768 y 1280 px, en claro y oscuro.

No está verificado:

- La validez reglamentaria caso por caso con la coordinación de cada programa.
- La lectura del QR bancario y de la llave Bre-B en una app de banco.
- El uso en celulares iOS y Android reales, ni con lectores de pantalla.
- Una revisión jurídica independiente de los términos de uso.

## Autoría y licencia

- **Autores:** Alejandro Villate Acevedo (Ingeniería Eléctrica e Ingeniería Electrónica, 6.º semestre) y Enmanuel David Diaz Molinares (Ciencia de Datos, 6.º semestre).
- **Contacto:** `enma.university@gmail.com` · licenciamiento comercial: `edmolinares@soulspacers.com`.
- **Licencia:** **PolyForm Noncommercial License 1.0.0** ([`LICENSE`](LICENSE)). El uso personal, académico, educativo y de investigación sin ánimo de lucro es gratuito; cualquier uso comercial o empresarial requiere licencia comercial paga por separado. Esta licencia aplica únicamente al código propio del repositorio (`app/` y configuración de build/CI); los planes curriculares (`data/`), dependencias de terceros, fotografías personales y el QR bancario conservan los derechos y condiciones de sus respectivos titulares.
