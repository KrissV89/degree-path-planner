# e2e/

Una prueba de navegador con Playwright que recorre la aplicación completa: términos legales, doble programa, importar malla, historial, aportes, resultados, explorador, edición manual, vista 3D, cuatro anchos de pantalla (hasta 320 px) y modo oscuro.

```bash
cd app
npm run build
npm run test:e2e
```

La primera vez en un equipo hay que bajar el navegador (unos 126 MB, se guarda fuera del proyecto): `npx playwright install chromium`.

Si Playwright no encuentra el navegador, indica uno con la variable `PLAYWRIGHT_CHROMIUM_PATH`.
