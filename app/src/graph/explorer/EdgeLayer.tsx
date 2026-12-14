import type { ExplorerEdge, ExplorerLayout } from '../layout';

type EdgeTone = 'quiet' | 'up' | 'down' | 'core';

const ARROW_COLORS: ReadonlyArray<readonly [EdgeTone, string]> = [
  ['quiet', 'var(--muted)'],
  ['up', 'var(--accent)'],
  ['down', 'var(--good)'],
  ['core', 'var(--warn)'],
];

/** Which dependency chains are lit up for the selected course. */
export interface Highlight {
  selectedId: string | null;
  upSet: ReadonlySet<string>;
  downSet: ReadonlySet<string>;
}

/** Bezier path between two positioned nodes (same-column edges loop out to the right). */
function edgePath(layout: ExplorerLayout, e: ExplorerEdge): string | null {
  const a = layout.canonicalPositions.get(e.a);
  const b = layout.canonicalPositions.get(e.b);
  if (!a || !b) return null;
  const { nodeW, nodeH } = layout;
  if (a.x === b.x) {
    const x = a.x + nodeW;
    const y = a.y + nodeH / 2;
    const z = b.y + nodeH / 2;
    return `M${x} ${y} C${x + 35} ${y},${x + 35} ${z},${x} ${z}`;
  }
  const forward = b.x > a.x;
  const x = a.x + (forward ? nodeW : 0);
  const y = a.y + nodeH / 2;
  const u = b.x + (forward ? 0 : nodeW);
  const v = b.y + nodeH / 2;
  const m = (x + u) / 2;
  return `M${x} ${y} C${m} ${y},${m} ${v},${u} ${v}`;
}

function edgeTone(e: ExplorerEdge, { selectedId, upSet, downSet }: Highlight): EdgeTone {
  if (!selectedId) return 'quiet';
  if (e.kind === 'core') {
    return e.a === selectedId || e.b === selectedId ? 'core' : 'quiet';
  }
  if (upSet.has(e.a) && (e.b === selectedId || upSet.has(e.b))) return 'up';
  if (downSet.has(e.b) && (e.a === selectedId || downSet.has(e.a))) return 'down';
  return 'quiet';
}

interface EdgeLayerProps {
  layout: ExplorerLayout;
  highlight: Highlight;
}

/** SVG layer with every prerequisite arrow of the curriculum. */
export function EdgeLayer({ layout, highlight }: EdgeLayerProps) {
  return (
    <svg
      className="dep-svg ex-lines"
      aria-hidden="true"
      width={layout.width}
      height={layout.height}
      viewBox={`0 0 ${layout.width} ${layout.height}`}
    >
      <defs>
        {ARROW_COLORS.map(([tone, color]) => (
          <marker
            key={tone}
            id={`ex-arrow-${tone}`}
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
        const d = edgePath(layout, e);
        if (!d) return null;
        const tone = edgeTone(e, highlight);
        const faded = highlight.selectedId && tone === 'quiet' ? ' ex-faded' : '';
        return (
          <path
            key={`${e.a}-${e.b}-${idx}`}
            d={d}
            fill="none"
            className={`ex-edge ${tone}${faded}`}
            markerEnd={`url(#ex-arrow-${tone})`}
            strokeDasharray={e.kind !== 'required' ? '5 4' : undefined}
          />
        );
      })}
    </svg>
  );
}
