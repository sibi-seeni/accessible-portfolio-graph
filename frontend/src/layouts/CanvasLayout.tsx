import { useRef, useState, type KeyboardEvent } from "react";
import styled from "styled-components";
import { AudioNarrationBar } from "../components/AudioNarrationBar";
import { GraphLoading } from "../components/GraphLoading";
import { GraphStage } from "../components/GraphStage";
import { ConcentrationPanel } from "../components/ConcentrationPanel";
import {
  GraphControls,
  LayoutSwitch,
  OfflineBadge,
} from "../components/LayoutControls";
import { Legend } from "../components/Legend";
import { ModeToggle } from "../components/ModeToggle";
import { NewPortfolio } from "../components/NewPortfolio";
import { ParticleField } from "../components/ParticleField";
import { PortfolioSelector } from "../components/PortfolioSelector";
import { QueryPanel } from "../components/QueryPanel";
import { ToolBody, ToolTabs } from "../components/tools/ToolTabs";
import { Badge, Button, SkipLink } from "../components/ui/primitives";
import { usePrefersReducedMotion } from "../hooks/usePrefersReducedMotion";
import { DURATION, EASE_OUT } from "../styles/motion";
import { graphs as fixtureGraphs } from "../mocks/fixtures";
import { LAYOUT_SWITCH_BAND, LayoutSwitchDock } from "../styles/chrome";
import { useExplorer } from "../state/ExplorerContext";
import { TOOL_LABEL } from "../state/tools";
import type { LayoutProps } from "./types";

// The narration bar (audio mode) sits above the shell in normal flow; the
// shell takes whatever height is left.
const Page = styled.div`
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: ${(p) => p.theme.bg};
`;

const Shell = styled.div`
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  overflow: hidden;
  background: ${(p) => p.theme.bg};
`;

// The floating chrome the graph must not sit under. The graph layers are
// inset by these, so zoomToFit frames the graph in the space that's left;
// opening the drawer changes the inset and the graph glides to re-fit.
const SIDEBAR_WIDTH = 260;
const DOCK_CLEARANCE = 150;
const CARD_WIDTH = 340;
const DRAWER_WIDTH = 380;
const EDGE = 20;

const Sidebar = styled.aside`
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: ${SIDEBAR_WIDTH}px;
  z-index: 10;
  padding: 28px 20px 32px;
  background: ${(p) => p.theme.surface};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border-right: 1px solid ${(p) => p.theme.border};
  display: flex;
  flex-direction: column;
  gap: 24px;
  overflow-y: auto;
  overflow-x: hidden;
  scrollbar-width: thin;
`;

const TitleRow = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
`;

const Title = styled.h1`
  color: ${(p) => p.theme.text};
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.3px;
  text-shadow: 0 1px 3px rgba(240, 240, 235, 0.8);
`;

const Main = styled.main`
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
`;

const GraphLayer = styled.div<{ $isActive: boolean; $right: number }>`
  position: absolute;
  top: ${DOCK_CLEARANCE}px;
  bottom: ${EDGE}px;
  left: ${SIDEBAR_WIDTH + EDGE}px;
  right: ${(p) => p.$right}px;
  pointer-events: ${(p) => (p.$isActive ? "auto" : "none")};
  /* A short, decisive swap: the new graph settles in from just behind the
     old one. Opacity and transform only, so it stays on the compositor;
     no filter, because a blur over a full-viewport canvas is costly. */
  transition: opacity ${DURATION.swap}ms ${EASE_OUT},
    transform ${DURATION.swap}ms ${EASE_OUT};
  opacity: ${(p) => (p.$isActive ? 1 : 0.05)};
  transform: ${(p) => (p.$isActive ? "scale(1)" : "scale(0.96)")};
  z-index: ${(p) => (p.$isActive ? 2 : 1)};

  /* Keep the crossfade (it explains the switch); drop the scale. */
  @media (prefers-reduced-motion: reduce) {
    transition: opacity 200ms ease;
    transform: none;
  }
`;


const Vignette = styled.div`
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background: radial-gradient(
    ellipse at center,
    transparent 70%,
    rgba(200, 200, 195, 0.35) 100%
  );
`;

const Dock = styled.div`
  position: absolute;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 25;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  max-width: calc(100vw - 32px);
`;

const Glass = styled.div`
  background: ${(p) => p.theme.surface};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border: 1px solid ${(p) => p.theme.border};
  box-shadow: ${(p) => p.theme.shadow};
  border-radius: 14px;
`;

const DockBar = styled(Glass)`
  padding: 6px 8px;
`;

const InsightDock = styled.div`
  position: absolute;
  right: ${EDGE}px;
  bottom: ${EDGE}px;
  width: ${CARD_WIDTH}px;
  max-height: calc(100% - ${DOCK_CLEARANCE + EDGE}px);
  overflow-y: auto;
  z-index: 20;
  border-radius: 14px;
