# Testing Strategy — Hábitos, Tiempo y Tareas (v2)

## 1. Document information
- **Project:** Hábitos (`habitos` v2)
- **Date:** 2026-12-27
- **Status:** Verificado en rama `feat/v2-habitos-tiempo-tareas`

## 2. Scope and test levels
- **Dominio puro (`src/domain/__tests__/*.test.ts`, Vitest en Node):**
  - `dates.test.ts`: calendario real, años bisiestos, semanas lunes–domingo, conversión `HH:MM`.
  - `tasks.test.ts`: bandeja, planificación, subtareas, filtros, ordenación y tombstones `deletedAt`.
  - `habits.test.ts`: check-ins idempotentes, rachas diarias y semanales (cambios de semana/año y huecos), auto-marcado desde Kova.
  - `blocks.test.ts`: validación de franjas, solapamientos con turnos (incl. nocturnos), timeline cronológico y huecos libres.
  - `focus.test.ts`: persistencia de tiempo restante vía `startedAt` ante recargas y totales diarios/semanales.
  - `merge.test.ts`: merge determinista, conmutativo e idempotente con tombstones `deletedAt`.
  - `storage.test.ts`: recuperación ante JSON corrupto/parcial y validación de import/export.
  - `externalAdapters.test.ts`: parseo defensivo de payloads válidos, parciales y malformados de Leson y Kova.
- **Sincronización y seguridad (`src/sync/__tests__/*.test.ts`, Vitest en Node):**
  - `crypto.test.ts`: cifrado/descifrado WebCrypto `AES-GCM 256 + PBKDF2-SHA256`, salt/iv aleatorios, rechazo de frase incorrecta/tampering/KDF inválido y descifrado de esquemas externos (`schemaVersion: 2`).
  - `client.test.ts`: `POST /auth/pair` (`200`, `401`, `429`), resolución automática de `409 Conflict` (re-pull + merge + retry), compatibilidad con payload legacy v1 y degradación silenciosa de `shifts:ro` / `ironlog:ro`.
  - `storage.test.ts`: aislamiento estricto de secretos (`token` y `passphrase` solo en `sessionStorage`, nunca en `localStorage`).

## 3. Quality gates (`.pos-quality.json`)
| Gate | Command |
|---|---|
| `lint` | `npm run lint` (`oxlint --deny-warnings src`) |
| `typecheck` | `npm run typecheck` (`tsc --noEmit`) |
| `test` | `npm test` (`vitest run`) |
| `build` | `npm run build` (`vite build` + manifest/SW PWA) |

## 4. Limitations and follow-up
- Las pruebas de sync simulan `fetch` para ejecutarse sin depender de red ni Tailscale en CI.
- Pendiente de validación manual interactiva en navegador escritorio (1440px) y móvil Android PWA (390px) contra el servicio real de Personal OS Sync.
