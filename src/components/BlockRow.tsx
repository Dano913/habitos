import {
  AlertTriangle,
  Check,
  Edit3,
  MoreHorizontal,
  Play,
  Trash2,
} from 'lucide-react';
import { formatMinutesCompact, getDurationMinutes } from '../domain/dates.ts';
import type { FocusTarget } from '../domain/focus.ts';
import { CONTEXT_META, type TimeBlock } from '../domain/types.ts';

interface BlockRowProps {
  block: TimeBlock;
  overlapsShift: boolean;
  onToggle: (blockId: string) => void;
  onEdit: (block: TimeBlock) => void;
  onDelete: (blockId: string) => void;
  onFocus: (target: FocusTarget) => void;
}

export function BlockRow({
  block,
  overlapsShift,
  onToggle,
  onEdit,
  onDelete,
  onFocus,
}: BlockRowProps) {
  const dur = getDurationMinutes(block.startTime, block.endTime);
  const ctx = CONTEXT_META[block.context];

  return (
    <div
      className={`block-row${block.done ? ' is-done' : ''}${overlapsShift ? ' is-overlap' : ''}`}
    >
      <span className="block-time">
        {block.startTime}–{block.endTime}
      </span>
      <div className="row-body">
        <div className="row-title">
          <span className="row-title-text">{block.title}</span>
          {overlapsShift && (
            <span className="badge badge-warning">
              <AlertTriangle size={11} aria-hidden="true" />
              Solapa turno
            </span>
          )}
        </div>
        <div className="row-meta">
          <span className={`badge badge-${ctx.badgeTone}`}>{ctx.label}</span>
          <span>{formatMinutesCompact(dur)}</span>
        </div>
      </div>
      <div className="row-actions">
        <button
          type="button"
          className="check-btn"
          aria-pressed={block.done}
          aria-label={
            block.done
              ? `Reabrir bloque ${block.title}`
              : `Completar bloque ${block.title}`
          }
          onClick={() => onToggle(block.id)}
        >
          {block.done && <Check size={14} strokeWidth={2.5} aria-hidden="true" />}
        </button>
        {!block.done && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() =>
              onFocus({
                taskId: block.taskId,
                habitId: block.habitId,
                context: block.context,
                label: block.title,
              })
            }
          >
            <Play size={13} aria-hidden="true" />
            <span>Foco</span>
          </button>
        )}
        <details className="row-menu">
          <summary
            className="btn btn-ghost btn-sm btn-icon"
            aria-label={`Opciones de bloque ${block.title}`}
          >
            <MoreHorizontal size={15} aria-hidden="true" />
          </summary>
          <div className="row-menu-popover">
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => onEdit(block)}
            >
              <Edit3 size={13} aria-hidden="true" />
              <span>Editar</span>
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={() => onDelete(block.id)}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>Eliminar</span>
            </button>
          </div>
        </details>
      </div>
    </div>
  );
}
