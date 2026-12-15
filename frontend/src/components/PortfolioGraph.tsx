import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FC,
  type KeyboardEvent,
  type Ref,
} from "react";
import styled, { useTheme } from "styled-components";
import ForceGraph2D from "react-force-graph-2d";
import { graphs } from "../mocks/fixtures";
import type {
  GraphEdge as PortfolioGraphEdge,
  GraphNode as PortfolioGraphNode,
  PortfolioGraph as PortfolioGraphData,
} from "../hooks/usePortfolioData";
import { playNodeTone } from "../hooks/useGraphSonification";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { DURATION } from "../styles/motion";
import {
  ASSET_CLASS_SHAPE,
  VIA_LABEL,
  VIA_TO_GROUP,
  assetClassOf,
  groupColor,
  sectorColor,
} from "../config/visualConfig";

export interface HoldingNode {
  id: string;
  type: "holding";
  label: string;
  ticker: string;
  sector: string;
  weight: number;
  asset_class?: string;
}

interface SectorNode {
  id: string;
  type: "sector";
  label: string;
}

// An asset linked to the portfolio that it does not hold.
interface ExternalNode {
  id: string;
  type: "exposure";
  label: string;
  ticker: string;
  sector?: string;
  asset_class?: string;
  hop?: number;
  status?: string;
}

type GraphNode = HoldingNode | SectorNode | ExternalNode;

type GraphNodeObject = GraphNode & {
  x?: number;
  y?: number;
  vx?: number;
  vy?: number;
  fx?: number;
  fy?: number;
};

type GraphLinkObject = Omit<PortfolioGraphEdge, "source" | "target"> & {
  source: string | GraphNodeObject;
  target: string | GraphNodeObject;
};

interface D3Force {
  strength: (value: number) => void;
  distance: (accessor: (link: GraphLinkObject) => number) => void;
}

interface ForceGraphHandle {
  d3Force: (name: string) => D3Force | undefined;
  d3ReheatSimulation: () => void;
  zoomToFit: (durationMs?: number, padding?: number) => void;
  pauseAnimation: () => void;
  resumeAnimation: () => void;
}

interface TypedForceGraphProps {
  ref?: Ref<ForceGraphHandle | undefined>;
  graphData: { nodes: PortfolioGraphNode[]; links: PortfolioGraphEdge[] };
  width?: number;
  height?: number;
  backgroundColor?: string;
  nodeLabel?: () => string;
  nodeCanvasObjectMode?: () => "replace";
  nodeCanvasObject?: (
    node: GraphNodeObject,
    ctx: CanvasRenderingContext2D,
    globalScale: number
  ) => void;
  linkCanvasObjectMode?: () => "replace";
  linkCanvasObject?: (
    link: GraphLinkObject,
    ctx: CanvasRenderingContext2D,
    globalScale: number
  ) => void;
  nodePointerAreaPaint?: (
    node: GraphNodeObject,
    color: string,
    ctx: CanvasRenderingContext2D,
    globalScale: number
  ) => void;
  d3AlphaDecay?: number;
  d3VelocityDecay?: number;
  warmupTicks?: number;
  cooldownTicks?: number;
  onEngineStop?: () => void;
  onNodeClick?: (node: GraphNodeObject) => void;
  onNodeHover?: (node: GraphNodeObject | null) => void;
  onBackgroundClick?: () => void;
  linkDirectionalParticles?: (link: GraphLinkObject) => number;
  linkDirectionalParticleWidth?: (link: GraphLinkObject) => number;
  linkDirectionalParticleSpeed?: number;
  linkDirectionalParticleColor?: (link: GraphLinkObject) => string;
}

const TypedForceGraph2D = ForceGraph2D as unknown as FC<TypedForceGraphProps>;

