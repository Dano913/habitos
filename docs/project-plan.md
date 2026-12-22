# Project Plan — Hábitos

## 1. Document information
- Project: Hábitos (`habitos`)
- Date: 2026-12-22
- Status: MVP completado localmente; remoto/despliegue pendiente

## Fase única — MVP (2026-12-22)
- [x] Scaffold, registro y perfil del proyecto (TASK-052).
- [x] Lógica pura de hábitos, rachas, rejilla de 7 días, persistencia y PWA.
- [x] Sync Personal OS con pairing de un solo uso, AES-GCM y conflictos.
- [x] Docs mínimas, gates (`test`, `lint`, `build`) y `pos project verify habitos` PASS.
- [x] Publicar en GitHub Pages: remoto `Dano913/habitos`, `main` y `gh-pages` publicados; URL https://dano913.github.io/habitos/ (Pages build OK, assets HTTP 200).
- [x] Recordatorios por hora (Notification API) e integración de lectura con Kova (`ironlog:ro`).


## 2. Risks and constraints
- Requisitos funcionales completos sin definir (spec 22.3): el MVP prioriza una base útil y extensible.
- Sin repositorio remoto creado aún (`local_git`); despliegue PWA pendiente de remoto y aprobación.
- Sync depende de que el PC/Tailscale estén disponibles.

## 3. Traceability
- Framework: `TASK-052`, `projects/habitos.md`, `docs/architecture/sync-service.md`.
- Gates: `.pos-quality.json` (`test`, `lint`, `build`).
