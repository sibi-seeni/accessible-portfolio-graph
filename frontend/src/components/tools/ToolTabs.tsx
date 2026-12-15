import { lazy, Suspense, useEffect, useRef, type ComponentType, type KeyboardEvent } from "react";
import styled from "styled-components";
import { useExplorer } from "../../state/ExplorerContext";
import { Spinner } from "../ui/primitives";
import { TOOL_LABEL, type ToolName } from "../../state/tools";
import { InspectPanel } from "./InspectPanel";
import { PathFinderPanel } from "./PathFinderPanel";
import { ShockPanel } from "./ShockPanel";
import { ThemesPanel } from "./ThemesPanel";

// Two jobs, two groups: reading the graph, and changing its data.
const GROUPS: { label: string; tools: ToolName[] }[] = [
  { label: "Explore", tools: ["inspect", "paths", "shock", "themes"] },
  { label: "Data", tools: ["add", "agent", "review"] },
];
const TOOLS: ToolName[] = GROUPS.flatMap((group) => group.tools);

// Stacked: one row per group, labelled (narrow inspector). Inline: one row
// with a divider between the groups (Canvas dock).
const TabList = styled.div<{ $stacked: boolean }>`
  display: flex;
  flex-direction: ${(p) => (p.$stacked ? "column" : "row")};
  align-items: ${(p) => (p.$stacked ? "stretch" : "center")};
  gap: ${(p) => (p.$stacked ? "4px" : "6px")};
`;

const Group = styled.div`
  display: flex;
  align-items: center;
  gap: 2px;
`;

const GroupLabel = styled.span`
  width: 68px;
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: ${(p) => p.theme.textMuted};
`;

const Divider = styled.span`
  width: 1px;
  height: 18px;
  background: ${(p) => p.theme.border};
`;

const Tab = styled.button<{ $active: boolean }>`
  position: relative;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  padding: 7px 9px;
  border: none;
  border-radius: 7px;
  cursor: pointer;
  white-space: nowrap;
  color: ${(p) => (p.$active ? p.theme.text : p.theme.textMuted)};
  background: ${(p) => (p.$active ? p.theme.accentSoft : "transparent")};

  &:hover {
    color: ${(p) => p.theme.text};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: -2px;
  }
`;

const Count = styled.span`
  margin-left: 5px;
  font-size: 11px;
  font-weight: 650;
  padding: 1px 6px;
  border-radius: 999px;
  background: ${(p) => p.theme.warningSoft};
  color: ${(p) => p.theme.warning};
`;

// `onSelect` lets the Canvas layout reopen its drawer even when the clicked
// tab is already the active one.
export function ToolTabs({
  onSelect,
  stacked = false,
  panelVisible = true,
}: {
  onSelect?: () => void;
  stacked?: boolean;
  // False when the panel is hidden (closed Canvas drawer), so the tabs don't
  // point aria-controls at an element that isn't there.
  panelVisible?: boolean;
}) {
  const { activeTool, openTool, proposalCount } = useExplorer();

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    event.preventDefault();
    const index = TOOLS.indexOf(activeTool);
    const next = TOOLS[(index + (event.key === "ArrowRight" ? 1 : -1) + TOOLS.length) % TOOLS.length];
    openTool(next);
    document.getElementById(`tool-tab-${next}`)?.focus();
  };

  const renderTab = (tool: ToolName) => (
    <Tab
      key={tool}
      id={`tool-tab-${tool}`}
      role="tab"
      type="button"
      aria-selected={activeTool === tool}
      aria-controls={panelVisible ? "tool-panel" : undefined}
      tabIndex={activeTool === tool ? 0 : -1}
      $active={activeTool === tool}
      onClick={() => {
        openTool(tool);
        onSelect?.();
      }}
    >
      {TOOL_LABEL[tool]}
      {tool === "review" && proposalCount > 0 && (
        <Count aria-label={`${proposalCount} waiting`}>{proposalCount}</Count>
      )}
    </Tab>
  );

  return (
    <TabList role="tablist" aria-label="Tools" onKeyDown={onKeyDown} $stacked={stacked}>
      {GROUPS.map((group, index) => (
        <Group key={group.label} role="presentation">
          {stacked ? (
            <GroupLabel aria-hidden="true">{group.label}</GroupLabel>
          ) : (
            index > 0 && <Divider aria-hidden="true" style={{ marginRight: 4 }} />
          )}
          {group.tools.map(renderTab)}
        </Group>
      ))}
    </TabList>
  );
}

// The data tools (adding, the agent, review) load when first opened; the
// explore tools are part of the first screen.
const AddPanel = lazy(() => import("./AddPanel").then((m) => ({ default: m.AddPanel })));
const AgentPanel = lazy(() => import("./AgentPanel").then((m) => ({ default: m.AgentPanel })));
const ReviewPanel = lazy(() => import("./ReviewPanel").then((m) => ({ default: m.ReviewPanel })));

const PANELS: Record<ToolName, ComponentType> = {
  inspect: InspectPanel,
  paths: PathFinderPanel,
  shock: ShockPanel,
  themes: ThemesPanel,
  add: AddPanel,
  agent: AgentPanel,
  review: ReviewPanel,
};

export function ToolBody() {
  const { activeTool, preset } = useExplorer();
  const Panel = PANELS[activeTool];
  const panelRef = useRef<HTMLDivElement>(null);

  // Shortcuts like "Find paths" live in the panel being replaced, so their
  // button unmounts; catch the focus it drops and put it on the new panel.
  useEffect(() => {
    const active = document.activeElement;
    if (!active || active === document.body) panelRef.current?.focus();
  }, [activeTool, preset]);

  return (
    <div
      id="tool-panel"
      ref={panelRef}
      role="tabpanel"
      tabIndex={-1}
      style={{ outline: "none" }}
      aria-labelledby={`tool-tab-${activeTool}`}
    >
      <Suspense fallback={<Spinner aria-label="Loading tool" />}>
        <Panel />
      </Suspense>
    </div>
  );
}
