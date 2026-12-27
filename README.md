# Cadence — Hábitos, Tiempo y Tareas (Personal OS v2)

PWA estática offline-first en **React + TypeScript + Vite** (repositorio y scope de sync: `habitos`) para gestionar hábitos, tareas (bandeja, prioridades y subtareas), bloques de tiempo y sesiones de foco en una sola interfaz diaria de bajo ruido visual, integrada en solo lectura con **Leson** (`shifts:ro`) y **Kova** (`ironlog:ro`).

**Publicación (GitHub Pages):** https://dano913.github.io/habitos/

## Características v2

- **Vista «Hoy» con doble modo conmutable** (`todayViewMode` persistido):
  - **Centro de mando (A):** bloques del día + hábitos + tareas de hoy en 2 columnas (1 en móvil).
  - **Timeline horario (B):** agenda vertical cronológica integrando bloques, turno Leson y huecos libres clicables.
- **Temporizador de foco persistente (`FocusBar`):** presets Pomodoro (`25/5`), Profundo (`50/10`) y Libre, vinculado a tarea o hábito, con tick aislado para evitar re-renders globales y persistencia ante recargas vía `startedAt`.
- **Tareas:** captura rápida en Bandeja (`Inbox`), asignación en 1 clic a «Hoy», contextos (`Estudio`, `Deporte`, `Casa`, `Trabajo`, `Personal`), prioridad, estimación y subtareas plegables.
- **Hábitos:** frecuencia diaria o semanal (`N/7`), rachas actuales/históricas, rejilla interactiva de últimos 7 días, recordatorios en sesión (`Notification API`) y auto-marcado desde Kova (`ironlog:ro`).
- **Vista «Semana»:** 7 días navegables cruzando turnos Leson, entrenos Kova, bloques, tareas (con cambio rápido de día) y resumen de hábitos/foco.
- **Tema oscuro por defecto + tema claro:** tokens exactos de Personal OS (`default-visual-standards.md`), iconografía SVG (`lucide-react`) sin emojis en UI.
- **Persistencia local, backup JSON y Sync cifrado E2EE:** `localStorage` normalizado + export/import JSON + cliente `pos-sync` v1 (`AES-GCM 256` + `PBKDF2-SHA256`), `409 Conflict` con merge determinista (`deletedAt` tombstones) y PWA offline (`vite-plugin-pwa`).

## Desarrollo y gates de calidad

```bash
npm install
npm run dev         # servidor local de desarrollo
npm run lint        # oxlint --deny-warnings src
npm run typecheck   # tsc --noEmit
npm test            # vitest run
npm run build       # vite build (genera dist/ + manifest + SW)
```

## Sincronización Personal OS

```bash
cd ~/Proyectos/personal-os-engineering
./pos sync pair --device "PC Daniel" --scope habitos --scope shifts:ro --scope ironlog:ro
```

Abre **Ajustes → Sincronización Personal OS**, introduce el código de emparejamiento de un solo uso y tu frase de cifrado compartida con el ecosistema. El token y la frase viven exclusivamente en `sessionStorage` de la pestaña actual.

## Documentación

- [Requisitos](docs/requirements.md)
- [Arquitectura](docs/architecture.md)
- [Plan de proyecto](docs/project-plan.md)
- [Estrategia de pruebas](docs/testing-strategy.md)
- Decisiones: `docs/decisions/`
