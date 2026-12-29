import { useEffect, useId, useMemo, useState } from 'react';
import type { DiagramNode, DiagramSpec } from '../content/types';
import { ZoomIcon } from './Icons';

const DEFAULT_W = 132;
const DEFAULT_H = 48;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

function boxOf(node: DiagramNode): Box {
  const w = node.w ?? DEFAULT_W;
  const h = node.h ?? DEFAULT_H;
  return { x: node.x, y: node.y, w, h, cx: node.x + w / 2, cy: node.y + h / 2 };
}

function boundaryPoint(box: Box, towardX: number, towardY: number, pad: number) {
  const dx = towardX - box.cx;
  const dy = towardY - box.cy;
  if (dx === 0 && dy === 0) return { x: box.cx, y: box.cy };
  const tx = dx === 0 ? Number.POSITIVE_INFINITY : (box.w / 2 + pad) / Math.abs(dx);
  const ty = dy === 0 ? Number.POSITIVE_INFINITY : (box.h / 2 + pad) / Math.abs(dy);
  const t = Math.min(tx, ty);
  return { x: box.cx + dx * t, y: box.cy + dy * t };
}

export function ChapterDiagram({
  spec,
  stepIndex,
  testId = 'chapter-diagram',
}: {
  spec: DiagramSpec;
  stepIndex: number;
  testId?: string;
}) {
  const safeId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const markerId = `diagram-arrow-${safeId}`;
  const step = spec.steps[Math.max(0, Math.min(spec.steps.length - 1, stepIndex))];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setSelectedId(null);
  }, [stepIndex]);

  const boxes = useMemo(() => {
    const map = new Map<string, Box>();
    for (const node of spec.nodes) map.set(node.id, boxOf(node));
    return map;
  }, [spec]);

  const activeNodes = useMemo(() => new Set(step.active), [step]);
  const activeEdges = useMemo(() => new Set(step.edges), [step]);
  const selected = selectedId ? spec.nodes.find((node) => node.id === selectedId) : undefined;

  return (
    <div
      className={`chapter-diagram${zoomed ? ' is-zoomed' : ''}`}
      data-testid={testId}
      data-diagram-step={stepIndex}
      data-diagram-selected={selectedId ?? ''}
    >
      <div className="diagram-meta">
        <span className="diagram-step-count">
          step {Math.min(stepIndex + 1, spec.steps.length)}/{spec.steps.length}
        </span>
        <button
          type="button"
          className="diagram-zoom"
          data-testid="diagram-zoom"
          aria-pressed={zoomed}
          onClick={() => setZoomed((value) => !value)}
        >
          <ZoomIcon size={13} />
          <span>{zoomed ? 'Fit' : 'Zoom'}</span>
        </button>
      </div>

      <div className="diagram-canvas">
        <svg
          viewBox="0 0 720 330"
          role="group"
          aria-label="Step-driven architecture diagram. Select a node for details."
          className="diagram-svg"
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 0 L 10 5 L 0 10 z" className="diagram-arrow" />
            </marker>
          </defs>

          {spec.edges.map((edge) => {
            const from = boxes.get(edge.from);
            const to = boxes.get(edge.to);
            if (!from || !to) return null;
            const start = boundaryPoint(from, to.cx, to.cy, 2);
            const end = boundaryPoint(to, from.cx, from.cy, 6);
            const active = activeEdges.has(edge.id);
            const mx = (start.x + end.x) / 2;
            const my = (start.y + end.y) / 2;
            return (
              <g
                key={edge.id}
                className={`diagram-edge${active ? ' is-active' : ' is-idle'}${edge.dashed ? ' is-dashed' : ''}`}
                data-edge={edge.id}
                data-active={active ? 'true' : undefined}
              >
                <line
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  markerEnd={active ? `url(#${markerId})` : undefined}
                />
                {edge.label ? (
                  <text x={mx} y={my - 5} textAnchor="middle" className="diagram-edge-label">
                    {edge.label}
                  </text>
                ) : null}
              </g>
            );
          })}

          {spec.nodes.map((node) => {
            const box = boxes.get(node.id)!;
            const active = activeNodes.has(node.id);
            const isSelected = selectedId === node.id;
            return (
              <g
                key={node.id}
                transform={`translate(${box.x} ${box.y})`}
                className={`diagram-node${active ? ' is-active' : ' is-dim'}${isSelected ? ' is-selected' : ''}`}
                data-node={node.id}
                data-kind={node.kind}
                role="button"
                tabIndex={0}
                aria-label={`${node.label}${node.sub ? `, ${node.sub}` : ''}. ${node.detail}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedId((prev) => (prev === node.id ? null : node.id))}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedId((prev) => (prev === node.id ? null : node.id));
                  }
                }}
              >
                <rect className="diagram-node-box" width={box.w} height={box.h} rx="2" />
                <rect className="diagram-node-accent" width="2" height={box.h} />
                <text
                  className="diagram-node-label"
                  x={box.w / 2}
                  y={node.sub ? 21 : box.h / 2 + 4}
                  textAnchor="middle"
                >
                  {node.label}
                </text>
                {node.sub ? (
                  <text className="diagram-node-sub" x={box.w / 2} y={36} textAnchor="middle">
                    {node.sub}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>
      </div>

      <div className="diagram-caption" role="status" aria-live="polite">
        {selected ? (
          <>
            <div className="diagram-caption-head">
              <span className="diagram-caption-title">{selected.label}</span>
              <button type="button" className="diagram-clear" onClick={() => setSelectedId(null)}>
                close
              </button>
            </div>
            <p>{selected.detail}</p>
          </>
        ) : (
          <p key={stepIndex} className="diagram-caption-text">
            {step.caption}
          </p>
        )}
      </div>
    </div>
  );
}

export default ChapterDiagram;
