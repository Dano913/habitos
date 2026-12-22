# Requirements Specification — Hábitos

## 1. Document information
- Project: Hábitos (`habitos`)
- Version: 0.1
- Date: 2026-12-22
- Status: In Review (MVP)
- Prepared by: OpenCode (TASK-052, Personal OS Engineering)

## 2. Purpose and context
- **Problem / purpose**: Seguimiento de hábitos diarios con rachas y sincronización personal (MVP PWA con sync cifrado).
- **Users**: uso personal de Daniel; app independiente dentro del ecosistema Personal OS.
- **Outcome**: MVP funcional, instalable como PWA, con datos locales y sincronización cifrada opcional con el servicio Personal OS.

## 3. Scope
### Included
- Crear hábito con nombre obligatorio, emoji y color.
- Marcar/desmarcar check-in por día y hábito.
- Ver últimos 7 días por hábito y marcar días pasados.
- Persistencia local (`localStorage`), PWA offline y sync cifrado con pairing de un solo uso.
### Excluded / future
- Multiusuario, SSO OIDC/MFA y backend propio (se usa el servicio central de Personal OS).
- Publicación en GitHub Pages/remoto y despliegue productivo (pendiente de remoto + aprobación).
- Integraciones automáticas con otras apps y funcionalidades fuera del MVP.

## 4. Functional requirements
| ID | Requirement | Priority | Acceptance criteria | Status |
|---|---|---|---|---|
| FR-001 | Crear hábito con nombre obligatorio, emoji y color | Must | Validación y alta en estado local | Implementado; test unitario |
| FR-002 | Marcar/desmarcar check-in por día y hábito | Must | Checkin actualizado sin duplicados | Implementado; tests unitarios |
| FR-003 | Ver últimos 7 días por hábito y marcar días pasados | Should | Rejilla de 7 días operativa | Implementado |
| FR-004 | Calcular racha actual y mejor racha histórica | Must | Rachas correctas con hoy/ayer/huecos | Implementado; tests unitarios |
| FR-005 | Estadísticas: hábitos, hechos hoy y mejor racha | Should | Resumen actualizado | Implementado; test unitario |
| FR-006 | Editar/borrar hábito y su historial | Should | Borrado elimina checkins | Implementado; tests unitarios |
| FR-007 | Persistencia local y sync cifrado Personal OS | Must | Pairing, pull/merge/push con baseVersion | Implementado; tests de cifrado/API |
| FR-008 | Recordatorios diarios por hábito (hora) | Should | Campo `reminderTime`, aviso Notification mientras la app esté abierta y avoid duplicados | Implementado; tests unitarios |
| FR-009 | Integración de solo lectura con Ejercicio (Kova) | Should | Consulta `/sync/ironlog` con scope `ironlog:ro` y muestra resumen de sesiones | Implementado; test unitario |
| FR-010 | PWA offline instalable | Should | Manifest, service worker y precache | Implementado; test de assets/build |

## 5. Non-functional requirements
| ID | Category | Requirement | Verification method |
|---|---|---|---|
| NFR-001 | Maintainability | Sin dependencias externas; lógica pura separada de DOM | `npm run lint` (`node --check`) + `npm test` |
| NFR-002 | Quality | Suite de tests y build estático reproducibles | `npm test` (19 tests: lógica/rachas, recordatorios, Kova, cifrado/API sync, assets) y `npm run build` |
| NFR-003 | Security | Secretos/token/frase solo en `sessionStorage`; payload cifrado AES-GCM en cliente | Tests de cifrado/API + revisión de código |
| NFR-004 | Usability | Interfaz responsive, tema oscuro coherente con el ecosistema | Build/inspección estática; validación manual pendiente |
| NFR-005 | Reliability | Persistencia local resistente a JSON corrupto; merge determinista en sync | Tests unitarios de `normalizeState`/`mergeStates` |

## 6. Data requirements
- Entidades: habits (id, name, emoji, color, createdAt, updatedAt) y checkins {habitId: [YYYY-MM-DD]}.
- Persistencia local: `localStorage` (`habitos_app_v1`).
- Sync: app `habitos` en el servicio Personal OS (`schemaVersion: 1`), payload cifrado `pos-sync` v1 con `baseVersion` para conflictos.

## 7. Interfaces and integrations
- UI web estática en `index.html` + `src/app.js` (ES modules, sin build de framework).
- Servicio de sync: `https://cachyos-dano.taildff672.ts.net:11443` (Tailscale), endpoints `POST /auth/pair`, `GET/PUT /sync/habitos`.
- Emparejamiento: `./pos sync pair --device "..." --scope habitos`.

## 8. Acceptance and validation
- `npm test`, `npm run lint`, `npm run build` en verde y `./pos project verify habitos` PASS.
- Evidencia en `docs/testing-strategy.md` y TASK-052.
- Validación manual en navegador y despliegue remoto pendientes.

## 9. Constraints and assumptions
- Requisitos funcionales definitivos pendientes en la especificación maestra (22.3); este MVP fija un alcance mínimo razonable y reversible.
- Host local + Tailscale para sync; sin VPS ni coste externo.

## 10. Open questions
| ID | Question | Impact | Status |
|---|---|---|---|
| Q-001 | ¿Qué fuentes/ingesta automática o integración con Sight se priorizan? | Medio | RSS/Atom implementado; resto Open |
| Q-002 | ¿Publicar en GitHub Pages con remoto nuevo? | Bajo | Resuelto: publicado en https://dano913.github.io/habitos/ |

## 11. Change history
| Version | Date | Change | Approved by |
|---|---|---|---|
| 0.1 | 2026-12-22 | MVP inicial (scaffold + implementación + gates) | Pendiente |
