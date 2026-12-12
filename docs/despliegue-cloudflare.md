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

## 3. Lista de verificación previa a publicación (estado al 2026-12-11)

1. **Permiso de coautor:** confirmado por el propietario para Alejandro Villate Acevedo.
2. **Fotografías personales:** confirmada la publicación de `alejandro.webp` y `enmanuel.webp`.
3. **QR y llave Bre-B:** confirmados por el propietario (`donacion-20000.png` de $20.000 COP y llave `@enmanuel742`).
4. **Licencia:** **PolyForm Noncommercial License 1.0.0** incorporada en [`LICENSE`](../LICENSE) (gratuita para investigación/educación/uso personal; licencia comercial paga para empresas).
5. **Revisión jurídica:** validación profesional externa de términos ampliados queda como mejora opcional si se amplían funciones.
6. **Auditoría de árbol e historial git:** árbol verificado sin archivos `.pdf` ni secretos.

### Comandos listos para ejecutar tras confirmación del propietario

```bash
# 1. Crear repositorio público en GitHub (desde la raíz del repo)
gh repo create KrissV89/degree-path-planner --public --description "Academic degree planner and double-major optimizer · built with AI assistance" --source=. --remote=origin --push
```
