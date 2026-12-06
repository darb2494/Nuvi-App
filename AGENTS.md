# Nuvi — Instrucciones del Proyecto

## Regla permanente de validación y publicación automática

Cada vez que se complete una tarea en el proyecto y la compilación pase con 0 errores:

1. Ejecutar `cd web && npx oxlint src/` y `cd web && npm run build` para confirmar `0` errores.
2. Preparar los archivos del proyecto modificados/creados con `git add` (evitando explícitamente archivos locales sensibles no versionados como `recovery-codes.txt`, `.env` o credenciales locales).
3. Ejecutar `git commit` con un mensaje descriptivo claro.
4. Ejecutar `git push` hacia `origin/main` de forma automática para publicar en Vercel sin esperar confirmación manual adicional.

## Reglas clínicas y de aislamiento

- No modificar fórmulas clínicas validadas (ISAK, Plan Nutricional, Dietocálculo SMAE) salvo instrucción explícita.
- Mantener la estructura Print Table (`thead`, `tbody`, `tfoot`) y `isAnimationActive={false}` en `DossierIntegralPrint.jsx`.
- Mantener los textos visibles para usuario y paciente bajo el nombre estándar **Lista de Intercambios de Alimentos** (sin menciones a "UCV").
