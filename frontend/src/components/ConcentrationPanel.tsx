import { useId, useState } from "react";
import styled from "styled-components";
import type { GraphNode, PortfolioInsight } from "../hooks/usePortfolioData";
import { useExplorer } from "../state/ExplorerContext";
import { DURATION } from "../styles/motion";
import { Button, Row, VisuallyHidden } from "./ui/primitives";

// The product's headline finding, kept on screen in both layouts: how much of
// the portfolio's weight sits in one hidden theme, and which holdings put it
// there. `card` is the roomy version; `strip` is the compact one pinned above
// tools.

interface ConcentrationPanelProps {
  variant: "card" | "strip";
  // The spoken risk narration, offered behind a disclosure.
  transcript?: string | null;
  collapsed: boolean;
  onCollapsedChange: (collapsed: boolean) => void;
  className?: string;
}

interface Contributor {
  node: GraphNode;
  weight: number;
  direct: boolean;
}

export const CONCENTRATION_SOURCE = "insight";

function contributorsOf(insight: PortfolioInsight, nodes: GraphNode[]): Contributor[] {
  const direct = new Set(insight.direct_tickers);
  return insight.contributing_tickers
    .map((ticker) => {
      const node = nodes.find((n) => n.type === "holding" && n.ticker === ticker);
      return node ? { node, weight: node.weight ?? 0, direct: direct.has(ticker) } : null;
    })
    .filter((c): c is Contributor => c !== null)
    .sort((a, b) => Number(b.direct) - Number(a.direct) || b.weight - a.weight);
}

const pct = (fraction: number) => `${Math.round(fraction * 100)}%`;

const Root = styled.section<{ $variant: "card" | "strip" }>`
  color: ${(p) => p.theme.text};
  ${(p) =>
    p.$variant === "card"
      ? `
    padding: 18px 18px 16px;
    border-radius: 14px;
    background: ${p.theme.surfaceRaised};
    backdrop-filter: ${p.theme.surfaceBlur};
    -webkit-backdrop-filter: ${p.theme.surfaceBlur};
    border: 1px solid ${p.theme.border};
    box-shadow: ${p.theme.shadow};
  `
      : `
    padding: 12px 16px 14px;
    border-bottom: 1px solid ${p.theme.border};
  `}
`;

const Head = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
`;

const Kicker = styled.h2`
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  color: ${(p) => p.theme.danger};
`;

const Headline = styled.p`
  margin-top: 6px;
  font-size: 13px;
  line-height: 1.45;
  color: ${(p) => p.theme.text};

  strong {
    font-weight: 650;
  }
`;

const Figure = styled.span`
  font-size: 24px;
  font-weight: 800;
  line-height: 1;
  margin-right: 6px;
  font-variant-numeric: tabular-nums;
  color: ${(p) => p.theme.danger};
  vertical-align: -2px;
`;

const CollapseButton = styled.button`
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: none;
  background: none;
  font-family: inherit;
  font-size: 15px;
  color: ${(p) => p.theme.textMuted};
  cursor: pointer;
  transition: background-color ${DURATION.hover}ms ease;

  &:hover {
    background: ${(p) => p.theme.border};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 1px;
  }
`;

// The whole bar is the portfolio (100%); the filled part is the concentration.
const Bar = styled.div`
  display: flex;
  height: 8px;
  margin-top: 12px;
  border-radius: 4px;
  overflow: hidden;
  background: ${(p) => p.theme.border};
  gap: 2px;
`;

const Segment = styled.span<{ $width: number; $direct: boolean }>`
  width: ${(p) => p.$width * 100}%;
  background: ${(p) => p.theme.danger};
  opacity: ${(p) => (p.$direct ? 1 : 0.55)};
`;

const Holdings = styled.ul`
  list-style: none;
  margin-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
`;

const HoldingButton = styled.button`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 6px;
  margin: 0 -6px;
  border: none;
  border-radius: 6px;
  background: none;
  font-family: inherit;
  font-size: 12.5px;
  text-align: left;
  color: ${(p) => p.theme.text};
  cursor: pointer;
  transition: background-color ${DURATION.hover}ms ease;

  &:hover {
    background: ${(p) => p.theme.border};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
  }
`;

const Swatch = styled.span<{ $direct: boolean }>`
  width: 8px;
  height: 8px;
  border-radius: 2px;
  flex-shrink: 0;
  background: ${(p) => p.theme.danger};
  opacity: ${(p) => (p.$direct ? 1 : 0.55)};
