import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { ScheduleProfile } from '../../domain/types';
import type { ExplorerLayout } from '../layout';

export interface Camera {
  x: number;
  y: number;
  k: number;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

interface UseCameraOptions {
  viewportRef: RefObject<HTMLDivElement | null>;
  layout: ExplorerLayout;
  use3D: boolean;
  /** Re-fit the view when these change (history toggle, new baseline plan). */
  showApproved: boolean;
  originalProfile: ScheduleProfile;
}

/** Pan/zoom state of the 2D explorer plus the helpers that move it. */
export function useCamera({ viewportRef, layout, use3D, showApproved, originalProfile }: UseCameraOptions) {
  const [camera, setCamera] = useState<Camera>({ x: 12, y: 12, k: 0.9 });
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const firstFitRef = useRef(true);
  const prevSizeRef = useRef<{ w: number; h: number } | null>(null);


  const fitView = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !vp.clientWidth || !vp.clientHeight) return;
    const k = clamp(
      Math.min((vp.clientWidth - 30) / layout.width, (vp.clientHeight - 28) / layout.height),
      0.12,
      1,
    );
    setCamera({
      k,
      x: (vp.clientWidth - layout.width * k) / 2,
      y: (vp.clientHeight - layout.height * k) / 2,
    });
  }, [layout.width, layout.height]);

  const initialView = useCallback(() => {
    const vp = viewportRef.current;
    if (!vp || !vp.clientWidth || !vp.clientHeight) return;
    if (vp.clientWidth <= 650) {
      const k = 0.78;
      const firstPlanned = layout.columns.find((col) => !col.approved) ?? layout.columns[0];
      setCamera({
        k,
        x: firstPlanned ? Math.round(16 - firstPlanned.x * k) : 12,
        y: 12,
      });
      return;
    }
    const k = clamp(
      Math.min((vp.clientWidth - 30) / layout.width, (vp.clientHeight - 28) / layout.height),
      0.12,
      1,
    );
    if (k < 0.85) {
      setCamera({ k: 0.85, x: 12, y: 12 });
    } else {
      setCamera({
        k,
        x: (vp.clientWidth - layout.width * k) / 2,
        y: (vp.clientHeight - layout.height * k) / 2,
      });
    }
  }, [layout.width, layout.height, layout.columns]);

  const didMountViewRef = useRef(false);
  useEffect(() => {
    if (!didMountViewRef.current) {
      didMountViewRef.current = true;
      return;
    }
    if (!use3D) {
      initialView();
    }
  }, [showApproved, originalProfile, use3D, initialView]);

  useEffect(() => {
    if (use3D) {
      firstFitRef.current = true;
      prevSizeRef.current = null;
      return;
    }
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => {
      const now = { w: vp.clientWidth, h: vp.clientHeight };
      if (!now.w || !now.h) return;
      if (firstFitRef.current) {
        firstFitRef.current = false;
        initialView();
      } else if (prevSizeRef.current) {
        setCamera((prev) => ({
          ...prev,
          x: prev.x + (now.w - prevSizeRef.current!.w) / 2,
          y: prev.y + (now.h - prevSizeRef.current!.h) / 2,
        }));
      }
      prevSizeRef.current = now;
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, [initialView, use3D]);

  const zoomAt = useCallback((factor: number, cx?: number, cy?: number) => {
    const vp = viewportRef.current;
    const x = cx ?? (vp ? vp.clientWidth / 2 : 300);
    const y = cy ?? (vp ? vp.clientHeight / 2 : 200);
    setCamera((prev) => {
      const k = clamp(prev.k * factor, 0.12, 2.5);
      return {
        k,
        x: x - ((x - prev.x) * k) / prev.k,
        y: y - ((y - prev.y) * k) / prev.k,
      };
    });
  }, []);

  useEffect(() => {
    if (use3D) return;
    const vp = viewportRef.current;
    if (!vp) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = vp.getBoundingClientRect();
      zoomAt(
        Math.exp(-clamp(e.deltaY, -100, 100) * 0.004),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    vp.addEventListener('wheel', handleWheel, { passive: false });
    return () => vp.removeEventListener('wheel', handleWheel);
  }, [use3D, zoomAt]);

  const centerNode = useCallback(
    (id: string) => {
      const vp = viewportRef.current;
      const pos = layout.canonicalPositions.get(id);
      if (!vp || !pos) return;
      setCamera((prev) => {
        const k = Math.max(prev.k, 0.85);
        return {
          k,
          x: vp.clientWidth / 2 - (pos.x + layout.nodeW / 2) * k,
          y: vp.clientHeight / 2 - (pos.y + layout.nodeH / 2) * k,
        };
      });
    },
    [layout],
  );

  const ensureVisible = useCallback(
    (id: string) => {
      const vp = viewportRef.current;
      const pos = layout.canonicalPositions.get(id);
      if (!vp || !pos) return;
      const cam = cameraRef.current;
      const x = pos.x * cam.k + cam.x;
      const y = pos.y * cam.k + cam.y;
      if (
        x < 0 ||
        y < 0 ||
        x + layout.nodeW * cam.k > vp.clientWidth ||
        y + layout.nodeH * cam.k > vp.clientHeight
      ) {
        centerNode(id);
      }
    },
    [layout, centerNode],
  );

  return { camera, setCamera, cameraRef, fitView, zoomAt, centerNode, ensureVisible };
}
