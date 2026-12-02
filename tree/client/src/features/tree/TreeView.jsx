import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { layoutTree } from './layoutTree.js';

function drawEdge({ fromId, toId, x1, y1, x2, y2 }, highlighted) {
  const mx = (x1 + x2) / 2;
  return <path key={`${fromId}-${toId}`} className="tree-edge" data-highlighted={highlighted}
    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`} />;
}

export default function TreeView({ tree, selectedId, highlightPath, onNodeClick, busy }) {
  const layout = useMemo(() => layoutTree(tree), [tree]);
  const readingOrder = useMemo(() => [...layout.nodes].sort((a, b) => a.depth - b.depth || a.y - b.y), [layout]);
  const graph = useRef(null);
  const selectedNode = useRef(null);
  const pathIds = new Set(highlightPath.map(({ id }) => id));
  const normalEdges = [];
  const pathEdges = [];

  for (const edge of layout.edges) {
    const highlighted = pathIds.has(edge.fromId) && pathIds.has(edge.toId);
    (highlighted ? pathEdges : normalEdges).push(drawEdge(edge, highlighted));
  }

  useLayoutEffect(() => {
    const labels = Array.from(graph.current.querySelectorAll('.tree-node__label'));

    function fitLabels() {
      for (const label of labels) label.removeAttribute('textLength');
      const widths = labels.map((label) => label.getComputedTextLength());
      labels.forEach((label, index) => {
        const limit = label.parentElement.dataset.root === 'true' ? 48 : 144;
        if (widths[index] > limit) label.setAttribute('textLength', limit);
      });
    }

    fitLabels();
    document.fonts.addEventListener('loadingdone', fitLabels);
    return () => document.fonts.removeEventListener('loadingdone', fitLabels);
  }, [layout, selectedId, highlightPath]);

  useEffect(() => {
    if (selectedId != null) selectedNode.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [selectedId, layout]);

  return (
    <div className="tree-canvas">
      <svg ref={graph} className="tree-graph" width={layout.width} height={layout.height} role="group" aria-label={`${tree.name} tree`}>
        <g aria-hidden="true">{normalEdges}{pathEdges}</g>
        {readingOrder.map(({ id, name, x, y, isRoot }) => {
          const selected = id === selectedId;
          const label = name.length > 18 ? `${name.slice(0, 17)}…` : name;

          function activate() {
            if (!busy) onNodeClick(name);
          }

          return (
            <g key={id} ref={selected ? selectedNode : undefined} className="tree-node"
              transform={`translate(${x}, ${y})`} data-root={isRoot} data-highlighted={pathIds.has(id)}
              role="button" tabIndex={0} aria-label={`${name}${isRoot ? ' (group)' : ''}`}
              aria-pressed={selected} aria-disabled={busy || undefined}
              onClick={activate} onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                if (!event.repeat) activate();
              }}>
              <title>{name}</title>
              {selected && <circle className="tree-node__halo" aria-hidden="true" />}
              <circle className="tree-node__focus" aria-hidden="true" />
              <circle className="tree-node__circle" aria-hidden="true" />
              <text y={isRoot ? 5 : 37} textAnchor="middle" className="tree-node__label" aria-hidden="true"
                lengthAdjust="spacingAndGlyphs">{label}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
