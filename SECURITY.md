# Seguridad y privacidad

## Privacidad de los datos académicos
- Malla se ejecuta íntegramente en el navegador del usuario (`app/dist/`).
- No existe backend, autenticación, telemetría ni envío automático de historiales académicos o preferencias.
- La aceptación de términos (`malla-terms-acceptance`), los planes importados localmente (`malla-custom-plans-v1`) y el historial por carrera (`malla-public-v4:<plan>`) se guardan únicamente en `localStorage`.

## Reporte de vulnerabilidades o errores
Si detectas un problema de seguridad, un error en el cálculo o una inconsistencia en una malla curricular, escribe a `enma.university@gmail.com` sin adjuntar historias académicas identificables ni datos personales de terceros.