`;

const Name = styled.span`
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Meta = styled.span`
  color: ${(p) => p.theme.textMuted};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const Notes = styled.ul`
  margin-top: 12px;
  padding-left: 16px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12px;
  line-height: 1.55;
  color: ${(p) => p.theme.text};
`;

const Disclosure = styled.details`
  margin-top: 10px;
  font-size: 12px;
  line-height: 1.6;
  color: ${(p) => p.theme.text};

  summary {
    cursor: pointer;
    width: fit-content;
    font-weight: 600;
    color: ${(p) => p.theme.accent};
    border-radius: 4px;
  }

  summary:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }

  p {
    margin-top: 6px;
  }
`;

export function ConcentrationPanel({
  variant,
  transcript,
  collapsed,
  onCollapsedChange,
  className,
}: ConcentrationPanelProps) {
  const { insight, graph, highlight, setHighlight, selectNode } = useExplorer();
  const [announcement, setAnnouncement] = useState("");
  const bodyId = useId();
  const headingId = useId();

  if (!insight) return null;

  const contributors = contributorsOf(insight, graph.nodes);
  const showing = highlight?.source === CONCENTRATION_SOURCE;
  const figure = `${Math.round(insight.percentage)}%`;

  const toggleOnGraph = () => {
    if (showing) {
      setHighlight(null);
      setAnnouncement("Concentration highlight cleared.");
      return;
    }
    // Only the contributing holdings and their exposure edges: the theme
    // name is not guaranteed to be a sector node (see AGENTS.md).
    setHighlight({
      label: `Concentration: ${insight.sector}`,
      nodeIds: contributors.map((c) => c.node.id),
      edgeIds: insight.exposure_edge_ids.map((id) => `exposure:${id}`),
      source: CONCENTRATION_SOURCE,
    });
    // Names can end in a period ("Co."), so don't add a second one.
    const names = contributors.map((c) => c.node.label).join(", ");
    setAnnouncement(
      `Showing ${contributors.length} holdings on the graph: ${names}${names.endsWith(".") ? "" : "."}`
    );
  };

  return (
    <Root $variant={variant} aria-labelledby={headingId} className={className}>
      <Head>
        <div style={{ minWidth: 0 }}>
          <Kicker id={headingId}>Biggest hidden concentration</Kicker>
          <Headline>
            <Figure>{figure}</Figure>
            of portfolio weight is exposed to <strong>{insight.sector}</strong>
          </Headline>
        </div>
        <CollapseButton
          type="button"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          aria-label={collapsed ? "Show concentration details" : "Hide concentration details"}
          onClick={() => onCollapsedChange(!collapsed)}
        >
          <span aria-hidden="true">{collapsed ? "+" : "−"}</span>
        </CollapseButton>
      </Head>

      <div id={bodyId} hidden={collapsed}>
        <Bar aria-hidden="true">
          {contributors.map((c) => (
            <Segment key={c.node.id} $width={c.weight} $direct={c.direct} />
          ))}
        </Bar>
        <Holdings aria-label="Holdings in this concentration">
          {contributors.map((c) => (
            <li key={c.node.id}>
              <HoldingButton type="button" onClick={() => selectNode(c.node)}>
                <Swatch $direct={c.direct} aria-hidden="true" />
                <Name>{c.node.label}</Name>
                <Meta>
                  {c.direct ? "direct" : "indirect"} · {pct(c.weight)}
                </Meta>
              </HoldingButton>
            </li>
          ))}
        </Holdings>

        <Row $gap={8} style={{ marginTop: 12 }}>
          <Button type="button" $small $variant={showing ? "ghost" : undefined} onClick={toggleOnGraph}>
            {showing ? "Clear from graph" : "Show on graph"}
          </Button>
        </Row>

        {variant === "card" ? (
          <Notes aria-label="Why this matters">
            {insight.exposure_notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </Notes>
        ) : (
          <Disclosure>
            <summary>Why this matters</summary>
            <Notes aria-label="Why this matters" style={{ marginTop: 6 }}>
              {insight.exposure_notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </Notes>
          </Disclosure>
        )}

        {transcript && (
          <Disclosure>
            <summary>Read full narration</summary>
            <p>{transcript}</p>
          </Disclosure>
        )}
      </div>

      <VisuallyHidden role="status" aria-live="polite">
        {announcement}
      </VisuallyHidden>
    </Root>
  );
}
