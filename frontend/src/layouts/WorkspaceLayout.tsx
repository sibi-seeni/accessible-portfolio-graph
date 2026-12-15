import { useState } from "react";
import styled from "styled-components";
import { AudioNarrationBar } from "../components/AudioNarrationBar";
import { ConcentrationPanel } from "../components/ConcentrationPanel";
import { GraphLoading } from "../components/GraphLoading";
import { GraphStage } from "../components/GraphStage";
import {
  GraphControls,
  LayoutSwitch,
  OfflineBadge,
} from "../components/LayoutControls";
import { Legend } from "../components/Legend";
import { ModeToggle } from "../components/ModeToggle";
import { NewPortfolio } from "../components/NewPortfolio";
import { PortfolioSelector } from "../components/PortfolioSelector";
import { QueryPanel } from "../components/QueryPanel";
import { ToolBody, ToolTabs } from "../components/tools/ToolTabs";
import { Badge, SkipLink } from "../components/ui/primitives";
import { LAYOUT_SWITCH_BAND, LAYOUT_SWITCH_RESERVE, LayoutSwitchDock } from "../styles/chrome";
import { useExplorer } from "../state/ExplorerContext";
import type { LayoutProps } from "./types";

// The narration bar (audio mode) sits above the grid in normal flow, so it
// can never cover the header; the grid takes the remaining height.
const Page = styled.div`
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: ${(p) => p.theme.bg};

  @media (max-width: 860px) {
    height: auto;
    min-height: 100vh;
  }
`;

const Shell = styled.div`
  position: relative;
  display: grid;
  flex: 1;
  min-height: 0;
  grid-template-columns: 260px minmax(0, 1fr) 390px;
  grid-template-rows: ${LAYOUT_SWITCH_BAND}px minmax(0, 1fr);
  grid-template-areas:
    "top top top"
    "rail stage inspector";
  background: ${(p) => p.theme.bg};
  color: ${(p) => p.theme.text};

  @media (max-width: 1100px) {
    grid-template-columns: 230px minmax(0, 1fr) 340px;
  }

  @media (max-width: 860px) {
    flex: none;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto auto 65vh auto;
    grid-template-areas:
      "top"
      "rail"
      "stage"
      "inspector";
  }
`;

const Top = styled.header`
  grid-area: top;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 0 ${LAYOUT_SWITCH_RESERVE}px 0 16px;
  border-bottom: 1px solid ${(p) => p.theme.border};
  background: ${(p) => p.theme.surface};
  min-width: 0;

  @media (max-width: 860px) {
    flex-wrap: wrap;
    padding: 10px 16px;
  }
`;

const Brand = styled.h1`
  font-size: 16px;
  font-weight: 750;
  letter-spacing: -0.2px;
  margin-right: 8px;
`;

const Spacer = styled.div`
  flex: 1;
`;

const Rail = styled.nav`
  grid-area: rail;
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding: 18px 16px 24px;
  overflow-y: auto;
  border-right: 1px solid ${(p) => p.theme.border};
  background: ${(p) => p.theme.surface};
`;

const Stage = styled.main`
  grid-area: stage;
  position: relative;
  min-width: 0;
  overflow: hidden;
  background-color: ${(p) => p.theme.bg};
  background-image: radial-gradient(${(p) => p.theme.border} 1px, transparent 1px);
  background-size: 22px 22px;
`;

const StageCaption = styled.div`
  position: absolute;
  left: 14px;
  bottom: 12px;
  display: flex;
  gap: 8px;
  align-items: center;
  padding: 4px 10px;
  border-radius: 8px;
  font-size: 12px;
  color: ${(p) => p.theme.textMuted};
  /* A surface, so the caption never sits directly on graph labels. */
  background: ${(p) => p.theme.surface};
  border: 1px solid ${(p) => p.theme.border};
  pointer-events: none;
`;

const Inspector = styled.aside`
  grid-area: inspector;
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-left: 1px solid ${(p) => p.theme.border};
  background: ${(p) => p.theme.surface};

  @media (max-width: 860px) {
    border-left: none;
    border-top: 1px solid ${(p) => p.theme.border};
  }
`;

const InspectorTabs = styled.div`
  padding: 8px 10px;
  border-bottom: 1px solid ${(p) => p.theme.border};
`;

const InspectorBody = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;


export function WorkspaceLayout(props: LayoutProps) {
  const { online, highlight } = useExplorer();
  const [insightCollapsed, setInsightCollapsed] = useState(false);
  const holdings = props.graph.nodes.filter((n) => n.type === "holding").length;
  const linked = props.graph.nodes.filter((n) => n.type === "exposure").length;

  return (
    <Page>
      {props.mode === "audio" && props.narrationPortfolio && (
        <AudioNarrationBar portfolio={props.narrationPortfolio} />
      )}
      <SkipLink href="#graph-main">Skip to graph</SkipLink>
      <SkipLink href="#inspector">Skip to tools</SkipLink>
      <Shell>
        <Top>
          <Brand>Xposure</Brand>
          <GraphControls />
          <Spacer />
          {!online && <OfflineBadge />}
        </Top>
        <LayoutSwitchDock>
          <LayoutSwitch layout={props.layout} onChange={props.onLayoutChange} />
        </LayoutSwitchDock>
        <Rail aria-label="Portfolio controls">
          <div>
            <PortfolioSelector
              portfolios={props.portfolios}
              selectedId={props.selectedPortfolioId}
              onSelect={props.onSelectPortfolio}
            />
            <div style={{ marginTop: 10 }}>
              <NewPortfolio onCreated={props.onPortfolioCreated} disabled={!online} />
            </div>
          </div>
          <ModeToggle mode={props.mode} onToggle={props.onModeChange} />
          <QueryPanel portfolioId={props.selectedPortfolioId} onResult={props.onQueryResult} />
          <Legend />
        </Rail>
        <Stage id="graph-main" aria-label="Portfolio graph visualization" tabIndex={-1}>
          <GraphStage
            portfolioId={props.selectedPortfolioId}
            active
            graphData={props.graph}
            contributingTickers={props.insight?.contributing_tickers ?? []}
            queryResult={props.queryResult}
            isAudioVisualMode={props.mode === "audio"}
          />
          {props.loading && <GraphLoading />}
          <StageCaption>
            {holdings} holdings{linked > 0 && ` · ${linked} linked assets`}
            {highlight && <Badge>{highlight.label}</Badge>}
          </StageCaption>
        </Stage>
        <Inspector id="inspector" aria-label="Inspector" tabIndex={-1}>
          <ConcentrationPanel
            variant="strip"
            collapsed={insightCollapsed}
            onCollapsedChange={setInsightCollapsed}
            transcript={props.audio?.risk.transcript}
          />
          <InspectorTabs>
            <ToolTabs stacked />
          </InspectorTabs>
          <InspectorBody>
            <ToolBody />
          </InspectorBody>
        </Inspector>
      </Shell>
    </Page>
  );
}
