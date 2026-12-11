# Despliegue en Cloudflare Pages (`mallauninorte.soulspacers.com`)

Malla se despliega mediante **integración Git en Cloudflare Pages** (no GitHub Pages). GitHub aloja únicamente el código fuente y la documentación pública; Cloudflare Pages compila y sirve exclusivamente `app/dist/`.

## 1. Configuración en Cloudflare Dashboard

En **Workers & Pages → Create application → Pages → Connect to Git**:

| Parámetro | Valor |
|---|---|
| Repository | `KrissV89/degree-path-planner` (o el nombre confirmado por el propietario) |
| Production branch | `main` |
| Framework preset | `React (Vite)` |
| Root directory | `app` |
| Build command | `npm ci && npm run build` |
| Build output directory | `dist` |
| Environment variable (`NODE_VERSION`) | `22` |

> Si se publica antes de confirmar el consentimiento de las fotografías personales en `app/src/assets/`, definir además `VITE_HIDE_AUTHOR_PHOTOS=true` en las variables de entorno de Cloudflare Pages (o retirar los archivos `.webp` antes de hacer público el repositorio).

## 2. Dominio personalizado y rollback

1. En el proyecto Pages → **Custom domains → Set up a custom domain** → `mallauninorte.soulspacers.com`.
2. Verificar HTTPS activo, carga inicial, recarga en subrutas, importación/exportación JSON y cálculo de un plan sin errores en consola. No modificar registros raíz ni MX del dominio `soulspacers.com`.
3. **Rollback:** en **Deployments**, seleccionar el deployment previo validado y usar **Rollback to this deployment**.

## 3. Lista obligatoria previa a hacer público el repositorio

Antes de crear el repositorio público en GitHub o conectar Cloudflare Pages, confirmar expresamente:

1. **Permiso de coautor:** autorización y acreditación de Alejandro Villate Acevedo.
2. **Fotografías personales:** consentimiento expreso para publicar `alejandro.webp` y `enmanuel.webp` (si no consta, eliminarlas o activar `VITE_HIDE_AUTHOR_PHOTOS=true`).
3. **QR y llave Bre-B:** verificación en la aplicación bancaria real de que `donacion-20000.png` corresponde a $20.000 COP y al titular correcto de `@enmanuel742` (sin necesidad de transferir).
4. **Licencia:** aprobación de `LICENSE` (propuesta MIT solo para código propio) por ambos coautores.
5. **Revisión jurídica:** validación final de los términos de uso ampliados si se requiere cobertura adicional.
6. **Auditoría de árbol e historial git:** comprobar con `git ls-files` que no hay archivos `.pdf`, secretos.

### Comandos listos para ejecutar tras confirmación del propietario

```bash
# 1. Crear repositorio público en GitHub (desde la raíz del repo)
gh repo create KrissV89/degree-path-planner --public --description "Academic degree planner and double-major optimizer · built with AI assistance" --source=. --remote=origin --push
```
