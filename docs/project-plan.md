# Project Plan — Hábitos, Tiempo y Tareas (v2)

## 1. Document information
- **Project:** Hábitos (`habitos`)
- **Date:** 2026-12-27
- **Branch:** `feat/v2-habitos-tiempo-tareas` (base `main @ 50a35d2`)

## 2. Roadmap y estado

### MVP v1 (2026-12-22 — en `main` / `gh-pages`)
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

### Pendiente (requiere decisión/aprobación humana)
- [ ] Prueba real por el usuario comparando Vista A (Centro de mando) vs Vista B (Timeline horario) y elección de nombre comercial definitivo.
- [ ] Aprobación para commit, merge a `main`, `git push` y publicación en `gh-pages`.
