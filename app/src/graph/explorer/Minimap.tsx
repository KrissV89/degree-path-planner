import { forwardRef } from 'react';
import type { ExplorerCourse, ExplorerLayout } from '../layout';

const MAP_W = 180;
const MAP_H = 100;
const MAP_INSET = { w: 170, h: 90 };

export interface Camera {
  x: number;
  y: number;
  k: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

const statusColor = (c: ExplorerCourse) =>
  c.approved ? 'var(--good)' : c.historyStatus === 'failed' ? 'var(--accent)' : 'var(--muted)';

/** Scale and offset that fit the whole curriculum inside the minimap. */
export function minimapFit(layout: ExplorerLayout) {
  const scale = Math.min(MAP_INSET.w / layout.width, MAP_INSET.h / layout.height);
  return {
    scale,
    offsetX: (MAP_W - layout.width * scale) / 2,
    offsetY: (MAP_H - layout.height * scale) / 2,
  };
}

interface MinimapProps {
  layout: ExplorerLayout;
  camera: Camera;
  viewportSize: { w: number; h: number };
  onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<SVGSVGElement>) => void;
}

/** Small overview map with a rectangle marking the visible area. */
export const Minimap = forwardRef<SVGSVGElement, MinimapProps>(function Minimap(
  { layout, camera, viewportSize, onPointerDown, onPointerMove, onKeyDown },
  ref,
) {
  const { scale, offsetX, offsetY } = minimapFit(layout);
  const left = clamp(-camera.x / camera.k, 0, layout.width);
  const top = clamp(-camera.y / camera.k, 0, layout.height);
  const right = clamp((viewportSize.w - camera.x) / camera.k, 0, layout.width);
  const bottom = clamp((viewportSize.h - camera.y) / camera.k, 0, layout.height);

  return (
    <svg
      ref={ref}
      className="ex-minimap"
      role="img"
      aria-label="Minimapa: pulsa para desplazar la vista"
      tabIndex={0}
      viewBox={`0 0 ${MAP_W} ${MAP_H}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onKeyDown={onKeyDown}
    >
      {layout.columns.flatMap((col) =>
        col.nodes.map((n, j) => (
          <rect
            key={`${col.label}-${n.course.id}-${j}`}
            x={offsetX + n.x * scale}
            y={offsetY + n.y * scale}
            width={layout.nodeW * scale}
            height={Math.max(2, layout.nodeH * scale)}
            rx={1}
            fill={statusColor(n.course)}
            opacity={0.65}
          />
        )),
      )}
      <rect
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.5}
        rx={2}
        x={offsetX + left * scale}
        y={offsetY + top * scale}
        width={Math.max(1, (right - left) * scale)}
        height={Math.max(1, (bottom - top) * scale)}
      />
    </svg>
  );
});
