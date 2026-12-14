# Cómo aportar

De cero a tu primer cambio.

## 1. Poner el proyecto a andar

Necesitas Node.js 22 o más y npm.

```bash
cd app
npm ci
npm run dev
```

Se abre en http://localhost:5173.

## 2. Saber dónde está cada cosa

Cada carpeta tiene un `README.md` que dice qué contiene.

| Quiero… | Mira |
|---|---|
| Corregir una materia o un prerrequisito | [`data/`](data/README.md) |
| Entender cómo se calcula el plan | [`app/src/domain/`](app/src/domain/README.md) |
| Cambiar una pantalla | [`app/src/features/`](app/src/features/README.md) |
| Cambiar el explorador de la malla | [`app/src/graph/`](app/src/graph/README.md) |
| Agregar una prueba | [`app/tests/`](app/tests/README.md) |

## 3. Cambios típicos

**Corregir un prerrequisito.** Edita `data/planes.json`, compara con el PDF oficial del programa y corre `npm test`. Anota el cambio en `CHANGELOG.md`.

**Agregar un programa.** Sigue [`data/README.md`](data/README.md). Cada programa nuevo necesita su PDF como fuente.

**Cambiar la interfaz.** Edita el componente en `app/src/features/`, abre la app y revisa en móvil (390 px) y en modo oscuro.

## 4. Antes de abrir un Pull Request

Desde `app/`:

```bash
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Todo debe pasar. La integración continua corre las tres primeras; `test:e2e` se ejecuta en tu máquina, después de `npm run build`, con Chromium instalado (o su ruta en `PLAYWRIGHT_CHROMIUM_PATH`). Si tu cambio toca el cálculo del plan, el oráculo independiente de `app/tests/` te dirá si rompiste algo.

## 5. Reglas del repo

- Un cambio por Pull Request, con un mensaje claro de qué y por qué.
- No subas PDFs ni datos personales de estudiantes.
- La explicación va en los `README.md`; el código se queda sin comentarios.
- La licencia es [PolyForm Noncommercial 1.0.0](LICENSE): el uso comercial no está permitido.
