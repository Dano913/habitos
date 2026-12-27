# Requirements Specification — Hábitos, Tiempo y Tareas (v2)

## 1. Document information
- **Project:** Hábitos (`habitos` v2)
- **Version:** 2.0
- **Date:** 2026-12-27
- **Status:** Implementado en `feat/v2-habitos-tiempo-tareas` (pendiente de revisión humana y publicación)

## 2. Purpose and context
Unificar en una sola PWA diaria, rápida y de bajo ruido visual la ejecución de hábitos, la gestión equilibrada de tareas y la planificación por bloques horarios + temporizador de foco, integrando en solo lectura los turnos de **Leson** (`shifts:ro`) y los entrenamientos de **Kova** (`ironlog:ro`).

## 3. Scope
### Included in v2
- Vista **Hoy** con conmutador persistido entre **Centro de mando (A)** y **Timeline horario (B)**.
- **Tareas:** bandeja rápida (`Inbox`), asignación en 1 clic a «Hoy», contextos, prioridad, duración estimada y subtareas.
- **Hábitos:** frecuencia diaria o semanal (`N/7`), rachas actual/mejor, rejilla interactiva de 7 días, recordatorios en sesión y auto-marcado desde Kova.
- **Bloques horarios:** validación `end > start`, detección de solapamiento con turnos Leson y detección de huecos libres.
- **Temporizador de foco:** Pomodoro (`25/5`), Profundo (`50/10`) y Libre, persistido ante recargas (`startedAt`) y con registro de sesiones.
- **Vista Semana:** navegación semanal de 7 días cruzando turnos, bloques, tareas movibles y hábitos.
- **Sync cifrado Personal OS + PWA offline + export/import JSON + tema oscuro/claro.**

### Excluded from v2
- Captura rápida de ideas sueltas y notificaciones push con la app cerrada (delegadas a Hermes/Telegram).
- Escritura sobre Leson o Kova (solo lectura estricta `:ro`).
- Multiusuario, backend propio o calendarios externos.

## 4. Functional requirements status
| ID | Requirement | Status |
|---|---|---|
| FR-001 | CRUD tareas con contexto, prioridad, fecha, estimación, subtareas y `deletedAt` | Implementado + tests Vitest |
| FR-002 | Bandeja rápida (`Inbox`) y asignación en 1 clic a «Hoy» | Implementado + tests Vitest |
| FR-003 | CRUD hábitos diarios/semanales (`N/7`), archivo, borrado y recordatorio | Implementado + tests Vitest |
| FR-004 | Check-in de hábitos para hoy y últimos 7 días con recálculo de rachas | Implementado + tests Vitest |
| FR-005 | Bloques horarios (`HH:MM–HH:MM`) con validación y aviso de solapamiento con Leson | Implementado + tests Vitest |
| FR-006 | Temporizador de foco persistente con registro de sesiones | Implementado + tests Vitest |
| FR-007 | Vista «Hoy» conmutando Centro de mando (A) y Timeline horario (B) | Implementado (responsive 1440px/390px) |
| FR-008 | Vista «Semana» navegable con movimiento de tareas entre días | Implementado |
| FR-009 | Sync cifrado Personal OS (`pair`, `GET/PUT`, `409 Conflict` retry, `sessionStorage`) | Implementado + tests Vitest |
| FR-010 | Lectura defensiva `shifts:ro` y `ironlog:ro` con degradación silenciosa | Implementado + tests Vitest |
| FR-011 | Auto-señalización de hábito vinculado a Kova sin duplicados | Implementado + tests Vitest |
| FR-012 | Recordatorios en sesión (`Notification API`) + export/import JSON validado | Implementado + tests Vitest |
| FR-013 | PWA offline instalable (`vite-plugin-pwa`) + tema oscuro/claro | Implementado + verificado en build |

## 5. Change history
| Version | Date | Change |
|---|---|---|
| 0.1 | 2026-12-22 | Requisitos MVP inicial |
| 2.0 | 2026-12-27 | Requisitos completos v2 (Hábitos + Tiempo + Tareas + Sync + PWA) |
