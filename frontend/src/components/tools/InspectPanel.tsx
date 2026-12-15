import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import styled, { useTheme } from "styled-components";
import { api, ApiError } from "../../api/client";
import {
  ASSET_CLASS_LABEL,
  GROUP_DASH,
  groupColor,
  VIA_LABEL,
  VIA_TO_GROUP,
  assetClassOf,
  sectorColor,
} from "../../config/visualConfig";
import { useAssetNames } from "../../hooks/useAssetNames";
import type { GraphNode } from "../../hooks/usePortfolioData";
import { useExplorer } from "../../state/ExplorerContext";
import { focusGraph } from "../../utils/focusGraph";
import {
  Badge,
  Button,
  Card,
  Divider,
  ErrorText,
  Heading,
  Input,
  Muted,
  Row,
  SectionLabel,
  Stack,
} from "../ui/primitives";

const Dot = styled.span<{ $color: string }>`
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: ${(p) => p.$color};
  flex-shrink: 0;
`;

const Facts = styled.dl`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  font-size: 12.5px;

  dt {
    color: ${(p) => p.theme.textMuted};
  }

  dd {
    margin: 0;
    color: ${(p) => p.theme.text};
    display: flex;
    align-items: center;
    gap: 6px;
  }
`;

// A short sample of the edge as drawn on the graph: same colour, same dashes.
function EdgeSwatch({ color, dash }: { color: string; dash?: string }) {
  return (
    <svg width={22} height={10} aria-hidden="true" style={{ flexShrink: 0 }}>
      <line x1={1} y1={5} x2={21} y2={5} stroke={color} strokeWidth={2} strokeDasharray={dash} />
    </svg>
  );
}

// The other end of a connection: a button, so the chain can be followed
// from the panel without clicking canvas pixels.
const CounterpartButton = styled.button`
  border: none;
  background: none;
  padding: 0;
  font: inherit;
  font-weight: 650;
  color: ${(p) => p.theme.text};
  text-align: left;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: ${(p) => p.theme.borderStrong};
  text-underline-offset: 3px;

  &:hover {
    text-decoration-color: currentColor;
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
    border-radius: 3px;
  }
`;

const tickerOf = (nodeId: string) => nodeId.split(":").slice(1).join(":");

const HoldingRow = styled.li`
  list-style: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 0;
  border-top: 1px solid ${(p) => p.theme.border};
  font-size: 12.5px;
  color: ${(p) => p.theme.text};

  button.name {
    all: unset;
    cursor: pointer;
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;

    &:focus-visible {
      outline: 2px solid ${(p) => p.theme.focus};
    }
  }
`;

