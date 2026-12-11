import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { ExplorerLayout } from './layout';
import { dependencyClosure } from './layout';

interface ThreeDependencyViewProps {
  layout: ExplorerLayout;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onFallbackTo2D: () => void;
}

export default function ThreeDependencyView({
  layout,
  selectedId,
  onSelect,
  onFallbackTo2D,
}: ThreeDependencyViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);
  const resetRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    } catch {
      setWebglError(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 420);
    host.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    scene.background = new THREE.Color(isDark ? 0x191a1b : 0xfaf9f6);

    const w = host.clientWidth || 640;
    const h = host.clientHeight || 420;
    const halfW = layout.width * 0.58;
    const halfH = halfW * (h / w);
    const camera = new THREE.OrthographicCamera(-halfW, halfW, halfH, -halfH, 1, 2000);

    const centerX = layout.width / 2;
    const centerY = -layout.height / 2;
    const resetCamera = () => {
      camera.position.set(centerX, centerY, 500);
      camera.zoom = 1;
      camera.updateProjectionMatrix();
      camera.lookAt(centerX, centerY, 0);
      renderOnce();
    };

    const disposables: Array<{ dispose: () => void }> = [];
    const pickMeshes: THREE.Mesh[] = [];
    const up = selectedId ? dependencyClosure(layout.edges, selectedId, 'up') : new Set<string>();
    const down = selectedId ? dependencyClosure(layout.edges, selectedId, 'down') : new Set<string>();

    // Node cards placed at exact layout coordinates; related nodes elevate in Z for depth clarity.
    for (const pos of layout.canonicalPositions.values()) {
      const c = pos.course;
      const isSelected = selectedId === c.id;
      const isRel = isSelected || up.has(c.id) || down.has(c.id);
      const z = isSelected ? 48 : isRel ? 24 : 0;

      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 80;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = isDark ? '#222325' : '#ffffff';
        ctx.fillRect(0, 0, 256, 80);
        ctx.fillStyle = c.approved ? '#18744b' : c.historyStatus === 'failed' ? '#b41124' : '#62615c';
        ctx.fillRect(0, 0, 8, 80);
        ctx.strokeStyle = isSelected ? '#b41124' : isDark ? '#444647' : '#dedbd5';
        ctx.lineWidth = isSelected ? 4 : 2;
        ctx.strokeRect(1, 1, 254, 78);
        ctx.fillStyle = isDark ? '#f5f4ef' : '#242424';
        ctx.font = 'bold 16px sans-serif';
        ctx.fillText(c.name.slice(0, 24), 16, 32);
        ctx.fillStyle = isDark ? '#bdbdb7' : '#62615c';
        ctx.font = '13px sans-serif';
        ctx.fillText(`${c.id} · ${c.cr} CR`, 16, 58);
      }

      const texture = new THREE.CanvasTexture(canvas);
      const geo = new THREE.PlaneGeometry(layout.nodeW, layout.nodeH);
      const mat = new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        opacity: selectedId && !isRel ? 0.35 : 1,
      });
      disposables.push(texture, geo, mat);

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(pos.x + layout.nodeW / 2, -(pos.y + layout.nodeH / 2), z);
      mesh.userData = { courseId: c.id };
      scene.add(mesh);
      pickMeshes.push(mesh);
    }

    // Dependency lines
    for (const e of layout.edges) {
      const a = layout.canonicalPositions.get(e.a);
      const b = layout.canonicalPositions.get(e.b);
      if (!a || !b) continue;
      const isUp = selectedId && up.has(e.a) && (e.b === selectedId || up.has(e.b));
      const isDown = selectedId && down.has(e.b) && (e.a === selectedId || down.has(e.a));
      const color = isUp ? 0xb41124 : isDown ? 0x18744b : e.kind === 'core' ? 0x8e5a14 : 0x777777;
      const pts = [
        new THREE.Vector3(a.x + layout.nodeW, -(a.y + layout.nodeH / 2), isUp || isDown ? 18 : -4),
        new THREE.Vector3(b.x, -(b.y + layout.nodeH / 2), isUp || isDown ? 18 : -4),
      ];
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color,
        transparent: true,
        opacity: selectedId && !isUp && !isDown ? 0.12 : 0.85,
      });
      disposables.push(geo, mat);
      scene.add(new THREE.Line(geo, mat));
    }

    function renderOnce() {
      renderer.render(scene, camera);
    }

    resetRef.current = resetCamera;
    resetCamera();

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let dragging = false;
    let moved = false;
    let lastX = 0;
    let lastY = 0;

    const onDown = (ev: PointerEvent) => {
      dragging = true;
      moved = false;
      lastX = ev.clientX;
      lastY = ev.clientY;
    };
    const onMove = (ev: PointerEvent) => {
      if (!dragging) return;
      const dx = ev.clientX - lastX;
      const dy = ev.clientY - lastY;
      if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
      lastX = ev.clientX;
      lastY = ev.clientY;
      const worldPerPx = ((camera.right - camera.left) / camera.zoom) / (host.clientWidth || 1);
      camera.position.x -= dx * worldPerPx;
      camera.position.y += dy * worldPerPx;
      camera.lookAt(camera.position.x, camera.position.y, 0);
      renderOnce();
    };
    const onUp = (ev: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (moved) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(pickMeshes);
      if (hits.length > 0) {
        const id = hits[0].object.userData.courseId as string;
        onSelect(id === selectedId ? null : id);
      }
    };
    const onWheel = (ev: WheelEvent) => {
      ev.preventDefault();
      camera.zoom = Math.max(0.3, Math.min(3, camera.zoom * (ev.deltaY < 0 ? 1.12 : 0.89)));
      camera.updateProjectionMatrix();
      renderOnce();
    };

    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    const ro = new ResizeObserver(() => {
      const nw = host.clientWidth || 640;
      const nh = host.clientHeight || 420;
      const nhalfH = halfW * (nh / nw);
      camera.top = nhalfH;
      camera.bottom = -nhalfH;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      renderOnce();
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('wheel', onWheel);
      for (const d of disposables) d.dispose();
      renderer.dispose();
      host.replaceChildren();
    };
  }, [layout, selectedId, onSelect]);

  if (webglError) {
    return (
      <div className="notice warn">
        WebGL no está disponible en este dispositivo. Usa la vista 2D accesible.{' '}
        <button type="button" onClick={onFallbackTo2D}>
          Volver a vista 2D
        </button>
      </div>
    );
  }

  return (
    <div className="ex-3d-wrap">
      <div ref={hostRef} style={{ width: '100%', height: '100%' }} aria-label="Vista 3D de dependencias" />
      <div className="ex-3d-controls">
        <button type="button" onClick={() => resetRef.current?.()}>
          Restablecer cámara
        </button>
        <button type="button" onClick={onFallbackTo2D}>
          Volver a vista 2D
        </button>
      </div>
    </div>
  );
}
