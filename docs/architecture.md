# Architecture Specification — Hábitos, Tiempo y Tareas (v2)

## 1. Document information
- **Project:** Hábitos (`habitos` — v2 en rama `feat/v2-habitos-tiempo-tareas`)
- **Version:** 2.0
- **Date:** 2026-12-27
- **Status:** Implementado en rama de desarrollo (pendiente de validación humana y merge a `main`)

## 2. Overview
- **Estilo:** PWA estática offline-first en **React 19 + TypeScript + Vite**, CSS modular sobre tokens exactos de `default-visual-standards.md` e iconos SVG `lucide-react`.
- **Capas y módulos (<350 líneas por módulo):**
  - `src/domain/`: lógica pura sin imports de React ni DOM (`types.ts`, `dates.ts`, `tasks.ts`, `habits.ts`, `streaks.ts`, `blocks.ts`, `focus.ts`, `merge.ts`, `normalizers.ts`, `storage.ts`, `externalAdapters.ts`).
  - `src/sync/`: cifrado WebCrypto `pos-sync` v1 (`crypto.ts`), HTTP API (`api.ts`), orquestación bidireccional con resolución de conflictos `409` y lectura `:ro` defensiva (`client.ts`), almacenamiento aislado de secretos (`storage.ts`).
  - `src/state/`: estado principal (`useAppStore.ts`, `useAppEffects.ts`, `persistence.ts`), controlador de sincronización (`useSyncController.ts`) y temporizador de foco aislado (`useFocusTimer.ts` — su `setInterval` de 1 s solo re-renderiza `FocusBar`).
  - `src/components/` y `src/views/`: `AppHeader`, `FocusBar`, `TodayView` (`TodayCommandLayout` A / `TodayTimelineLayout` B), `TasksView`, `HabitsView`, `WeekView`, `SettingsDrawer`, `SyncSection` y modales accesibles.
  - `src/styles/`: `tokens.css` (tema oscuro por defecto + claro) y `global.css` (responsive 1440px / 900px / 680px).
  - **PWA:** `vite-plugin-pwa` con Workbox precache y `public/icons/`.

## 3. Data and security
- **Modelo (`schemaVersion: 1`):** `tasks`, `habits`, `checkins`, `blocks`, `focusSessions`, `settings` (`theme`, `todayViewMode`, `pomodoroWorkMin`, `pomodoroBreakMin`, `soundEnabled`). Entidades sincronizables incluyen `updatedAt` y tombstones `deletedAt` para merge determinista.
- **Almacenamiento local:**
  - `localStorage`: estado propio normalizado (`pos_habitos_v2_state`), caché separada de proyecciones externas (`pos_habitos_v2_external`), estado del temporizador (`pos_habitos_v2_timer`) y metadatos no sensibles de sync (`pos_habitos_v2_sync_meta`).
  - `sessionStorage`: exclusivamente `pos_sync_token` y `pos_sync_passphrase` (se eliminan al cerrar la pestaña o desconectar).
- **Cifrado y Sync:** `POST /auth/pair`, `GET/PUT /sync/habitos` con sobre cifrado `pos-sync` v1 (`AES-GCM 256` + `PBKDF2-SHA256`, 210 000 iteraciones, `salt` e `iv` aleatorios). Resolución automática de `409 Conflict` mediante re-pull + `mergeAppState` + reintento.
- **Integraciones `:ro`:** `GET /sync/shifts` (Leson, v1) y `GET /sync/ironlog` (Kova, v2) se descifran en cliente, pasan por adaptadores defensivos (`parseLesonPayload` / `parseKovaPayload`) y degradan en silencio si faltan permisos, datos o red. Nunca se re-suben dentro del documento `habitos`.

## 4. Quality attributes
| Attribute | Approach | Verification |
|---|---|---|
| Mantenibilidad | Dominio puro separado de UI, módulos <350 líneas | `oxlint --deny-warnings src`, `tsc --noEmit` |
| Fiabilidad | Normalización tolerante, tombstones `deletedAt`, merge conmutativo | Tests Vitest (`domain` + `sync`) |
| Seguridad | E2EE en cliente, secretos solo en `sessionStorage`, `:ro` aislado | Tests de `crypto.ts`, `client.ts` y `storage.ts` |
| Rendimiento | Tick de foco aislado en `FocusBar`, precache PWA | `vite build` + revisión de bundle |

## 5. Change history
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-22 | Arquitectura MVP vanilla (TASK-052) |
| 2.0 | 2026-12-27 | Reconstrucción v2 React + TS + Vite (Fase A + Fase B en `feat/v2-habitos-tiempo-tareas`) |
