# app/

La aplicación web: React 19, TypeScript y Vite. Es estática: no tiene servidor ni base de datos; todo se calcula en el navegador del estudiante.

| Qué | Dónde |
|---|---|
| Código de la aplicación | [`src/`](src/README.md) |
| Pruebas unitarias | [`tests/`](tests/README.md) |
| Prueba de navegador de punta a punta | [`e2e/`](e2e/README.md) |
| Configuración de despliegue | `wrangler.jsonc` |
| Configuración de Vite, TypeScript y Playwright | `vite.config.ts`, `tsconfig.json`, `playwright.config.ts` |

## Comandos

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run typecheck` | Revisar tipos |
| `npm test` | Pruebas unitarias |
| `npm run build` | Compilar a `dist/` |
| `npm run test:e2e` | Prueba de navegador (compila antes con `npm run build`) |