interface PortfolioGraphProps {
  portfolioId: number;
  graphData?: PortfolioGraphData | null;
  onNodeClick?: (node: PortfolioGraphNode | null) => void;
  selectedNodeId?: string | null;
  contributingTickers?: string[];
  queryHighlightNodeIds?: string[];
  queryHighlightEdgeIds?: string[];
  isAudioVisualMode?: boolean;
  // Fade everything outside the highlight (paths, shocks, themes).
  dimOthers?: boolean;
  // The flagged hidden concentration, so keyboard focus can say when a
  // holding is part of it even while a tool highlight hides the red rings.
  concentration?: { sector: string; percentage: number; tickers: string[] } | null;
}

const KeyHint = styled.p`
  position: absolute;
  left: 50%;
  bottom: 14px;
  transform: translateX(-50%);
  z-index: 5;
  margin: 0;
  padding: 6px 12px;
  border-radius: 8px;
  font-size: 12px;
  line-height: 1.4;
  white-space: nowrap;
  max-width: calc(100% - 28px);
  overflow: hidden;
  text-overflow: ellipsis;
  color: ${(p) => p.theme.text};
  background: ${(p) => p.theme.surfaceRaised};
  border: 1px solid ${(p) => p.theme.borderStrong};
  box-shadow: ${(p) => p.theme.shadow};
  pointer-events: none;
  opacity: 0;

  kbd {
    font-family: inherit;
    font-weight: 650;
  }
`;

const Container = styled.div`
  position: relative;
  width: 100%;
  height: 100%;
  outline: none;

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: -2px;
    border-radius: 8px;
  }

  /* The key hint shows only while the graph has keyboard focus. */
  &:focus-visible ${KeyHint} {
    opacity: 1;
  }
`;

const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
} as const;

const SECTOR_RADIUS = 18;
const EXTERNAL_RADIUS = 7;
const FIT_PADDING = 60;

// On-screen label sizes in CSS px. Labels are drawn in graph space, so they
// are divided by the zoom scale to stay this size whatever the zoom.
const LABEL_PX = { sector: 12, holding: 11, external: 11 } as const;

