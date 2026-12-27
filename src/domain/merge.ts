import { normalizeCheckinDates } from './habits.ts';
import type { AppState, FocusSession } from './types.ts';

interface SyncableEntity {
  id: string;
  updatedAt: number;
  deletedAt?: number;
}

function entityTimestamp(item: SyncableEntity): number {
  return Math.max(item.updatedAt ?? 0, item.deletedAt ?? 0);
}

/**
 * Deterministic, commutative and idempotent merge for entities with deletedAt tombstones.
 * - Higher effective timestamp (max(updatedAt, deletedAt)) wins.
 * - On equal timestamp: tombstone wins over live record so deletes propagate deterministically.
 * - On equal timestamp and same deletion state: deterministic tie-break via JSON serialization.
 */
export function mergeEntityList<T extends SyncableEntity>(
  local: T[],
  remote: T[],
): T[] {
  const byId = new Map<string, T>();

  const consider = (candidate: T): void => {
    const existing = byId.get(candidate.id);
    if (!existing) {
      byId.set(candidate.id, candidate);
      return;
    }

    const existingTs = entityTimestamp(existing);
    const candidateTs = entityTimestamp(candidate);

    if (candidateTs > existingTs) {
      byId.set(candidate.id, candidate);
      return;
    }
    if (candidateTs < existingTs) {
      return;
    }

    const existingDeleted = Boolean(existing.deletedAt);
    const candidateDeleted = Boolean(candidate.deletedAt);
    if (candidateDeleted !== existingDeleted) {
      if (candidateDeleted) {
        byId.set(candidate.id, candidate);
      }
      return;
    }

    // Commutative deterministic tie-break
    if (JSON.stringify(candidate) > JSON.stringify(existing)) {
      byId.set(candidate.id, candidate);
    }
  };

  for (const item of local) consider(item);
  for (const item of remote) consider(item);

  return Array.from(byId.values()).sort((a, b) => a.id.localeCompare(b.id));
}

export function mergeCheckins(
  local: Record<string, string[]>,
  remote: Record<string, string[]>,
): Record<string, string[]> {
  const habitIds = new Set([...Object.keys(local), ...Object.keys(remote)]);
  const merged: Record<string, string[]> = {};

  for (const habitId of Array.from(habitIds).sort()) {
    const combined = normalizeCheckinDates([
      ...(local[habitId] ?? []),
      ...(remote[habitId] ?? []),
    ]);
    if (combined.length > 0) {
      merged[habitId] = combined;
    }
  }

  return merged;
}

export function mergeFocusSessions(
  local: FocusSession[],
  remote: FocusSession[],
): FocusSession[] {
  const byId = new Map<string, FocusSession>();

  const consider = (session: FocusSession): void => {
    const existing = byId.get(session.id);
    if (!existing) {
      byId.set(session.id, session);
      return;
    }
    // Prefer completed or longer duration deterministically
    if (session.completed && !existing.completed) {
      byId.set(session.id, session);
    } else if (
      session.completed === existing.completed &&
      session.durationSec > existing.durationSec
    ) {
      byId.set(session.id, session);
    }
  };

  for (const s of local) consider(s);
  for (const s of remote) consider(s);

  return Array.from(byId.values()).sort(
    (a, b) => b.startedAt - a.startedAt || a.id.localeCompare(b.id),
  );
}

export function mergeAppState(local: AppState, remote: AppState): AppState {
  const newerSettings =
    remote.updatedAt > local.updatedAt ? remote.settings : local.settings;

  return {
    schemaVersion: 1,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    tasks: mergeEntityList(local.tasks, remote.tasks),
    habits: mergeEntityList(local.habits, remote.habits),
    checkins: mergeCheckins(local.checkins, remote.checkins),
    blocks: mergeEntityList(local.blocks, remote.blocks),
    focusSessions: mergeFocusSessions(local.focusSessions, remote.focusSessions),
    settings: { ...newerSettings },
  };
}
