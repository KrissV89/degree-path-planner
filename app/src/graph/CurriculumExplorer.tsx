import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import type { Course, PlannerState, ScheduleProfile } from '../domain/types';
import { formatCop } from '../config/publication';
import { buildExplorerLayout, dependencyClosure } from './layout';
import { ColumnsLayer } from './explorer/ColumnsLayer';
import { EdgeLayer } from './explorer/EdgeLayer';
import { EditToolbar } from './explorer/EditToolbar';
import { SearchBar } from './explorer/SearchBar';
import { ExplorerLegend } from './explorer/ExplorerLegend';
import { InspectPanel } from './explorer/InspectPanel';
import { Minimap, minimapFit } from './explorer/Minimap';
import { useCamera } from './explorer/useCamera';
import { useMoveEditor } from './explorer/useMoveEditor';
import { useFullscreen } from './explorer/useFullscreen';
import { useViewportPointers } from './explorer/useViewportPointers';

const ThreeDependencyView = lazy(() => import('./ThreeDependencyView'));

interface CurriculumExplorerProps {
  courses: Course[];
  state: PlannerState;
  originalProfile: ScheduleProfile;
  currentProfile: ScheduleProfile;
  onManualChange: (nextProfile: ScheduleProfile, modified: boolean) => void;
}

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
  const fullBtnRef = useRef<HTMLButtonElement | null>(null);

  const [showApproved, setShowApproved] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [use3D, setUse3D] = useState(false);
  const [moveTargetTerm, setMoveTargetTerm] = useState<number>(state.terms[0]?.t ?? 1);
  const [srStatus, setSrStatus] = useState('');

  useEffect(() => {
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

  const { expanded, toggleFullscreen, collapseOverlay } = useFullscreen(rootRef, fullBtnRef);
  const { feedback, setFeedback, isModified, undoStack, proposeMove, applyProfile, undo, restoreOriginal } =
    useMoveEditor({ courses, state, courseById, editing, originalProfile, currentProfile, onManualChange });
  const { camera, setCamera, cameraRef, fitView, zoomAt, centerNode, ensureVisible } = useCamera({
    viewportRef,
    layout,
    use3D,
    showApproved,
    originalProfile,
  });

  useEffect(() => {
    if (selectedCourse && !selectedCourse.approved && selectedCourse.term !== undefined) {
      setMoveTargetTerm(selectedCourse.term);
    }
  }, [selectedCourse]);

  const { dragState, startDrag, wasPanOrDrag, wasPanned, handlers } = useViewportPointers({
    viewportRef,
    layout,
    cameraRef,
    setCamera,
    zoomAt,
    fitView,
    onDrop: proposeMove,
  });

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

  const pickCourse = (course: { id: string; name: string; approved: boolean }) => {
    if (course.approved && !showApproved) setShowApproved(true);
    setSelectedId(course.id);
    setSrStatus(`${course.name} seleccionada`);
    requestAnimationFrame(() => centerNode(course.id));
  };

  const toggleSelect = (course: { id: string; name: string }) => {
    if (wasPanOrDrag()) return;
    const nextId = selectedId === course.id ? null : course.id;
    setSelectedId(nextId);
    setSrStatus(nextId ? `${course.name} seleccionada` : 'Selección eliminada');
  };

  const { scale: miniScale, offsetX: miniX, offsetY: miniY } = minimapFit(layout);
  const vpW = viewportRef.current?.clientWidth ?? 640;
  const vpH = viewportRef.current?.clientHeight ?? 420;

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
    setCamera((cam) =>
      cam.withWorldPointAtCenter(
        { x: (v.x - miniX) / miniScale, y: (v.y - miniY) / miniScale },
        { w: vp.clientWidth, h: vp.clientHeight },
      ),
    );
  };

  return (
    <section
      ref={rootRef}
      className={`panel dependency explorer${editing ? ' ex-editing' : ''}${expanded ? ' ex-expanded' : ''}`}
      onKeyDown={(e) => {
        if (e.key === 'Escape') collapseOverlay();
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
        <SearchBar courses={layout.courses} onPick={pickCourse} onStatus={setSrStatus} />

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

      <EditToolbar
        editing={editing}
        canUndo={undoStack.length > 0}
        isModified={isModified}
        summary={`Plan personalizado · ${currentProfile.extra} extracréditos · ${formatCop(currentProfile.cost)}`}
        feedback={feedback}
        onToggleEditing={() => {
          setEditing((v) => !v);
          setFeedback(null);
        }}
        onUndo={undo}
        onRestore={restoreOriginal}
        onApply={applyProfile}
        onDismiss={() => setFeedback({ kind: 'info', message: 'No se modificó tu plan.' })}
      />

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
            {...handlers}
          >
            <div
              className={`ex-world${camera.k < 0.55 ? ' ex-far' : ''}`}
              style={{
                width: `${layout.width}px`,
                height: `${layout.height}px`,
                transform: `translate(${camera.x}px,${camera.y}px) scale(${camera.k})`,
              }}
            >
              <EdgeLayer layout={layout} highlight={{ selectedId, upSet, downSet }} />

              <ColumnsLayer
                layout={layout}
                selectedId={selectedId}
                upSet={upSet}
                downSet={downSet}
                relatedSet={relatedSet}
                dragState={dragState}
                canDrag={editing && !dragState}
                onStartDrag={startDrag}
                onToggleSelect={toggleSelect}
                onNodeFocus={(n) => {
                  if (!wasPanned() && !n.historical) ensureVisible(n.course.id);
                }}
              />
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

            <Minimap
              ref={miniRef}
              layout={layout}
              camera={camera}
              viewportSize={{ w: vpW, h: vpH }}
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
                if (e.key === 'ArrowLeft') setCamera((c) => c.panBy(d, 0));
                else if (e.key === 'ArrowRight') setCamera((c) => c.panBy(-d, 0));
                else if (e.key === 'ArrowUp') setCamera((c) => c.panBy(0, d));
                else if (e.key === 'ArrowDown') setCamera((c) => c.panBy(0, -d));
                else if (e.key === 'Enter') fitView();
                else return;
                e.preventDefault();
              }}
            />
          </div>

          <InspectPanel
            course={selectedCourse}
            courseById={courseById}
            nameById={nameMap}
            terms={state.terms}
            upSet={upSet}
            downSet={downSet}
            editing={editing}
            moveTargetTerm={moveTargetTerm}
            onMoveTargetChange={setMoveTargetTerm}
            onMove={proposeMove}
            onCenter={centerNode}
            onSelect={(id) => {
              if (courseById.get(id)?.approved && !showApproved) setShowApproved(true);
              setSelectedId(id);
              requestAnimationFrame(() => centerNode(id));
            }}
            onClose={() => setSelectedId(null)}
          />
        </div>
      )}

      <ExplorerLegend />
      <p className="ex-sr ex-status" role="status">
        {srStatus}
      </p>
    </section>
  );
}
