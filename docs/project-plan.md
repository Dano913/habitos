# Project Plan — Cadence (Hábitos, Tiempo y Tareas v2)

## 1. Document information
- **Project:** Cadence (repo/scope `habitos`)
- **Date:** 2026-12-28
- **Branch:** `main` (publicado en `gh-pages`: https://dano913.github.io/habitos/)

## 2. Roadmap y estado

### MVP v1 (2026-12-22)
- [x] MVP PWA vanilla con hábitos, rachas, sync cifrado y publicación en GitHub Pages (`50a35d2`).

### v2 — Fase A: Núcleo de dominio y UI (2026-12-27)
- [x] Rama `feat/v2-habitos-tiempo-tareas` y stack React 19 + TypeScript + Vite + `lucide-react` + `vitest` + `oxlint`.
- [x] `.pos-quality.json` actualizado con gates `lint`, `typecheck`, `test`, `build`.
- [x] Dominio puro en `src/domain/` (<350 líneas/módulo) con 25 tests unitarios.
- [x] UI completa responsive en tema oscuro/claro: Hoy (A Centro de mando y B Timeline horario conmutables), Tareas, Hábitos, Semana, `FocusBar` aislado y `SettingsDrawer`.

### v2 — Fase B: Sync cifrado, `:ro`, PWA y cierre técnico (2026-12-27)
- [x] Cliente `pos-sync` v1 (`AES-GCM 256` + `PBKDF2-SHA256`), pairing `POST /auth/pair`, `GET/PUT /sync/habitos`, resolución automática de `409 Conflict` y compatibilidad con datos v1.
- [x] Lectura defensiva `:ro` de Leson (`shifts:ro`) y Kova (`ironlog:ro`) en caché local separada.
- [x] PWA offline con `vite-plugin-pwa` reutilizando `public/icons/`.
- [x] Documentación actualizada (`README.md` y `docs/`).

### v2 — Fase C: Validación, pulido UX/UI, nombre definitivo y publicación (2026-12-28)
- [x] Verificación `./pos project verify habitos` en verde (`lint`, `typecheck`, `test`, `build`).
- [x] Auditoría visual y funcional en navegador (1440×1000, 1024×768 y 390×844, oscuro y claro) + pulido responsive en móvil y accesibilidad.
- [x] Nombre definitivo aplicado: **Cadence** (conservando repo y scope `habitos`).
- [x] Merge a `main`, `git push` y publicación de v2 en `gh-pages`.

### Seguimiento tras uso real
- [ ] Comparar tras uso real Vista A (Centro de mando) vs Vista B (Timeline horario) y decidir si conservar ambas o simplificar a una.