function NodeDetails({ node }: { node: GraphNode }) {
  const { graph, portfolioId, portfolioName, selectNode, openTool, refresh, online, notify } =
    useExplorer();
  const theme = useTheme();
  const nameOf = useAssetNames();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [weight, setWeight] = useState(5);
  const [error, setError] = useState<string | null>(null);
  const ticker = node.ticker ?? node.label;
  const isHolding = node.type === "holding";

  // Opening details never pulls focus out of the graph. It only takes focus
  // when the control that opened it disappeared (e.g. a holdings-list row),
  // which would otherwise drop focus to <body>.
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body) headingRef.current?.focus();
  }, [node.id]);

  const closeDetails = () => {
    selectNode(null);
    focusGraph();
  };

  const links = graph.edges.filter(
    (edge) =>
      edge.type !== "belongs_to_sector" &&
      (edge.source === node.id || edge.target === node.id)
  );
  const assetClass = assetClassOf(node);

  const act = async (action: () => Promise<unknown>) => {
    setError(null);
    try {
      await action();
      selectNode(null);
      refresh();
    } catch (exc) {
      setError(exc instanceof ApiError ? exc.message : "That did not work.");
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    // Handled here, so the Canvas drawer doesn't also close.
    event.stopPropagation();
    closeDetails();
  };

  return (
    <Stack $gap={12} onKeyDown={onKeyDown} aria-label={`Details for ${node.label}`}>
      <Row $gap={8} style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0 }}>
          <Heading ref={headingRef} tabIndex={-1} style={{ outline: "none" }}>
            {node.label}
          </Heading>
          <Row $gap={6} style={{ marginTop: 4 }} $wrap>
            <Badge $tone="muted">{ticker}</Badge>
            {!isHolding && <Badge $tone="warning">not held · {node.hop ?? "?"} hop{node.hop === 1 ? "" : "s"} out</Badge>}
            {node.status === "proposed" && <Badge $tone="warning">proposed</Badge>}
          </Row>
        </div>
        <Button
          type="button"
          $variant="ghost"
          $small
          onClick={closeDetails}
          aria-label="Close details"
        >
          ✕
        </Button>
      </Row>
      <Facts>
        <dt>Asset class</dt>
        <dd>{ASSET_CLASS_LABEL[assetClass]}</dd>
        <dt>Sector</dt>
        <dd>
          <Dot $color={sectorColor(node.sector, theme.bg)} />
          {node.sector ?? "Unknown"}
        </dd>
        {isHolding && (
          <>
            <dt>Weight</dt>
            <dd>{((node.weight ?? 0) * 100).toFixed(1)}% of portfolio</dd>
          </>
        )}
      </Facts>
      <Row $gap={6} $wrap>
        <Button type="button" $small $variant="ghost" onClick={() => openTool("paths", { source: ticker })}>
          Find paths
        </Button>
        <Button type="button" $small $variant="ghost" onClick={() => openTool("shock", { ticker })}>
          Shock it
        </Button>
        <Button
          type="button"
          $small
          $variant="ghost"
          onClick={() =>
            openTool("agent", {
              instruction: `Find well-documented suppliers, customers and financing relationships for ${node.label} (${ticker}) and connect them to the graph.`,
            })
          }
        >
          Expand with agent
        </Button>
      </Row>
      {online && isHolding && (
        <Button
          type="button"
          $small
          $variant="danger"
          onClick={() =>
            act(async () => {
              const previousWeight = node.weight ?? 0;
              await api.removeHolding(portfolioId, ticker);
              // The backend scales the rest proportionally, so re-adding at
              // the old weight puts every holding back where it was.
              notify({
                message: `Removed ${node.label}. The other holdings were scaled up proportionally.`,
                actionLabel: "Undo",
                onAction: async () => {
                  await api.addHolding(portfolioId, ticker, previousWeight);
                  refresh();
                  notify({ message: `${node.label} is back at ${(previousWeight * 100).toFixed(1)}%.` });
                },
              });
            })
          }
        >
          Remove from {portfolioName}
        </Button>
      )}
      {online && !isHolding && node.status !== "proposed" && (
        <Row $gap={8}>
          <Input
            type="number"
            min={1}
            max={99}
            value={weight}
            onChange={(e) => setWeight(Number(e.target.value))}
            aria-label="Weight percent"
            style={{ width: 72 }}
          />
          <Button
            type="button"
            $small
            onClick={() => act(() => api.addHolding(portfolioId, ticker, weight / 100))}
          >
            Hold at {weight}%
          </Button>
        </Row>
      )}
      {error && <ErrorText role="alert">{error}</ErrorText>}
      <Divider />
      <SectionLabel>Connections ({links.length})</SectionLabel>
      {links.length === 0 && <Muted>No connections at this depth.</Muted>}
      {links.map((edge) => {
        const outgoing = edge.source === node.id;
        const otherId = outgoing ? edge.target : edge.source;
        const other = tickerOf(otherId);
        const otherNode = graph.nodes.find((candidate) => candidate.id === otherId);
        const group = VIA_TO_GROUP[edge.type] ?? "cash_flow";
        const id = Number(edge.id.split(":")[1]);
        return (
          <Card key={edge.id}>
            <Row $gap={6} $wrap style={{ marginBottom: 4 }}>
              <EdgeSwatch color={groupColor(group, theme.bg)} dash={GROUP_DASH[group]} />
              <span aria-hidden="true">{outgoing ? "→" : "←"}</span>
              {otherNode ? (
                <CounterpartButton
                  type="button"
                  onClick={() => selectNode(otherNode)}
                  aria-label={`${outgoing ? "Leads to" : "Comes from"} ${nameOf(other)}, show details`}
                >
                  {nameOf(other)}
                </CounterpartButton>
              ) : (
                <strong>{nameOf(other)}</strong>
              )}
              <Badge $tone="muted">{VIA_LABEL[edge.type] ?? edge.type}</Badge>
              {edge.status === "proposed" && <Badge $tone="warning">proposed</Badge>}
              {edge.origin === "agent" && edge.status !== "proposed" && <Badge>agent</Badge>}
              {edge.origin === "user" && <Badge>added by you</Badge>}
            </Row>
            <Muted>{edge.note}</Muted>
            {online && edge.origin === "user" && (
              <Button
                type="button"
                $small
                $variant="danger"
                style={{ marginTop: 8 }}
                onClick={() =>
                  act(async () => {
                    await api.deleteExposure(id);
                    const from = tickerOf(edge.source);
                    const to = tickerOf(edge.target);
                    notify({
                      message: `Deleted the connection ${nameOf(from)} → ${nameOf(to)}.`,
                      actionLabel: "Undo",
                      onAction: async () => {
                        await api.createExposure({
                          ticker: from,
                          exposed_to_ticker: to,
                          via: edge.type,
                          exposure_sector: edge.exposure_sector ?? "",
                          note: edge.note ?? "",
                        });
                        refresh();
                        notify({ message: "Connection restored." });
                      },
                    });
                  })
                }
              >
                Delete connection
              </Button>
            )}
          </Card>
        );
      })}
    </Stack>
  );
}

function Overview() {
  const { graph, selectNode } = useExplorer();
  const theme = useTheme();
  const holdings = graph.nodes
    .filter((node) => node.type === "holding")
    .sort((a, b) => (b.weight ?? 0) - (a.weight ?? 0));
  const external = graph.nodes.filter((node) => node.type === "exposure").length;
  const links = graph.edges.filter((edge) => edge.type !== "belongs_to_sector").length;

  return (
    <Stack $gap={12}>
      <Heading>{graph.portfolio_name}</Heading>
      <Muted>
        {holdings.length} holdings · {links} connections
        {external > 0 && ` · ${external} linked assets you don't hold`}
      </Muted>
      <SectionLabel>Holdings</SectionLabel>
      <ul style={{ margin: 0, padding: 0 }}>
        {holdings.map((node) => (
          <HoldingRow key={node.id}>
            <Dot $color={sectorColor(node.sector, theme.bg)} />
            <button className="name" type="button" onClick={() => selectNode(node)}>
              {node.label}
            </button>
            <span>{((node.weight ?? 0) * 100).toFixed(1)}%</span>
          </HoldingRow>
        ))}
      </ul>
      <Muted>Select any node on the graph to inspect it.</Muted>
    </Stack>
  );
}

export function InspectPanel() {
  const { selectedNode } = useExplorer();
  return selectedNode ? <NodeDetails node={selectedNode} /> : <Overview />;
}
