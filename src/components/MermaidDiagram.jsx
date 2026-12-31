import { useMemo, useState } from 'react';

function parseNodeToken(raw) {
  const token = raw.trim();
  // Match id["label"], id[label], id(label), id{label}, id((label))
  const match = token.match(/^([A-Za-z0-9_-]+)\s*(?:\[\["?(.*?)"?\]\]|\["?(.*?)"?\]|\(\("?(.*?)"?\)\)|\("?(.*?)"?\)|\{"?(.*?)"?\})?$/);
  if (!match) {
    const cleanId = token.replace(/[^A-Za-z0-9_-]/g, '_') || 'node';
    return { id: cleanId, label: token.replace(/^["']|["']$/g, '') };
  }
  const id = match[1];
  const label = match[2] ?? match[3] ?? match[4] ?? match[5] ?? match[6] ?? id;
  return { id, label: label.replace(/^["']|["']$/g, '').trim() };
}

function parseMermaidFlowchart(code) {
  const lines = code
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l && !l.startsWith('%%') && !l.startsWith('style ') && !l.startsWith('classDef '));

  if (lines.length === 0) return null;

  const header = lines[0];
  const isLR = /\b(LR|RL)\b/i.test(header);
  const nodes = new Map();
  const edges = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (/^(subgraph|end)\b/i.test(line)) continue;

    // Support chained edges like A --> B --> C or labeled edges A -->|label| B
    const parts = line.split(/\s*(?:-->|---|-\.->|==>)\s*(?:\|([^|]+)\|)?\s*/);
    if (parts.length < 3) {
      // Single standalone node definition
      if (/^[A-Za-z0-9_-]+\s*[\[\(\{]/.test(line)) {
        const n = parseNodeToken(line);
        if (!nodes.has(n.id)) nodes.set(n.id, n);
      }
      continue;
    }

    // parts comes out as [node0, label0OrUndefined, node1, label1OrUndefined, node2, ...]
    for (let idx = 0; idx + 2 < parts.length; idx += 2) {
      const from = parseNodeToken(parts[idx]);
      const edgeLabel = parts[idx + 1] ? parts[idx + 1].trim() : '';
      const to = parseNodeToken(parts[idx + 2]);

      if (!nodes.has(from.id) || from.label !== from.id) nodes.set(from.id, from);
      if (!nodes.has(to.id) || to.label !== to.id) nodes.set(to.id, to);
      edges.push({ from: from.id, to: to.id, label: edgeLabel });
    }
  }

  if (nodes.size === 0 || edges.length === 0) return null;

  // Assign topological layers via BFS/longest-path
  const inDegree = new Map();
  const adj = new Map();
  for (const id of nodes.keys()) {
    inDegree.set(id, 0);
    adj.set(id, []);
  }
  for (const e of edges) {
    adj.get(e.from)?.push(e.to);
    inDegree.set(e.to, (inDegree.get(e.to) || 0) + 1);
  }

  const level = new Map();
  const queue = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) {
      level.set(id, 0);
      queue.push(id);
    }
  }
  if (queue.length === 0) {
    const firstId = nodes.keys().next().value;
    level.set(firstId, 0);
    queue.push(firstId);
  }

  let head = 0;
  while (head < queue.length && head < 200) {
    const curr = queue[head++];
    const currLvl = level.get(curr) || 0;
    for (const next of adj.get(curr) || []) {
      const nextLvl = Math.max(level.get(next) ?? 0, currLvl + 1);
      if (nextLvl <= nodes.size) {
        level.set(next, nextLvl);
        if (!queue.includes(next)) queue.push(next);
      }
    }
  }

  const layers = [];
  for (const node of nodes.values()) {
    const lvl = level.get(node.id) ?? 0;
    if (!layers[lvl]) layers[lvl] = [];
    layers[lvl].push(node);
  }

  return { isLR, nodes, edges, layers: layers.filter(Boolean) };
}

export default function MermaidDiagram({ code }) {
  const [showCode, setShowCode] = useState(false);
  const parsed = useMemo(() => parseMermaidFlowchart(code), [code]);

  if (!parsed || showCode) {
    return (
      <div style={{ margin: '12px 0', background: '#141720', border: '1px solid #2a2d3a', borderRadius: 10, overflow: 'hidden' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 12px', background: '#1e1e2e', borderBottom: '1px solid rgba(255,255,255,0.06)', fontSize: 11, color: '#9ca3af' }}>
          <span>🗺️ DIAGRAM {parsed ? '(SOURCE)' : ''}</span>
          {parsed && (
            <button
              onClick={() => setShowCode(false)}
              style={{ background: 'rgba(79,142,247,0.16)', border: '1px solid rgba(79,142,247,0.35)', color: '#93c5fd', borderRadius: 6, padding: '2px 10px', fontSize: 11, cursor: 'pointer' }}
            >
              View Visual
            </button>
          )}
        </div>
        <pre style={{ margin: 0, padding: 14, fontSize: 12, color: '#cbd5e1', overflowX: 'auto', fontFamily: '"Fira Code", monospace' }}>
          {code}
        </pre>
      </div>
    );
  }

  const boxW = 190;
  const boxH = 54;
  const gapX = 48;
  const gapY = 54;
  const pad = 24;

  const maxPerLayer = Math.max(...parsed.layers.map(l => l.length));
  const coords = new Map();

  let width = 0;
  let height = 0;

  if (parsed.isLR) {
    width = pad * 2 + parsed.layers.length * boxW + Math.max(0, parsed.layers.length - 1) * gapX;
    height = pad * 2 + maxPerLayer * boxH + Math.max(0, maxPerLayer - 1) * gapY;
    parsed.layers.forEach((layer, lx) => {
      const colH = layer.length * boxH + Math.max(0, layer.length - 1) * gapY;
      const startY = (height - colH) / 2;
      layer.forEach((node, ny) => {
        coords.set(node.id, {
          x: pad + lx * (boxW + gapX),
          y: startY + ny * (boxH + gapY),
          node
        });
      });
    });
  } else {
    width = pad * 2 + maxPerLayer * boxW + Math.max(0, maxPerLayer - 1) * gapX;
    height = pad * 2 + parsed.layers.length * boxH + Math.max(0, parsed.layers.length - 1) * gapY;
    parsed.layers.forEach((layer, ly) => {
      const rowW = layer.length * boxW + Math.max(0, layer.length - 1) * gapX;
      const startX = (width - rowW) / 2;
      layer.forEach((node, nx) => {
        coords.set(node.id, {
          x: startX + nx * (boxW + gapX),
          y: pad + ly * (boxH + gapY),
          node
        });
      });
    });
  }

  return (
    <div style={{ margin: '12px 0', background: 'rgba(14, 18, 34, 0.92)', border: '1px solid rgba(134, 57, 110, 0.45)', borderRadius: 12, overflow: 'hidden' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 14px', background: 'rgba(29, 53, 109, 0.35)', borderBottom: '1px solid rgba(82, 54, 111, 0.4)', fontSize: 11, color: '#cbd5e1' }}>
        <span>🗺️ VISUAL FLOW</span>
        <button
          onClick={() => setShowCode(true)}
          style={{ background: 'rgba(194, 62, 115, 0.18)', border: '1px solid rgba(194, 62, 115, 0.4)', color: '#f3b8d0', borderRadius: 6, padding: '2px 10px', fontSize: 11, cursor: 'pointer' }}
        >
          View Code
        </button>
      </div>

      <div style={{ overflowX: 'auto', padding: 8 }}>
        <svg width={Math.max(width, 320)} height={height} viewBox={`0 0 ${Math.max(width, 320)} ${height}`} style={{ display: 'block', margin: '0 auto' }}>
          <defs>
            <marker id="aura-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 1 L 10 5 L 0 9 z" fill="rgb(194, 62, 115)" />
            </marker>
          </defs>

          {parsed.edges.map((edge, idx) => {
            const from = coords.get(edge.from);
            const to = coords.get(edge.to);
            if (!from || !to) return null;

            const x1 = parsed.isLR ? from.x + boxW : from.x + boxW / 2;
            const y1 = parsed.isLR ? from.y + boxH / 2 : from.y + boxH;
            const x2 = parsed.isLR ? to.x : to.x + boxW / 2;
            const y2 = parsed.isLR ? to.y + boxH / 2 : to.y;
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;

            const pathD = parsed.isLR
              ? `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${x1} ${midY}, ${x2} ${midY}, ${x2} ${y2}`;

            return (
              <g key={idx}>
                <path d={pathD} fill="none" stroke="rgb(134, 57, 110)" strokeWidth="2" strokeOpacity="0.9" markerEnd="url(#aura-arrow)" />
                {edge.label && (
                  <g>
                    <rect x={midX - 42} y={midY - 10} width="84" height="20" rx="6" fill="#14172b" stroke="rgb(82, 54, 111)" strokeWidth="1" />
                    <text x={midX} y={midY + 4} textAnchor="middle" fill="#f3b8d0" fontSize="10" fontFamily="Inter, system-ui, sans-serif">
                      {edge.label.slice(0, 16)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {Array.from(coords.values()).map(({ x, y, node }) => (
            <g key={node.id}>
              <rect x={x} y={y} width={boxW} height={boxH} rx="10" fill="rgba(29, 53, 109, 0.55)" stroke="rgb(194, 62, 115)" strokeOpacity="0.7" strokeWidth="1.4" />
              <foreignObject x={x + 8} y={y + 4} width={boxW - 16} height={boxH - 8}>
                <div style={{
                  width: '100%',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  textAlign: 'center',
                  color: '#e8eaf0',
                  fontSize: 12,
                  lineHeight: 1.25,
                  fontWeight: 500,
                  overflow: 'hidden',
                  fontFamily: 'Inter, system-ui, sans-serif'
                }}>
                  {node.label}
                </div>
              </foreignObject>
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