function holdingRadius(weight: number | undefined): number {
  return 8 + (weight ?? 0.1) * 32;
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

function drawHoldingShape(
  ctx: CanvasRenderingContext2D,
  shape: string,
  x: number,
  y: number,
  r: number
): void {
  switch (shape) {
    case "square":
      ctx.rect(x - r, y - r, r * 2, r * 2);
      break;
    case "diamond":
      ctx.moveTo(x, y - r);
      ctx.lineTo(x + r, y);
      ctx.lineTo(x, y + r);
      ctx.lineTo(x - r, y);
      ctx.closePath();
      break;
    case "house":
      ctx.moveTo(x - r, y + r);
      ctx.lineTo(x + r, y + r);
      ctx.lineTo(x + r, y - r * 0.3);
      ctx.lineTo(x, y - r * 1.3);
      ctx.lineTo(x - r, y - r * 0.3);
      ctx.closePath();
      break;
    case "hexagon":
      for (let i = 0; i < 6; i += 1) {
        const angle = (Math.PI / 3) * i;
        const px = x + r * Math.cos(angle);
        const py = y + r * Math.sin(angle);
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
      break;
    default:
      ctx.arc(x, y, r, 0, 2 * Math.PI);
      break;
  }
}

function drawLabel(
  ctx: CanvasRenderingContext2D,
  x: number,
  centerY: number,
  screenPx: number,
  scale: number,
  label: string,
  color: string,
  bold: boolean,
  pillFill: string
): void {
  const fontSize = screenPx / scale;
  const pillPadX = 5 / scale;
  const pillPadY = 2 / scale;

  ctx.font = `${bold ? "bold " : ""}${fontSize}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const textWidth = ctx.measureText(label).width;

  const pillX = x - textWidth / 2 - pillPadX;
  const pillY = centerY - fontSize / 2 - pillPadY;
  const pillW = textWidth + pillPadX * 2;
  const pillH = fontSize + pillPadY * 2;
  const rad = 4 / scale;

  ctx.fillStyle = pillFill;
  ctx.beginPath();
  ctx.moveTo(pillX + rad, pillY);
  ctx.lineTo(pillX + pillW - rad, pillY);
  ctx.quadraticCurveTo(pillX + pillW, pillY, pillX + pillW, pillY + rad);
  ctx.lineTo(pillX + pillW, pillY + pillH - rad);
  ctx.quadraticCurveTo(
    pillX + pillW,
    pillY + pillH,
    pillX + pillW - rad,
    pillY + pillH
  );
  ctx.lineTo(pillX + rad, pillY + pillH);
  ctx.quadraticCurveTo(pillX, pillY + pillH, pillX, pillY + pillH - rad);
  ctx.lineTo(pillX, pillY + rad);
  ctx.quadraticCurveTo(pillX, pillY, pillX + rad, pillY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.fillText(label, x, centerY);
}

interface EdgeStyle {
  strokeStyle: string;
  lineWidth: number;
  alpha: number;
  dash: number[];
}

function endpointId(end: string | GraphNodeObject): string {
  return typeof end === "object" ? end.id : end;
}

// Strokes are drawn opaque: their colours are tuned to clear 3:1 against the
// background, and transparency would quietly undo that. Hierarchy comes from
// width and dash instead (structural lines are the thinnest).
function getEdgeStyle(
  link: GraphLinkObject,
  structuralColor: string,
  proposedColor: string,
  background: string
): EdgeStyle {
  if (link.type === "belongs_to_sector") {
    return { strokeStyle: structuralColor, lineWidth: 1, alpha: 1, dash: [] };
  }
  if (link.status === "proposed") {
    return { strokeStyle: proposedColor, lineWidth: 1.4, alpha: 1, dash: [3, 3] };
  }

  const group = VIA_TO_GROUP[link.type] ?? "cash_flow";
  if (group === "financing") {
    return { strokeStyle: groupColor("financing", background), lineWidth: 1.4, alpha: 1, dash: [2, 4] };
  }
  if (group === "housing_cycle") {
    return { strokeStyle: groupColor("housing_cycle", background), lineWidth: 1.2, alpha: 1, dash: [] };
  }
  return { strokeStyle: groupColor("cash_flow", background), lineWidth: 1.4, alpha: 1, dash: [6, 3] };
}

// 0..1 phase for the pulsing rings. With reduced motion the rings hold still
// at their midpoint, so they still mark the node without moving.
function pulsePhase(animate: boolean, speed: number, offset = 0): number {
  if (!animate) return 0.5;
  return (Math.sin((Date.now() / 1000) * speed + offset) + 1) / 2;
}

function strokeRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  lineWidth: number
): void {
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * alpha;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.setLineDash([]);
  ctx.stroke();
  ctx.globalAlpha = base;
}

function drawQueryHighlightRing(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  baseR: number,
  color: string,
  animate: boolean
): void {
  const pulse = pulsePhase(animate, 3);
  strokeRing(ctx, x, y, baseR + 7 + pulse * 6, color, 0.7 - pulse * 0.4, 2);
}

// Selection: a soft filled halo plus a solid ring. No dashes, so it can't be
// mistaken for a proposed edge or a dashed relationship line.
function drawSelection(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string
): void {
  const base = ctx.globalAlpha;
  ctx.globalAlpha = base * 0.16;
  ctx.beginPath();
  ctx.arc(x, y, r + 9, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.globalAlpha = base;
  strokeRing(ctx, x, y, r + 5, color, 0.95, 2);
}

export function PortfolioGraph({
  portfolioId,
  graphData,
  onNodeClick,
  selectedNodeId,
  contributingTickers = [],
  queryHighlightNodeIds = [],
  queryHighlightEdgeIds = [],
  isAudioVisualMode = false,
  dimOthers = false,
  concentration = null,
}: PortfolioGraphProps) {
  const theme = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const animate = !reducedMotion;
  const hintId = useId();
  const fixtureGraph = graphs[portfolioId] as PortfolioGraphData | undefined;
  const source = graphData ?? fixtureGraph;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const graphRef = useRef<ForceGraphHandle | undefined>(undefined);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(null);
  // A connection of the focused node, walked with the up/down arrows.
  const [focusedLinkId, setFocusedLinkId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  // A one-off spoken note (e.g. "No connections"), cleared on the next key.
  const [notice, setNotice] = useState("");
  // The focus ring is drawn only while the graph itself has keyboard focus,
  // so it never lingers on a node after focus has moved to a panel.
  const [graphFocused, setGraphFocused] = useState(false);

  const data = useMemo(
    () => ({
      nodes: (source?.nodes ?? []).map((node) => ({ ...node })),
      links: (source?.edges ?? []).map((edge) => ({ ...edge })),
    }),
    [source]
  );

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;

    const observer = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) {
        setSize({ width: rect.width, height: rect.height });
      }
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The container is the one keyboard stop for the graph; the canvas itself
  // stays out of the tab order and the accessibility tree.
  useEffect(() => {
    const canvas = containerRef.current?.querySelector("canvas");
    if (canvas) {
      canvas.setAttribute("aria-hidden", "true");
      canvas.setAttribute("tabIndex", "-1");
    }
  }, [size.width, size.height]);

  // A graph without its own data is a Canvas "ghost": drawn, fitted, then
  // paused so it costs nothing while it sits behind the active graph. The
  // pause waits out the layer's fade. Declared before the reheat below, so a
  // ghost that becomes active resumes before it re-lays out.
  const interactive = Boolean(graphData);
  useEffect(() => {
    const forceGraph = graphRef.current;
    if (!forceGraph) return;
    if (interactive) {
      forceGraph.resumeAnimation();
      return;
    }
    const timeout = window.setTimeout(
      () => graphRef.current?.pauseAnimation(),
      DURATION.swap + 100
    );
    return () => window.clearTimeout(timeout);
  }, [interactive, size.width, size.height]);

  useEffect(() => {
    const forceGraph = graphRef.current;
    if (!forceGraph) return;

    forceGraph.d3Force("charge")?.strength(-300);
    forceGraph.d3Force("link")?.distance((link) =>
      link.type === "belongs_to_sector" ? 100 : 160
    );
    forceGraph.d3ReheatSimulation();
  }, [portfolioId, size.width, size.height, data, interactive]);

  // The engine runs one tick after every reheat (cooldownTicks is 0), so
  // engine-stop is the moment the layout is final: fit the camera then.
  // New data, or a ghost becoming the active graph, fits instantly; the same
  // graph in a resized stage glides to the new fit.
  const fittedRef = useRef<{ data: typeof data; interactive: boolean } | null>(null);
  const handleEngineStop = () => {
    const forceGraph = graphRef.current;
    if (!forceGraph) return;
    const newLayout =
      fittedRef.current?.data !== data || fittedRef.current?.interactive !== interactive;
    fittedRef.current = { data, interactive };
    const glide = !newLayout && interactive && !reducedMotion;
    forceGraph.zoomToFit(glide ? DURATION.swap : 0, FIT_PADDING);
  };

  const highlightedNodes = useMemo(
    () => new Set(queryHighlightNodeIds),
    [queryHighlightNodeIds]
  );
  const highlightedEdges = useMemo(
    () => new Set(queryHighlightEdgeIds),
    [queryHighlightEdgeIds]
  );
  const isDimmed = useCallback(
    (nodeId: string) => dimOthers && !highlightedNodes.has(nodeId),
    [dimOthers, highlightedNodes]
  );

  const nodeCanvasObject = useCallback(
    (node: GraphNodeObject, ctx: CanvasRenderingContext2D, globalScale: number) => {
      const x = node.x ?? 0;
      const y = node.y ?? 0;
      const scale = globalScale || 1;
      // Full names wherever attention is; truncated names elsewhere.
      const emphasized =
        node.id === selectedNodeId ||
        node.id === focusedNodeId ||
        node.id === hoveredNodeId ||
        highlightedNodes.has(node.id);
      const labelFor = (max: number) => (emphasized ? node.label : truncate(node.label, max));

      ctx.save();
      // Dimmed, not erased: the rest of the portfolio stays legible as context.
      ctx.globalAlpha = isDimmed(node.id) ? 0.38 : 1;

      if (node.type === "sector") {
        const color = sectorColor(node.label, theme.bg);

        ctx.save();
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(x, y, SECTOR_RADIUS, 0, 2 * Math.PI);
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();

        if (highlightedNodes.has(node.id)) {
          drawQueryHighlightRing(ctx, x, y, SECTOR_RADIUS, theme.graph.highlight, animate);
        }

        drawLabel(
          ctx,
          x,
          y + SECTOR_RADIUS + 14 / scale,
          LABEL_PX.sector,
          scale,
          node.label,
          theme.graph.sectorLabel,
          true,
          theme.graph.sectorPill
        );
        ctx.restore();
        return;
      }

      const shape = ASSET_CLASS_SHAPE[assetClassOf(node)];

      if (node.type === "exposure") {
        const color = sectorColor(node.sector, theme.bg);
        ctx.beginPath();
        drawHoldingShape(ctx, shape, x, y, EXTERNAL_RADIUS);
        ctx.fillStyle = theme.graph.externalFill;
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash(node.status === "proposed" ? [2, 2] : []);
        ctx.stroke();
        ctx.setLineDash([]);

        if (highlightedNodes.has(node.id)) {
          drawQueryHighlightRing(ctx, x, y, EXTERNAL_RADIUS, theme.graph.highlight, animate);
        }
        if (node.id === selectedNodeId) {
          drawSelection(ctx, x, y, EXTERNAL_RADIUS, theme.accent);
        }
        if (graphFocused && node.id === focusedNodeId) {
          strokeRing(ctx, x, y, EXTERNAL_RADIUS + 10, theme.focus, 1, 2.5);
        }

        drawLabel(
          ctx,
          x,
          y + EXTERNAL_RADIUS + 12 / scale,
          LABEL_PX.external,
          scale,
          labelFor(18),
          theme.graph.label,
          false,
          theme.graph.labelPill
        );
        ctx.restore();
        return;
      }

      const color = sectorColor(node.sector);
      const r = holdingRadius(node.weight);

      ctx.beginPath();
      drawHoldingShape(ctx, shape, x, y, r);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.globalAlpha = 0.8;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      if (highlightedNodes.has(node.id)) {
        drawQueryHighlightRing(ctx, x, y, r, theme.graph.highlight, animate);
      }

      if (contributingTickers.includes(node.ticker)) {
        if (animate) {
          [0, 0.4].forEach((phaseOffset) => {
            const pulse = pulsePhase(true, 2.5, phaseOffset);
            strokeRing(ctx, x, y, r + 6 + pulse * 8, theme.danger, 0.6 - pulse * 0.5, 1.5);
          });
        } else {
          // Two still rings read as "flagged" without any movement.
          strokeRing(ctx, x, y, r + 6, theme.danger, 0.75, 1.5);
          strokeRing(ctx, x, y, r + 11, theme.danger, 0.35, 1.5);
        }

        const base = ctx.globalAlpha;
        ctx.globalAlpha = base * 0.15;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = theme.danger;
        ctx.fill();
        ctx.globalAlpha = base;
      }

      if (node.id === selectedNodeId) {
        drawSelection(ctx, x, y, r, theme.accent);
      }

      // Keyboard focus is a solid ring, so it never reads as the dashed
      // selection ring or a dashed edge style.
      if (graphFocused && node.id === focusedNodeId) {
        strokeRing(ctx, x, y, r + 13, theme.focus, 1, 2.5);
      }

      drawLabel(
        ctx,
        x,
        y + r + 14 / scale,
        LABEL_PX.holding,
        scale,
        labelFor(18),
        theme.graph.label,
        false,
        theme.graph.labelPill
      );
      ctx.restore();
    },
    [
      selectedNodeId,
      contributingTickers,
      highlightedNodes,
      focusedNodeId,
      graphFocused,
      hoveredNodeId,
      isDimmed,
      theme,
      animate,
    ]
  );

  const linkCanvasObject = useCallback(
    (link: GraphLinkObject, ctx: CanvasRenderingContext2D) => {
      const source = link.source;
      const target = link.target;
      if (typeof source !== "object" || typeof target !== "object") return;

      const { strokeStyle, lineWidth, alpha, dash } = getEdgeStyle(
        link,
        theme.graph.structuralEdge,
        theme.graph.proposedEdge,
        theme.bg
      );
      const highlighted = highlightedEdges.has(link.id);

      ctx.setLineDash(dash);
      ctx.globalAlpha = dimOthers && !highlighted ? alpha * 0.35 : alpha;
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;

      if (highlighted) {
        ctx.globalAlpha = 1;
        ctx.lineWidth = ctx.lineWidth + 1.5;
        ctx.strokeStyle = theme.graph.highlight;
      }

      ctx.beginPath();
      ctx.moveTo(source.x ?? 0, source.y ?? 0);
      ctx.lineTo(target.x ?? 0, target.y ?? 0);
      ctx.stroke();
      ctx.setLineDash([]);

      // The connection being walked by keyboard: a solid focus-coloured line.
      if (graphFocused && link.id === focusedLinkId) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = theme.focus;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(source.x ?? 0, source.y ?? 0);
        ctx.lineTo(target.x ?? 0, target.y ?? 0);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
    [highlightedEdges, dimOthers, theme, focusedLinkId, graphFocused]
  );

  const connectionsOf = (nodeId: string) =>
    data.links.filter(
      (link) =>
        link.type !== "belongs_to_sector" &&
        (endpointId(link.source as string | GraphNodeObject) === nodeId ||
          endpointId(link.target as string | GraphNodeObject) === nodeId)
    );

  const focusNode = (nodeId: string) => {
    setFocusedNodeId(nodeId);
    setFocusedLinkId(null);
    const node = data.nodes.find((candidate) => candidate.id === nodeId) as
      | GraphNodeObject
      | undefined;
    if (isAudioVisualMode && node?.type === "holding") {
      void playNodeTone(node.sector, node.x ?? 0, size.width);
    }
  };

  // Keyboard model: ←/→ holdings (left to right, matching the stereo pan),
  // ↑/↓ the focused node's connections, Enter opens details or follows the
  // connection, Esc steps back out (connection, then details).
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!graphData) return;
    setNotice("");

    if (event.key === "Escape") {
      if (focusedLinkId) {
        event.preventDefault();
        setFocusedLinkId(null);
        return;
      }
      if (!selectedNodeId) return;
      event.preventDefault();
      onNodeClick?.(null);
      return;
    }

    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      const ordered = data.nodes
        .filter((node) => node.type === "holding")
        .sort(
          (a, b) =>
            ((a as GraphNodeObject).x ?? 0) - ((b as GraphNodeObject).x ?? 0)
        );
      if (ordered.length === 0) return;
      event.preventDefault();
      const currentIndex = focusedNodeId
        ? ordered.findIndex((node) => node.id === focusedNodeId)
        : -1;
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const nextIndex =
        currentIndex < 0
          ? delta === 1
            ? 0
            : ordered.length - 1
          : (currentIndex + delta + ordered.length) % ordered.length;
      focusNode(ordered[nextIndex].id);
      return;
    }

    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!focusedNodeId) return;
      event.preventDefault();
      const links = connectionsOf(focusedNodeId);
      if (links.length === 0) {
        setFocusedLinkId(null);
        setNotice("No connections from here.");
        return;
      }
      const currentIndex = links.findIndex((link) => link.id === focusedLinkId);
      const delta = event.key === "ArrowDown" ? 1 : -1;
      const nextIndex =
        currentIndex < 0
          ? delta === 1
            ? 0
            : links.length - 1
          : (currentIndex + delta + links.length) % links.length;
      setFocusedLinkId(links[nextIndex].id);
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      if (!focusedNodeId) return;
      event.preventDefault();
      const link = focusedLinkId
        ? data.links.find((candidate) => candidate.id === focusedLinkId)
        : undefined;
      if (link) {
        const from = endpointId(link.source as string | GraphNodeObject);
        const to = endpointId(link.target as string | GraphNodeObject);
        focusNode(from === focusedNodeId ? to : from);
        return;
      }
      const focused = data.nodes.find((node) => node.id === focusedNodeId);
      if (focused && focused.type !== "sector") onNodeClick?.(focused);
    }
  };

  const focusedNode = focusedNodeId
    ? data.nodes.find((node) => node.id === focusedNodeId) ?? null
    : null;
  function describeFocus(node: (typeof data.nodes)[number]): string {
    const connections = data.links.filter(
      (link) =>
        link.type !== "belongs_to_sector" &&
        (endpointId(link.source as string | GraphNodeObject) === node.id ||
          endpointId(link.target as string | GraphNodeObject) === node.id)
    ).length;
    const parts = [
      node.label,
      `${node.sector ?? "unknown"} sector`,
      assetClassOf(node).replace(/_/g, " "),
      node.type === "holding"
        ? `${Math.round((node.weight ?? 0) * 100)}% of portfolio`
        : `not held, ${node.hop ?? "?"} step${node.hop === 1 ? "" : "s"} out`,
    ];
    if (concentration && node.ticker && concentration.tickers.includes(node.ticker)) {
      parts.push(
        `part of the ${Math.round(concentration.percentage)}% ${concentration.sector} concentration`
      );
    }
    parts.push(`${connections} connection${connections === 1 ? "" : "s"}`);
    return parts.join(", ");
  }

  function describeLink(nodeId: string, linkId: string): string {
    const links = connectionsOf(nodeId);
    const index = links.findIndex((link) => link.id === linkId);
    const link = links[index];
    if (!link) return "";
    const from = endpointId(link.source as string | GraphNodeObject);
    const outgoing = from === nodeId;
    const otherId = outgoing ? endpointId(link.target as string | GraphNodeObject) : from;
    const other = data.nodes.find((node) => node.id === otherId);
    return `Connection ${index + 1} of ${links.length}: ${
      outgoing ? "leads to" : "comes from"
    } ${other?.label ?? otherId}, ${VIA_LABEL[link.type] ?? link.type}. Enter to go there.`;
  }

  const focusedAnnouncement =
    notice ||
    (focusedNode && focusedLinkId
      ? describeLink(focusedNode.id, focusedLinkId)
      : focusedNode
        ? describeFocus(focusedNode)
        : "");

  const linkedCount = source?.nodes.filter((node) => node.type === "exposure").length ?? 0;
  const statusText = source
    ? `${source.portfolio_name} portfolio graph loaded with ${
        source.nodes.filter((node) => node.type === "holding").length
      } holdings and ${
        source.edges.filter((edge) => edge.type !== "belongs_to_sector").length
      } exposure connections${
        linkedCount > 0 ? ` and ${linkedCount} linked assets not held` : ""
      }.`
    : "Loading graph...";

  return (
    <Container
      ref={containerRef}
      tabIndex={interactive ? 0 : -1}
      role={interactive ? "application" : undefined}
      aria-roledescription={interactive ? "graph" : undefined}
      aria-label={
        interactive && source ? `${source.portfolio_name} exposure graph` : undefined
      }
      aria-describedby={interactive ? hintId : undefined}
      onKeyDown={handleKeyDown}
      onFocus={(event) => {
        if (event.target === event.currentTarget) setGraphFocused(true);
      }}
      onBlur={(event) => {
        if (event.target === event.currentTarget) setGraphFocused(false);
      }}
    >
      {size.width > 0 && size.height > 0 && (
        <TypedForceGraph2D
          ref={graphRef}
          graphData={data}
          width={size.width}
          height={size.height}
          backgroundColor="rgba(0,0,0,0)"
          nodeLabel={() => ""}
          nodeCanvasObjectMode={() => "replace"}
          nodeCanvasObject={nodeCanvasObject}
          nodePointerAreaPaint={(node, color, ctx) => {
            const r =
              node.type === "sector"
                ? SECTOR_RADIUS
                : node.type === "exposure"
                  ? EXTERNAL_RADIUS
                  : holdingRadius(node.weight);
            ctx.beginPath();
            ctx.arc(node.x ?? 0, node.y ?? 0, r + 6, 0, Math.PI * 2);
            ctx.fillStyle = color;
            ctx.fill();
          }}
          linkCanvasObjectMode={() => "replace"}
          linkCanvasObject={linkCanvasObject}
          d3AlphaDecay={0.02}
          d3VelocityDecay={0.3}
          warmupTicks={100}
          cooldownTicks={0}
          onEngineStop={handleEngineStop}
          linkDirectionalParticles={(link) =>
            reducedMotion ||
            !interactive ||
            link.type === "belongs_to_sector" ||
            link.status === "proposed" ||
            (dimOthers && !highlightedEdges.has(link.id))
              ? 0
              : 2
          }
          linkDirectionalParticleWidth={(link) =>
            link.type === "belongs_to_sector" ? 0 : 2
          }
          linkDirectionalParticleSpeed={0.004}
          linkDirectionalParticleColor={(link) =>
            groupColor(VIA_TO_GROUP[link.type] ?? "cash_flow", theme.bg)
          }
          onNodeClick={(node) => {
            if (node.type === "holding") {
              if (isAudioVisualMode) {
                void playNodeTone(node.sector, node.x ?? 0, size.width);
              }
              onNodeClick?.(node);
            } else if (node.type === "exposure") {
              onNodeClick?.(node);
            } else {
              onNodeClick?.(null);
            }
          }}
          onNodeHover={(node) => {
            const id = node?.id ?? null;
            if (id === hoveredNodeId) return;
            setHoveredNodeId(id);
            if (isAudioVisualMode && node?.type === "holding") {
              void playNodeTone(node.sector, node.x ?? 0, size.width);
            }
          }}
          onBackgroundClick={() => onNodeClick?.(null)}
        />
      )}
      {interactive && (
        <>
          {/* Screen readers get words; sighted keyboard users get the glyphs. */}
          <span id={hintId} style={visuallyHidden}>
            Use left and right arrows to move between holdings, up and down
            arrows to step through a holding's connections, Enter to open
            details or follow a connection, and Escape to go back.
          </span>
          <KeyHint aria-hidden="true">
            <kbd>←</kbd> <kbd>→</kbd> holdings · <kbd>↑</kbd> <kbd>↓</kbd> connections ·{" "}
            <kbd>Enter</kbd> open or follow · <kbd>Esc</kbd> back
          </KeyHint>
        </>
      )}
      {interactive && (
        <div role="status" aria-live="polite" aria-label="Graph status" style={visuallyHidden}>
          {statusText}
        </div>
      )}
      {interactive && (
        <div role="status" aria-live="polite" aria-label="Focused holding" style={visuallyHidden}>
          {focusedAnnouncement}
        </div>
      )}
    </Container>
  );
}
