import { statusLabel, type ExplorerCourse, type ExplorerLayout, type PositionedNode } from '../layout';
import type { DragState } from './useViewportPointers';

interface ColumnsLayerProps {
  layout: ExplorerLayout;
  selectedId: string | null;
  upSet: ReadonlySet<string>;
  downSet: ReadonlySet<string>;
  relatedSet: ReadonlySet<string>;
  dragState: DragState | null;
  canDrag: boolean;
  onStartDrag: (e: React.PointerEvent, course: ExplorerCourse) => void;
  onToggleSelect: (course: ExplorerCourse) => void;
  onNodeFocus: (node: PositionedNode) => void;
}

function nodeNote(node: PositionedNode, approvedColumn: boolean): string {
  const c = node.course;
  if (node.historical && c.term !== undefined) return ` · Plan: ${c.term}.º`;
  if (!approvedColumn && c.term !== undefined && c.term !== c.level) return ` · Malla: ${c.level}.º`;
  return '';
}

export function ColumnsLayer({
  layout,
  selectedId,
  upSet,
  downSet,
  relatedSet,
  dragState,
  canDrag,
  onStartDrag,
  onToggleSelect,
  onNodeFocus,
}: ColumnsLayerProps) {
  return (
    <div className="ex-nodes">
      {layout.columns.map((col) => (
        <div key={col.label}>
          {!col.approved && col.term !== undefined && (
            <div
              className={`ex-dropzone${dragState?.targetTerm === col.term ? ' ex-target' : ''}`}
              data-drop-term={col.term}
              style={{
                left: `${col.x - 12}px`,
                width: `${layout.nodeW + 24}px`,
                height: `${layout.height - 12}px`,
              }}
            />
          )}
          <div
            className={`ex-colhead${col.approved ? ' is-done' : ''}`}
            style={{ left: `${col.x}px`, width: `${layout.nodeW}px` }}
          >
            {col.label}
            <small>
              {col.approved
                ? `${col.approvedCredits} CR aprob.`
                : `${col.plannedCredits} / ${col.maxCredits} CR`}
            </small>
          </div>
          {col.nodes.map((n) => {
            const c = n.course;
            const isSelected = selectedId === c.id;
            const isMoving = dragState?.moved && dragState.id === c.id;
            const statusClass = c.approved
              ? 'is-done'
              : c.historyStatus === 'failed'
                ? 'is-failed'
                : 'is-pending';
            const relationClass = [
              isSelected ? 'ex-selected' : '',
              upSet.has(c.id) ? 'ex-up' : '',
              downSet.has(c.id) ? 'ex-down' : '',
              selectedId && !relatedSet.has(c.id) ? 'ex-dim' : '',
              isMoving ? 'ex-moving' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <button
                key={`${col.label}-${c.id}`}
                type="button"
                className={`ex-node ${statusClass} ${col.approved ? 'is-history' : 'is-planned'} ${relationClass}`}
                style={{ left: `${n.x}px`, top: `${n.y}px` }}
                data-history-course={n.historical ? c.id : undefined}
                data-course-node={!n.historical ? c.id : undefined}
                aria-pressed={isSelected}
                aria-label={`${c.name}, ${c.cr} créditos, ${statusLabel(c)}, ${
                  col.approved ? 'malla original' : 'plan futuro'
                }`}
                onPointerDown={(e) => {
                  if (canDrag && !col.approved && e.button === 0) onStartDrag(e, c);
                }}
                onClick={() => onToggleSelect(c)}
                onFocus={() => onNodeFocus(n)}
              >
                <span className="ex-name">{c.name}</span>
                <small>
                  {c.cr} CR · {statusLabel(c)}
                  {nodeNote(n, col.approved)}
                </small>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
