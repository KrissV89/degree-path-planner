import { useCallback, useRef, useState, type Dispatch, type MutableRefObject, type RefObject, type SetStateAction } from 'react';
import type { ExplorerLayout } from '../layout';
import type { Camera } from './useCamera';

export interface DragState {
  id: string;
  name: string;
  pointerId: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  moved: boolean;
  targetTerm: number | null;
}

interface Point {
  x: number;
  y: number;
}

interface Gesture extends Point {
  d: number;
}

const DRAG_THRESHOLD_PX = 6;
const EDGE_SCROLL_ZONE_PX = 30;
const EDGE_SCROLL_STEP_PX = 12;
const KEY_PAN_STEP_PX = 48;

function gestureOf(pointers: Map<number, Point>): Gesture | null {
  const pts = [...pointers.values()];
  if (pts.length === 0) return null;
  if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, d: 0 };
  return {
    x: (pts[0].x + pts[1].x) / 2,
    y: (pts[0].y + pts[1].y) / 2,
    d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
  };
}

interface Options {
  viewportRef: RefObject<HTMLDivElement | null>;
  layout: ExplorerLayout;
  cameraRef: MutableRefObject<Camera>;
  setCamera: Dispatch<SetStateAction<Camera>>;
  zoomAt: (factor: number, cx?: number, cy?: number) => void;
  fitView: () => void;
  onDrop: (courseId: string, term: number) => void;
}

export function useViewportPointers({
  viewportRef,
  layout,
  cameraRef,
  setCamera,
  zoomAt,
  fitView,
  onDrop,
}: Options) {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const suppressClickRef = useRef(false);
  const pointersRef = useRef(new Map<number, Point>());
  const lastGestureRef = useRef<Gesture | null>(null);
  const pannedRef = useRef(false);

  const targetTermAt = useCallback(
    (clientX: number, clientY: number): number | null => {
      const vp = viewportRef.current;
      if (!vp) return null;
      const r = vp.getBoundingClientRect();
      if (clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom) {
        return null;
      }
      const cam = cameraRef.current;
      const x = (clientX - r.left - cam.x) / cam.k;
      const col = layout.columns.find(
        (c) =>
          !c.approved &&
          c.term !== undefined &&
          x >= c.x - layout.gap / 2 &&
          x <= c.x + layout.nodeW + layout.gap / 2,
      );
      return col?.term ?? null;
    },
    [layout, viewportRef, cameraRef],
  );

  const releasePointer = (pointerId: number) => {
    pointersRef.current.delete(pointerId);
    if (pointersRef.current.size === 0) {
      viewportRef.current?.classList.remove('ex-dragging');
    }
  };

  const isDragPointer = (pointerId: number) => dragState !== null && pointerId === dragState.pointerId;

  const startDrag = (e: React.PointerEvent, course: { id: string; name: string }) => {
    if (dragState) return;
    e.stopPropagation();
    viewportRef.current?.setPointerCapture(e.pointerId);
    setDragState({
      id: course.id,
      name: course.name,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      moved: false,
      targetTerm: null,
    });
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== viewportRef.current) return;
    const step = KEY_PAN_STEP_PX;
    if (e.key === 'ArrowLeft') setCamera((c) => c.panBy(step, 0));
    else if (e.key === 'ArrowRight') setCamera((c) => c.panBy(-step, 0));
    else if (e.key === 'ArrowUp') setCamera((c) => c.panBy(0, step));
    else if (e.key === 'ArrowDown') setCamera((c) => c.panBy(0, -step));
    else if (e.key === '+' || e.key === '=') zoomAt(1.25);
    else if (e.key === '-') zoomAt(0.8);
    else if (e.key === 'Home') fitView();
    else return;
    e.preventDefault();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const target = e.target as HTMLElement;
    if (e.button !== 0 || target.closest('.ex-zoom,.ex-minimap')) return;
    if (e.pointerType === 'mouse' && target.closest('.ex-node')) return;
    if (pointersRef.current.size === 0) pannedRef.current = false;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    lastGestureRef.current = gestureOf(pointersRef.current);
    if (e.pointerType === 'mouse' || pointersRef.current.size > 1) {
      viewportRef.current?.setPointerCapture(e.pointerId);
    }
    viewportRef.current?.classList.add('ex-dragging');
  };

  const moveDraggedCourse = (e: React.PointerEvent, drag: DragState) => {
    const moved =
      drag.moved || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) >= DRAG_THRESHOLD_PX;
    if (!moved) return;
    e.preventDefault();
    const vp = viewportRef.current;
    if (vp) {
      const r = vp.getBoundingClientRect();
      if (e.clientX - r.left < EDGE_SCROLL_ZONE_PX) setCamera((c) => c.panBy(EDGE_SCROLL_STEP_PX, 0));
      else if (r.right - e.clientX < EDGE_SCROLL_ZONE_PX) setCamera((c) => c.panBy(-EDGE_SCROLL_STEP_PX, 0));
    }
    const targetTerm = targetTermAt(e.clientX, e.clientY);
    setDragState((prev) =>
      prev ? { ...prev, moved: true, curX: e.clientX, curY: e.clientY, targetTerm } : null,
    );
  };

  const panOrPinch = (e: React.PointerEvent) => {
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gestureOf(pointersRef.current);
    const last = lastGestureRef.current;
    if (!g || !last) return;
    const dx = g.x - last.x;
    const dy = g.y - last.y;
    if (Math.abs(dx) + Math.abs(dy) > 2 || g.d !== last.d) pannedRef.current = true;
    if (g.d && last.d) {
      const vp = viewportRef.current;
      if (vp) {
        const r = vp.getBoundingClientRect();
        zoomAt(g.d / last.d, g.x - r.left, g.y - r.top);
      }
    } else {
      setCamera((c) => c.panBy(dx, dy));
    }
    lastGestureRef.current = g;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (dragState && isDragPointer(e.pointerId)) moveDraggedCourse(e, dragState);
    else panOrPinch(e);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (dragState && isDragPointer(e.pointerId)) {
      const drag = dragState;
      setDragState(null);
      if (drag.moved) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 0);
        if (drag.targetTerm !== null) onDrop(drag.id, drag.targetTerm);
      }
      return;
    }
    if (!pointersRef.current.has(e.pointerId)) return;
    pointersRef.current.delete(e.pointerId);
    lastGestureRef.current = gestureOf(pointersRef.current);
    if (pointersRef.current.size === 0) {
      viewportRef.current?.classList.remove('ex-dragging');
      setTimeout(() => {
        pannedRef.current = false;
      }, 0);
    }
  };

  const onPointerEnd = (e: React.PointerEvent) => {
    if (isDragPointer(e.pointerId)) setDragState(null);
    releasePointer(e.pointerId);
  };

  return {
    dragState,
    startDrag,
    wasPanOrDrag: () => pannedRef.current || suppressClickRef.current,
    wasPanned: () => pannedRef.current,
    handlers: {
      onKeyDown,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerEnd,
      onLostPointerCapture: onPointerEnd,
    },
  };
}
