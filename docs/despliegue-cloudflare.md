# Despliegue en Cloudflare Pages (`mallauninorte.soulspacers.com`)

Malla se despliega mediante **integración Git en Cloudflare Pages** (no GitHub Pages). GitHub aloja únicamente el código fuente y la documentación pública; Cloudflare Pages compila y sirve exclusivamente `app/dist/`.

## 1. Configuración en Cloudflare Dashboard

En **Workers & Pages → Create application → Pages → Connect to Git** (o **Workers Builds** con [`app/wrangler.jsonc`](../app/wrangler.jsonc) para Static Assets: `name = "degree-path-planner"`, `compatibility_date = "2026-12-08"`, `assets.directory = "./dist"`):

| Parameter | Value |
|---|---|
| Repository | `KrissV89/degree-path-planner` |
| Production branch | `main` |
| Framework preset | `React (Vite)` |
| Root directory | `app` |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |
| Environment variable (`NODE_VERSION`) | `22` |

## 2. Dominio personalizado y rollback

1. En el proyecto Pages → **Custom domains → Set up a custom domain** → `mallauninorte.soulspacers.com`.
2. Verificar HTTPS activo, carga inicial, recarga en subrutas, importación/exportación JSON y cálculo de un plan sin errores en consola. No modificar registros raíz ni MX del dominio `soulspacers.com`.
3. **Rollback:** en **Deployments**, seleccionar el deployment previo validado y usar **Rollback to this deployment**.
