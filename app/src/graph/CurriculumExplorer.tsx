import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { evaluateManualPlan } from '../domain/manualPlan';
import type { Course, PlannerState, ScheduleProfile } from '../domain/types';
import { formatCop, normalizeText } from '../config/publication';
import {
  buildExplorerLayout,
  dependencyClosure,
  statusLabel,
  type ExplorerCourse,
} from './layout';

const ThreeDependencyView = lazy(() => import('./ThreeDependencyView'));

interface CurriculumExplorerProps {
  courses: Course[];
  state: PlannerState;
  originalProfile: ScheduleProfile;
  currentProfile: ScheduleProfile;
  onManualChange: (nextProfile: ScheduleProfile, modified: boolean) => void;
}

interface FeedbackState {
  message: string;
  kind: 'info' | 'warn' | 'bad';
  pendingProfile?: ScheduleProfile;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function CurriculumExplorer({
  courses,
  state,
  originalProfile,
  currentProfile,
  onManualChange,
}: CurriculumExplorerProps) {
  const rootRef = useRef<HTMLElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const miniRef = useRef<SVGSVGElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const fullBtnRef = useRef<HTMLButtonElement | null>(null);

  const [showApproved, setShowApproved] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [undoStack, setUndoStack] = useState<ScheduleProfile[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [use3D, setUse3D] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [moveTargetTerm, setMoveTargetTerm] = useState<number>(state.terms[0]?.t ?? 1);
  const [srStatus, setSrStatus] = useState('');

  const [camera, setCamera] = useState({ x: 12, y: 12, k: 0.9 });
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  const [dragState, setDragState] = useState<{
    id: string;
    name: string;
    pointerId: number;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    moved: boolean;
    targetTerm: number | null;
  } | null>(null);
  const suppressClickRef = useRef(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const lastGestureRef = useRef<{ x: number; y: number; d: number } | null>(null);
  const pannedRef = useRef(false);
  const firstFitRef = useRef(true);
  const prevSizeRef = useRef<{ w: number; h: number } | null>(null);

  const isModified = useMemo(
    () =>
      Object.keys(originalProfile.assign).some(
        (id) => currentProfile.assign[id] !== originalProfile.assign[id],
      ),
    [originalProfile, currentProfile],
  );

  // Reset local editor history when the underlying solver baseline changes.
  useEffect(() => {
    setUndoStack([]);
    setFeedback(null);
    setSelectedId(null);
  }, [originalProfile]);

  const layout = useMemo(
    () => buildExplorerLayout(courses, state, currentProfile, showApproved),
    [courses, state, currentProfile, showApproved],
  );

  const courseById = useMemo(
    () => new Map(layout.courses.map((c) => [c.id, c])),
    [layout.courses],
  );

  const nameMap = useMemo(
    () => new Map(courses.map((c) => [c.id, c.name])),
    [courses],
  );

  const selectedCourse = selectedId ? courseById.get(selectedId) ?? null : null;

  useEffect(() => {
    if (selectedCourse && !selectedCourse.approved && selectedCourse.term !== undefined) {
      setMoveTargetTerm(selectedCourse.term);
    }
  }, [selectedCourse]);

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

  const applyProfile = useCallback(
    (next: ScheduleProfile) => {
      setUndoStack((prev) => [...prev, currentProfile]);
      onManualChange(next, true);
      const worse = next.extra > originalProfile.extra || next.cost > originalProfile.cost;
      setFeedback({
        kind: worse ? 'warn' : 'info',
        message: worse
          ? `Cambio aplicado. ${
              next.extra > originalProfile.extra
                ? `Tienes ${next.extra - originalProfile.extra} extracrédito(s) más que en el plan original. `
                : ''
            }${
              next.cost > originalProfile.cost
                ? `Pagarías ${formatCop(next.cost - originalProfile.cost)} más.`
                : ''
            }`
          : 'Cambio aplicado.',
      });
    },
    [currentProfile, originalProfile, onManualChange],
  );

  const proposeMove = useCallback(
    (courseId: string, targetTerm: number) => {
      const course = courseById.get(courseId);
      if (!editing || !course || course.approved || !state.terms.some((t) => t.t === targetTerm)) {
        return;
      }
      if (currentProfile.assign[courseId] === targetTerm) {
        setFeedback({ kind: 'info', message: 'La materia ya está en ese semestre.' });
        return;
      }
      const validation = evaluateManualPlan(courses, state, {
        ...currentProfile.assign,
        [courseId]: targetTerm,
      });
      if (validation.errors.length > 0) {
        setFeedback({
          kind: 'bad',
          message: `No se puede mover. ${validation.errors.join(' ')}`,
        });
        return;
      }
      const p = validation.profile;
      if (p.extra > currentProfile.extra || p.cost > currentProfile.cost) {
        setFeedback({
          kind: 'warn',
          pendingProfile: p,
          message: `Este cambio ${
            p.extra > currentProfile.extra
              ? `añade ${p.extra - currentProfile.extra} extracrédito(s). `
              : ''
          }Costo adicional del plan: ${formatCop(p.cost)} (${
            p.cost >= currentProfile.cost ? '+' : '−'
          }${formatCop(Math.abs(p.cost - currentProfile.cost))}). Ya no conserva necesariamente el mínimo original.`,
        });
        return;
      }
      applyProfile(p);
    },
    [editing, courseById, state, currentProfile, courses, applyProfile],
  );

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
    [layout],
  );

  // Fullscreen management with CSS overlay fallback
  useEffect(() => {
    const onFsChange = () => {
      const sec = rootRef.current;
      if (!sec) return;
      if (document.fullscreenElement === sec) {
        setExpanded(true);
      } else if (!sec.classList.contains('ex-overlay')) {
        setExpanded(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const sec = rootRef.current;
    if (!sec) return;
    if (expanded) {
      if (document.fullscreenElement === sec) {
        await document.exitFullscreen();
      } else {
        sec.classList.remove('ex-overlay');
        setExpanded(false);
      }
      fullBtnRef.current?.focus({ preventScroll: true });
      return;
    }
    try {
      if (!sec.requestFullscreen) throw new Error('no-fs');
      await sec.requestFullscreen();
      setExpanded(true);
    } catch {
      sec.classList.add('ex-overlay');
      setExpanded(true);
    }
    fullBtnRef.current?.focus({ preventScroll: true });
  };

  // Highlight closures
  const { upSet, downSet, relatedSet } = useMemo(() => {
    if (!selectedId) {
      return {
        upSet: new Set<string>(),
        downSet: new Set<string>(),
        coreSet: new Set<string>(),
        relatedSet: new Set<string>(),
      };
    }
    const up = dependencyClosure(layout.edges, selectedId, 'up');
    const down = dependencyClosure(layout.edges, selectedId, 'down');
    const core = new Set<string>();
    for (const e of layout.edges) {
      if (e.kind === 'core' && (e.a === selectedId || e.b === selectedId)) {
        core.add(e.a === selectedId ? e.b : e.a);
      }
    }
    return {
      upSet: up,
      downSet: down,
      coreSet: core,
      relatedSet: new Set([selectedId, ...up, ...down, ...core]),
    };
  }, [layout.edges, selectedId]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = normalizeText(searchQuery.trim());
    if (!q) {
      setSrStatus('Escribe una materia');
      return;
    }
    const match =
      layout.courses.find(
        (c) =>
          normalizeText(`${c.name} · ${c.id}`) === q ||
          normalizeText(c.id) === q ||
          normalizeText(c.name) === q,
      ) || layout.courses.find((c) => normalizeText(`${c.name} · ${c.id}`).includes(q));

    if (!match) {
      searchInputRef.current?.setCustomValidity('No encontramos esa materia');
      searchInputRef.current?.reportValidity();
      return;
    }
    searchInputRef.current?.setCustomValidity('');
    if (match.approved && !showApproved) {
      setShowApproved(true);
    }
    setSelectedId(match.id);
    setSrStatus(`${match.name} seleccionada`);
    requestAnimationFrame(() => centerNode(match.id));
  };

  const miniScale = Math.min(170 / layout.width, 90 / layout.height);
  const miniX = (180 - layout.width * miniScale) / 2;
  const miniY = (100 - layout.height * miniScale) / 2;

  const vpW = viewportRef.current?.clientWidth ?? 640;
  const vpH = viewportRef.current?.clientHeight ?? 420;
  const miniBoxX = clamp(-camera.x / camera.k, 0, layout.width);
  const miniBoxY = clamp(-camera.y / camera.k, 0, layout.height);
  const miniBoxR = clamp((vpW - camera.x) / camera.k, 0, layout.width);
  const miniBoxB = clamp((vpH - camera.y) / camera.k, 0, layout.height);

  const moveMinimap = (clientX: number, clientY: number) => {
    const mini = miniRef.current;
    const vp = viewportRef.current;
    if (!mini || !vp) return;
    const pt = mini.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = mini.getScreenCTM();
    if (!ctm) return;
    const v = pt.matrixTransform(ctm.inverse());
    setCamera((prev) => ({
      ...prev,
      x: vp.clientWidth / 2 - ((v.x - miniX) / miniScale) * prev.k,
      y: vp.clientHeight / 2 - ((v.y - miniY) / miniScale) * prev.k,
    }));
  };

  const gestureOf = (map: Map<number, { x: number; y: number }>) => {
    const pts = [...map.values()];
    if (pts.length === 0) return null;
    if (pts.length === 1) return { x: pts[0].x, y: pts[0].y, d: 0 };
    return {
      x: (pts[0].x + pts[1].x) / 2,
      y: (pts[0].y + pts[1].y) / 2,
      d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
    };
  };

  const statusColor = (c: ExplorerCourse) =>
    c.approved ? 'var(--good)' : c.historyStatus === 'failed' ? 'var(--accent)' : 'var(--muted)';

  return (
    <section
      ref={rootRef}
      className={`panel dependency explorer${editing ? ' ex-editing' : ''}${expanded ? ' ex-expanded' : ''}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && expanded && rootRef.current?.classList.contains('ex-overlay')) {
          rootRef.current.classList.remove('ex-overlay');
          setExpanded(false);
        }
      }}
    >
      <div className="ex-heading">
        <div>
          <h3>Explora tu malla</h3>
          <p className="muted">
            Consulta tu malla anterior y tu próximo plan. Selecciona una materia para ver sus conexiones.
          </p>
        </div>
        <button
          ref={fullBtnRef}
          type="button"
          className="ex-full"
          aria-label={expanded ? 'Salir de pantalla completa' : 'Ver en pantalla completa'}
          onClick={toggleFullscreen}
        >
          {expanded ? '× ' : '⛶ '}
          <span>{expanded ? 'Salir de pantalla completa' : 'Pantalla completa'}</span>
        </button>
      </div>

      <div className="ex-tools">
        <form className="ex-search" onSubmit={handleSearch}>
          <label className="ex-sr" htmlFor="ex-query">
            Buscar materia
          </label>
          <input
            ref={searchInputRef}
            id="ex-query"
            type="search"
            list="ex-courses"
            placeholder="Buscar materia"
            autoComplete="off"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              e.currentTarget.setCustomValidity('');
            }}
          />
          <datalist id="ex-courses">
            {layout.courses.map((c) => (
              <option key={c.id} value={`${c.name} · ${c.id}`} />
            ))}
          </datalist>
          <button type="submit">Buscar</button>
        </form>

        <button
          type="button"
          className="ex-approved"
          aria-pressed={showApproved}
          onClick={() => {
            const next = !showApproved;
            if (!next && selectedCourse?.approved) setSelectedId(null);
            setShowApproved(next);
          }}
        >
          {showApproved ? 'Ocultar historial' : 'Ver historial'}
        </button>

        <button type="button" className="ex-fit" onClick={fitView}>
          Ajustar vista
        </button>

        <button
          type="button"
          className="ex-3d-toggle"
          aria-pressed={use3D}
          onClick={() => setUse3D((v) => !v)}
        >
          {use3D ? 'Vista 2D' : 'Vista 3D'}
        </button>
      </div>

      <div className="ex-editbar">
        <button
          type="button"
          className="ex-edit"
          aria-pressed={editing}
          onClick={() => {
            setEditing((v) => !v);
            setFeedback(null);
          }}
        >
          {editing ? 'Terminar edición' : 'Editar mi plan'}
        </button>

        <button
          type="button"
          className="ex-undo"
          hidden={!editing || undoStack.length === 0}
          onClick={() => {
            if (undoStack.length === 0) return;
            const prev = undoStack[undoStack.length - 1];
            setUndoStack((s) => s.slice(0, -1));
            onManualChange(prev, Object.keys(originalProfile.assign).some((id) => prev.assign[id] !== originalProfile.assign[id]));
            setFeedback({ kind: 'info', message: 'Último cambio deshecho.' });
          }}
        >
          Deshacer
        </button>

        <button
          type="button"
          className="ex-reset"
          hidden={!isModified}
          onClick={() => {
            setUndoStack([]);
            onManualChange(originalProfile, false);
            setFeedback({ kind: 'info', message: 'Plan original restaurado.' });
          }}
        >
          Restaurar plan original
        </button>

        <span className="ex-edit-summary">
          {isModified
            ? `Plan personalizado · ${currentProfile.extra} extracréditos · ${formatCop(currentProfile.cost)}`
            : ''}
        </span>
      </div>

      <p className="ex-edit-help" hidden={!editing}>
        Arrastra una materia a otro semestre o selecciónala para moverla. Te avisaremos si el cambio no es posible o aumenta el costo.
      </p>

      {feedback && (
        <div className={`ex-feedback ${feedback.kind}`} role="status" aria-live="polite">
          <span>{feedback.message}</span>
          {feedback.pendingProfile && (
            <>
              <button
                type="button"
                onClick={() => {
                  if (feedback.pendingProfile) applyProfile(feedback.pendingProfile);
                }}
              >
                Aplicar cambio
              </button>
              <button
                type="button"
                onClick={() => setFeedback({ kind: 'info', message: 'No se modificó tu plan.' })}
              >
                Cancelar
              </button>
            </>
          )}
        </div>
      )}

      {use3D ? (
        <Suspense fallback={<p className="muted">Cargando vista 3D…</p>}>
          <ThreeDependencyView
            layout={layout}
            selectedId={selectedId}
            onSelect={(id) => setSelectedId(id)}
            onFallbackTo2D={() => setUse3D(false)}
          />
        </Suspense>
      ) : (
        <div className="ex-content">
          <div
            ref={viewportRef}
            className="ex-viewport"
            tabIndex={0}
            role="region"
            aria-label="Malla navegable. Flechas para mover, más y menos para acercar o alejar."
            onKeyDown={(e) => {
              if (e.target !== viewportRef.current) return;
              const step = 48;
              if (e.key === 'ArrowLeft') setCamera((c) => ({ ...c, x: c.x + step }));
              else if (e.key === 'ArrowRight') setCamera((c) => ({ ...c, x: c.x - step }));
              else if (e.key === 'ArrowUp') setCamera((c) => ({ ...c, y: c.y + step }));
              else if (e.key === 'ArrowDown') setCamera((c) => ({ ...c, y: c.y - step }));
              else if (e.key === '+' || e.key === '=') zoomAt(1.25);
              else if (e.key === '-') zoomAt(0.8);
              else if (e.key === 'Home') fitView();
              else return;
              e.preventDefault();
            }}
            onPointerDown={(e) => {
              if (
                e.button !== 0 ||
                (e.target as HTMLElement).closest('.ex-zoom,.ex-minimap')
              ) {
                return;
              }
              if (e.pointerType === 'mouse' && (e.target as HTMLElement).closest('.ex-node')) return;
              if (pointersRef.current.size === 0) pannedRef.current = false;
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              lastGestureRef.current = gestureOf(pointersRef.current);
              if (e.pointerType === 'mouse' || pointersRef.current.size > 1) {
                viewportRef.current?.setPointerCapture(e.pointerId);
              }
              viewportRef.current?.classList.add('ex-dragging');
            }}
            onPointerMove={(e) => {
              if (dragState && e.pointerId === dragState.pointerId) {
                const moved =
                  dragState.moved ||
                  Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY) >= 6;
                if (!moved) return;
                e.preventDefault();
                const vp = viewportRef.current;
                if (vp) {
                  const r = vp.getBoundingClientRect();
                  if (e.clientX - r.left < 30) setCamera((c) => ({ ...c, x: c.x + 12 }));
                  else if (r.right - e.clientX < 30) setCamera((c) => ({ ...c, x: c.x - 12 }));
                }
                const targetTerm = targetTermAt(e.clientX, e.clientY);
                setDragState((prev) =>
                  prev
                    ? { ...prev, moved: true, curX: e.clientX, curY: e.clientY, targetTerm }
                    : null,
                );
                return;
              }

              if (!pointersRef.current.has(e.pointerId)) return;
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
              const g = gestureOf(pointersRef.current);
              const last = lastGestureRef.current;
              if (!g || !last) return;
              const dx = g.x - last.x;
              const dy = g.y - last.y;
              if (Math.abs(dx) + Math.abs(dy) > 2 || g.d !== last.d) {
                pannedRef.current = true;
              }
              if (g.d && last.d) {
                const vp = viewportRef.current;
                if (vp) {
                  const r = vp.getBoundingClientRect();
                  zoomAt(g.d / last.d, g.x - r.left, g.y - r.top);
                }
              } else {
                setCamera((c) => ({ ...c, x: c.x + dx, y: c.y + dy }));
              }
              lastGestureRef.current = g;
            }}
            onPointerUp={(e) => {
              if (dragState && e.pointerId === dragState.pointerId) {
                const d = dragState;
                setDragState(null);
                if (d.moved) {
                  suppressClickRef.current = true;
                  setTimeout(() => {
                    suppressClickRef.current = false;
                  }, 0);
                  if (d.targetTerm !== null) {
                    proposeMove(d.id, d.targetTerm);
                  }
                }
                return;
              }
              if (pointersRef.current.has(e.pointerId)) {
                pointersRef.current.delete(e.pointerId);
                lastGestureRef.current = gestureOf(pointersRef.current);
                if (pointersRef.current.size === 0) {
                  viewportRef.current?.classList.remove('ex-dragging');
                  setTimeout(() => {
                    pannedRef.current = false;
                  }, 0);
                }
              }
            }}
            onPointerCancel={(e) => {
              if (dragState && e.pointerId === dragState.pointerId) setDragState(null);
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size === 0) {
                viewportRef.current?.classList.remove('ex-dragging');
              }
            }}
            onLostPointerCapture={(e) => {
              if (dragState && e.pointerId === dragState.pointerId) setDragState(null);
              pointersRef.current.delete(e.pointerId);
              if (pointersRef.current.size === 0) {
                viewportRef.current?.classList.remove('ex-dragging');
              }
            }}
          >
            <div
              className={`ex-world${camera.k < 0.55 ? ' ex-far' : ''}`}
              style={{
                width: `${layout.width}px`,
                height: `${layout.height}px`,
                transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.k})`,
              }}
            >
              <svg
                className="dep-svg ex-lines"
                aria-hidden="true"
                width={layout.width}
                height={layout.height}
                viewBox={`0 0 ${layout.width} ${layout.height}`}
              >
                <defs>
                  {(
                    [
                      ['quiet', 'var(--muted)'],
                      ['up', 'var(--accent)'],
                      ['down', 'var(--good)'],
                      ['core', 'var(--warn)'],
                    ] as const
                  ).map(([id, color]) => (
                    <marker
                      key={id}
                      id={`ex-arrow-${id}`}
                      viewBox="0 0 10 10"
                      refX={9}
                      refY={5}
                      markerWidth={6}
                      markerHeight={6}
                      orient="auto-start-reverse"
                    >
                      <path d="M0 0 L10 5 L0 10 Z" fill={color} />
                    </marker>
                  ))}
                </defs>
                {layout.edges.map((e, idx) => {
                  const a = layout.canonicalPositions.get(e.a);
                  const b = layout.canonicalPositions.get(e.b);
                  if (!a || !b) return null;
                  let d: string;
                  if (a.x === b.x) {
                    const x = a.x + layout.nodeW;
                    const y = a.y + layout.nodeH / 2;
                    const z = b.y + layout.nodeH / 2;
                    d = `M${x} ${y} C${x + 35} ${y},${x + 35} ${z},${x} ${z}`;
                  } else {
                    const forward = b.x > a.x;
                    const x = a.x + (forward ? layout.nodeW : 0);
                    const y = a.y + layout.nodeH / 2;
                    const u = b.x + (forward ? 0 : layout.nodeW);
                    const v = b.y + layout.nodeH / 2;
                    const m = (x + u) / 2;
                    d = `M${x} ${y} C${m} ${y},${m} ${v},${u} ${v}`;
                  }
                  let kind: 'quiet' | 'up' | 'down' | 'core' = 'quiet';
                  if (selectedId) {
                    if (e.kind === 'core' && (e.a === selectedId || e.b === selectedId)) kind = 'core';
                    else if (e.kind !== 'core' && upSet.has(e.a) && (e.b === selectedId || upSet.has(e.b))) {
                      kind = 'up';
                    } else if (
                      e.kind !== 'core' &&
                      downSet.has(e.b) &&
                      (e.a === selectedId || downSet.has(e.a))
                    ) {
                      kind = 'down';
                    }
                  }
                  return (
                    <path
                      key={`${e.a}-${e.b}-${idx}`}
                      d={d}
                      fill="none"
                      className={`ex-edge ${kind}${selectedId && kind === 'quiet' ? ' ex-faded' : ''}`}
                      markerEnd={`url(#ex-arrow-${kind})`}
                      strokeDasharray={e.kind !== 'required' ? '5 4' : undefined}
                    />
                  );
                })}
              </svg>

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
                      const isSel = selectedId === c.id;
                      const isMoving = dragState?.moved && dragState.id === c.id;
                      const stCls = c.approved
                        ? 'is-done'
                        : c.historyStatus === 'failed'
                          ? 'is-failed'
                          : 'is-pending';
                      const relCls = [
                        isSel ? 'ex-selected' : '',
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
                          className={`ex-node ${stCls} ${col.approved ? 'is-history' : 'is-planned'} ${relCls}`}
                          style={{ left: `${n.x}px`, top: `${n.y}px` }}
                          data-history-course={n.historical ? c.id : undefined}
                          data-course-node={!n.historical ? c.id : undefined}
                          aria-pressed={isSel}
                          aria-label={`${c.name}, ${c.cr} créditos, ${statusLabel(c)}, ${
                            col.approved ? 'malla original' : 'plan futuro'
                          }`}
                          onPointerDown={(e) => {
                            if (!editing || col.approved || e.button !== 0 || dragState) return;
                            e.stopPropagation();
                            viewportRef.current?.setPointerCapture(e.pointerId);
                            setDragState({
                              id: c.id,
                              name: c.name,
                              pointerId: e.pointerId,
                              startX: e.clientX,
                              startY: e.clientY,
                              curX: e.clientX,
                              curY: e.clientY,
                              moved: false,
                              targetTerm: null,
                            });
                          }}
                          onClick={() => {
                            if (pannedRef.current || suppressClickRef.current) return;
                            const nextId = selectedId === c.id ? null : c.id;
                            setSelectedId(nextId);
                            setSrStatus(nextId ? `${c.name} seleccionada` : 'Selección eliminada');
                          }}
                          onFocus={() => {
                            if (!pannedRef.current && !n.historical) ensureVisible(c.id);
                          }}
                        >
                          <span className="ex-name">{c.name}</span>
                          <small>
                            {c.cr} CR · {statusLabel(c)}
                            {n.historical && c.term !== undefined
                              ? ` · Plan: ${c.term}.º`
                              : !col.approved && c.term !== undefined && c.term !== c.level
                                ? ` · Malla: ${c.level}.º`
                                : ''}
                          </small>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>

            {dragState?.moved && viewportRef.current && (
              <div
                className="ex-ghost"
                style={{
                  left: `${dragState.curX - viewportRef.current.getBoundingClientRect().left + 10}px`,
                  top: `${dragState.curY - viewportRef.current.getBoundingClientRect().top + 10}px`,
                }}
              >
                {dragState.name}
              </div>
            )}

            <div className="ex-zoom">
              <button type="button" data-zoom="out" aria-label="Alejar" onClick={() => zoomAt(0.8)}>
                −
              </button>
              <output className="ex-percent" aria-label="Nivel de zoom">
                {Math.round(camera.k * 100)}%
              </output>
              <button type="button" data-zoom="in" aria-label="Acercar" onClick={() => zoomAt(1.25)}>
                +
              </button>
            </div>

            <svg
              ref={miniRef}
              className="ex-minimap"
              role="img"
              aria-label="Minimapa: pulsa para desplazar la vista"
              tabIndex={0}
              viewBox="0 0 180 100"
              onPointerDown={(e) => {
                e.stopPropagation();
                miniRef.current?.setPointerCapture(e.pointerId);
                moveMinimap(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (miniRef.current?.hasPointerCapture(e.pointerId)) {
                  moveMinimap(e.clientX, e.clientY);
                }
              }}
              onKeyDown={(e) => {
                const d = 70;
                if (e.key === 'ArrowLeft') setCamera((c) => ({ ...c, x: c.x + d }));
                else if (e.key === 'ArrowRight') setCamera((c) => ({ ...c, x: c.x - d }));
                else if (e.key === 'ArrowUp') setCamera((c) => ({ ...c, y: c.y + d }));
                else if (e.key === 'ArrowDown') setCamera((c) => ({ ...c, y: c.y - d }));
                else if (e.key === 'Enter') fitView();
                else return;
                e.preventDefault();
              }}
            >
              {layout.columns.flatMap((col) =>
                col.nodes.map((n, j) => (
                  <rect
                    key={`${col.label}-${n.course.id}-${j}`}
                    x={miniX + n.x * miniScale}
                    y={miniY + n.y * miniScale}
                    width={layout.nodeW * miniScale}
                    height={Math.max(2, layout.nodeH * miniScale)}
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
                x={miniX + miniBoxX * miniScale}
                y={miniY + miniBoxY * miniScale}
                width={Math.max(1, (miniBoxR - miniBoxX) * miniScale)}
                height={Math.max(1, (miniBoxB - miniBoxY) * miniScale)}
              />
            </svg>
          </div>

          <aside
            className="ex-inspect"
            hidden={!selectedCourse}
            aria-label="Información de materia"
          >
            {selectedCourse && (
              <>
                <div className="ex-inspect-head">
                  <h4>{selectedCourse.name}</h4>
                  <button
                    type="button"
                    aria-label="Cerrar información"
                    onClick={() => setSelectedId(null)}
                  >
                    ×
                  </button>
                </div>
                <p className="muted">
                  {selectedCourse.id} · {selectedCourse.cr} CR · {statusLabel(selectedCourse)} · Malla original:{' '}
                  {selectedCourse.level}.º
                  {!selectedCourse.approved && selectedCourse.term !== undefined
                    ? ` · Plan: ${selectedCourse.term}.º`
                    : ''}
                </p>

                {!selectedCourse.approved && selectedCourse.term !== undefined && (
                  <button
                    type="button"
                    className="ex-link"
                    onClick={() => centerNode(selectedCourse.id)}
                  >
                    Ver en mi plan
                  </button>
                )}

                {editing && !selectedCourse.approved && selectedCourse.term !== undefined && (
                  <>
                    <label>
                      Mover al semestre
                      <select
                        aria-label="Mover al semestre"
                        value={moveTargetTerm}
                        onChange={(e) => setMoveTargetTerm(Number(e.target.value))}
                      >
                        {state.terms.map((t) => (
                          <option key={t.t} value={t.t}>
                            Semestre {t.t}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      type="button"
                      onClick={() => proposeMove(selectedCourse.id, moveTargetTerm)}
                    >
                      Mover materia
                    </button>
                  </>
                )}

                {(
                  [
                    [
                      selectedCourse.allReq || selectedCourse.req.length < 2
                        ? 'Prerrequisitos directos'
                        : 'Prerrequisitos alternativos (uno de ellos)',
                      selectedCourse.req,
                    ],
                    ...(selectedCourse.core?.length
                      ? ([['Correquisitos', selectedCourse.core]] as const)
                      : []),
                    [
                      'Prerrequisitos indirectos',
                      [...upSet].filter((a) => !selectedCourse.req.includes(a)),
                    ],
                    ['Materias dependientes', [...downSet]],
                  ] as const
                ).map(([heading, ids]) => (
                  <div key={heading}>
                    <h5>{heading}</h5>
                    {ids.length === 0 ? (
                      <p className="muted">Ninguno registrado</p>
                    ) : (
                      ids.map((id) => {
                        const target = courseById.get(id);
                        return (
                          <button
                            key={id}
                            type="button"
                            className="ex-link"
                            disabled={!target}
                            onClick={() => {
                              if (target?.approved && !showApproved) setShowApproved(true);
                              setSelectedId(id);
                              requestAnimationFrame(() => centerNode(id));
                            }}
                          >
                            {(target?.name || nameMap.get(id) || id) +
                              (target?.approved ? ' · Aprobada' : '')}
                          </button>
                        );
                      })
                    )}
                  </div>
                ))}
              </>
            )}
          </aside>
        </div>
      )}

      <div className="ex-foot">
        <span>
          <i className="ex-dot approved" /> Aprobada
        </span>
        <span>
          <i className="ex-dot failed" /> Perdida
        </span>
        <span>
          <i className="ex-dot pending" /> Sin cursar
        </span>
        <span>
          <i className="ex-dash" /> Alternativa o correquisito
        </span>
        <span className="ex-hint">Arrastra para moverte · rueda para acercar</span>
      </div>
      <p className="ex-sr ex-status" role="status">
        {srStatus}
      </p>
    </section>
  );
}
