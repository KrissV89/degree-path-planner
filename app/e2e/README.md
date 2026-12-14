# e2e/

Una prueba de navegador con Playwright que recorre la aplicación completa: términos legales, doble programa, importar malla, historial, aportes, resultados, explorador, edición manual, vista 3D, cuatro anchos de pantalla (hasta 320 px) y modo oscuro.

```bash
cd app
npm run build
npm run test:e2e
```

Si Playwright no encuentra el navegador, indica uno con la variable `PLAYWRIGHT_CHROMIUM_PATH`.
