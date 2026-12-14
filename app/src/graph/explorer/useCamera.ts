import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { ScheduleProfile } from '../../domain/types';
import type { ExplorerLayout } from '../layout';
import { Viewport, type Size } from './viewport';

export type Camera = Viewport;

const WHEEL_DELTA_LIMIT = 100;
const WHEEL_SENSITIVITY = 0.004;
const FALLBACK_VIEW: Size = { w: 600, h: 400 };

interface UseCameraOptions {
  viewportRef: RefObject<HTMLDivElement | null>;
  layout: ExplorerLayout;
  use3D: boolean;
  showApproved: boolean;
  originalProfile: ScheduleProfile;
}

export function useCamera({ viewportRef, layout, use3D, showApproved, originalProfile }: UseCameraOptions) {
  const [camera, setCamera] = useState<Viewport>(Viewport.start);
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const firstFitRef = useRef(true);
  const prevSizeRef = useRef<Size | null>(null);
  const didMountViewRef = useRef(false);

  const viewSize = useCallback((): Size | null => {
    const vp = viewportRef.current;
    return vp && vp.clientWidth && vp.clientHeight ? { w: vp.clientWidth, h: vp.clientHeight } : null;
  }, [viewportRef]);

  const node: Size = { w: layout.nodeW, h: layout.nodeH };

  const fitView = useCallback(() => {
    const view = viewSize();
    if (view) setCamera(Viewport.fitTo(view, { w: layout.width, h: layout.height }));
  }, [viewSize, layout.width, layout.height]);

  const initialView = useCallback(() => {
    const view = viewSize();
    if (!view) return;
    const firstPlanned = layout.columns.find((col) => !col.approved) ?? layout.columns[0];
    setCamera(Viewport.initial(view, { w: layout.width, h: layout.height }, firstPlanned?.x));
  }, [viewSize, layout.width, layout.height, layout.columns]);

  useEffect(() => {
    if (!didMountViewRef.current) {
      didMountViewRef.current = true;
      return;
    }
    if (!use3D) initialView();
  }, [showApproved, originalProfile, use3D, initialView]);

  useEffect(() => {
    if (use3D) {
      firstFitRef.current = true;
      prevSizeRef.current = null;
      return;
    }
    const vp = viewportRef.current;
    if (!vp) return;
    const observer = new ResizeObserver(() => {
      const now = { w: vp.clientWidth, h: vp.clientHeight };
      if (!now.w || !now.h) return;
      const prev = prevSizeRef.current;
      if (firstFitRef.current) {
        firstFitRef.current = false;
        initialView();
      } else if (prev) {
        setCamera((cam) => cam.resizedBy(now.w - prev.w, now.h - prev.h));
      }
      prevSizeRef.current = now;
    });
    observer.observe(vp);
    return () => observer.disconnect();
  }, [initialView, use3D, viewportRef]);

  const zoomAt = useCallback(
    (factor: number, cx?: number, cy?: number) => {
      const vp = viewportRef.current;
      const anchor = {
        x: cx ?? (vp ? vp.clientWidth / 2 : FALLBACK_VIEW.w / 2),
        y: cy ?? (vp ? vp.clientHeight / 2 : FALLBACK_VIEW.h / 2),
      };
      setCamera((cam) => cam.zoomAt(factor, anchor));
    },
    [viewportRef],
  );

  useEffect(() => {
    if (use3D) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      const delta = Math.max(-WHEEL_DELTA_LIMIT, Math.min(WHEEL_DELTA_LIMIT, e.deltaY));
      zoomAt(Math.exp(-delta * WHEEL_SENSITIVITY), e.clientX - r.left, e.clientY - r.top);
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [use3D, zoomAt, viewportRef]);

  const centerNode = useCallback(
    (id: string) => {
      const view = viewSize();
      const pos = layout.canonicalPositions.get(id);
      if (view && pos) setCamera((cam) => cam.centeredOn(pos, node, view));
    },
    [layout, viewSize],
  );

  const ensureVisible = useCallback(
    (id: string) => {
      const view = viewSize();
      const pos = layout.canonicalPositions.get(id);
      if (view && pos && !cameraRef.current.showsNode(pos, node, view)) centerNode(id);
    },
    [layout, viewSize, centerNode],
  );

  return { camera, setCamera, cameraRef, fitView, zoomAt, centerNode, ensureVisible };
}