`;

const Drawer = styled(Glass)`
  position: absolute;
  /* Starts below the band that holds the layout switch. */
  top: ${LAYOUT_SWITCH_BAND + 8}px;
  right: 18px;
  bottom: 18px;
  width: ${DRAWER_WIDTH}px;
  max-width: calc(100vw - 36px);
  z-index: 30;
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const DrawerHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px 10px 16px;
  border-bottom: 1px solid ${(p) => p.theme.border};
  font-weight: 650;
  font-size: 13px;
  color: ${(p) => p.theme.text};
`;

const DrawerBody = styled.div`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
`;

export function CanvasLayout(props: LayoutProps) {
  const { activeTool, selectedNode, online, highlight } = useExplorer();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const dockRef = useRef<HTMLDivElement>(null);
  const [insightCollapsed, setInsightCollapsed] = useState(false);
  const graphRight = (drawerOpen ? DRAWER_WIDTH + 18 : CARD_WIDTH) + EDGE * 2;

  // Closing the drawer hands focus back to the tab that opened it.
  const closeDrawer = () => {
    setDrawerOpen(false);
    dockRef.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
  };

  const onDrawerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    closeDrawer();
  };

  // Picking a tool or a node opens the drawer.
  const [lastTool, setLastTool] = useState(activeTool);
  const [lastNode, setLastNode] = useState(selectedNode);
  if (activeTool !== lastTool || selectedNode !== lastNode) {
    setLastTool(activeTool);
    setLastNode(selectedNode);
    if (activeTool !== lastTool || selectedNode) setDrawerOpen(true);
  }

  return (
    <Page>
      {props.mode === "audio" && props.narrationPortfolio && (
        <AudioNarrationBar portfolio={props.narrationPortfolio} />
      )}
      <Shell>
        <SkipLink href="#graph-main">Skip to graph</SkipLink>
        <LayoutSwitchDock>
          <LayoutSwitch layout={props.layout} onChange={props.onLayoutChange} />
        </LayoutSwitchDock>
        <Sidebar role="navigation" aria-label="Portfolio controls">
          <TitleRow>
            <Title>Xposure</Title>
          </TitleRow>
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
        </Sidebar>
        <Main id="graph-main" role="main" aria-label="Portfolio graph visualization">
          {!reducedMotion && <ParticleField />}
          {props.portfolios.map((portfolio) => {
            const isActive = portfolio.id === props.selectedPortfolioId;
            // Inactive layers show the bundled demo graph as a ghost, when there is one.
            if (!isActive && !fixtureGraphs[portfolio.id]) return null;
            return (
              <GraphLayer
                key={portfolio.id}
                $isActive={isActive}
                $right={graphRight}
                aria-hidden={isActive ? undefined : true}
                inert={!isActive}
              >
                <GraphStage
                  portfolioId={portfolio.id}
                  active={isActive}
                  // Until the new portfolio's data arrives, props.graph still
                  // holds the previous one; keep showing this layer's own demo
                  // graph rather than drawing the wrong portfolio.
                  graphData={
                    isActive && props.graph.portfolio_id === portfolio.id
                      ? props.graph
                      : undefined
                  }
                  contributingTickers={props.insight?.contributing_tickers ?? []}
                  queryResult={props.queryResult}
                  isAudioVisualMode={props.mode === "audio"}
                />
              </GraphLayer>
            );
          })}
          <Vignette />
          <Dock ref={dockRef}>
            <DockBar>
              <ToolTabs onSelect={() => setDrawerOpen(true)} panelVisible={drawerOpen} />
            </DockBar>
            <DockBar>
              <GraphControls />
            </DockBar>
            {!online && <OfflineBadge />}
          </Dock>
          {drawerOpen ? (
            <Drawer
              role="complementary"
              aria-label={`${TOOL_LABEL[activeTool]} tool`}
              onKeyDown={onDrawerKeyDown}
            >
              <DrawerHead>
                <span>
                  {TOOL_LABEL[activeTool]}
                  {highlight?.source === activeTool && (
                    <Badge style={{ marginLeft: 8 }}>{highlight.label}</Badge>
                  )}
                </span>
                <Button
                  type="button"
                  $variant="ghost"
                  $small
                  onClick={closeDrawer}
                  aria-label="Close tool panel"
                >
                  ✕
                </Button>
              </DrawerHead>
              <ConcentrationPanel
                variant="strip"
                collapsed={insightCollapsed}
                onCollapsedChange={setInsightCollapsed}
                transcript={props.audio?.risk.transcript}
              />
              <DrawerBody>
                <ToolBody />
              </DrawerBody>
            </Drawer>
          ) : (
            props.insight && (
              <InsightDock>
                <ConcentrationPanel
                  variant="card"
                  collapsed={insightCollapsed}
                  onCollapsedChange={setInsightCollapsed}
                  transcript={props.audio?.risk.transcript}
                />
              </InsightDock>
            )
          )}
          {props.loading && <GraphLoading />}
        </Main>
      </Shell>
    </Page>
  );
}
