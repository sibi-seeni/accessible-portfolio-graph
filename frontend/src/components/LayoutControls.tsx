import styled from "styled-components";
import type { LayoutName } from "../styles/theme";
import { useExplorer } from "../state/ExplorerContext";
import {
  Badge,
  Button,
  CheckLabel,
  Row,
  Segment,
  SegmentGroup,
  VisuallyHidden,
} from "./ui/primitives";

// Controls disabled while offline point at this badge with aria-describedby,
// so a screen reader says why they're unavailable. One layout renders at a
// time, so the id stays unique.
export const OFFLINE_STATUS_ID = "offline-status";

export function OfflineBadge() {
  return (
    <Badge $tone="warning" id={OFFLINE_STATUS_ID} title="Start the backend to use depth, proposals and the analysis tools">
      offline · demo data
      <VisuallyHidden>
        . Depth, proposals and the analysis tools need the backend running.
      </VisuallyHidden>
    </Badge>
  );
}

export function LayoutSwitch({
  layout,
  onChange,
}: {
  layout: LayoutName;
  onChange: (layout: LayoutName) => void;
}) {
  return (
    <SegmentGroup role="group" aria-label="Layout">
      <Segment
        type="button"
        $active={layout === "canvas"}
        aria-pressed={layout === "canvas"}
        onClick={() => onChange("canvas")}
      >
        Canvas
      </Segment>
      <Segment
        type="button"
        $active={layout === "workspace"}
        aria-pressed={layout === "workspace"}
        onClick={() => onChange("workspace")}
      >
        Workspace
      </Segment>
    </SegmentGroup>
  );
}

const DepthLabel = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: ${(p) => p.theme.textMuted};
  white-space: nowrap;
`;

// Depth controls how many hops beyond the holdings the graph pulls in.
export function GraphControls() {
  const { depth, setDepth, showProposed, setShowProposed, online, highlight, setHighlight } =
    useExplorer();
  return (
    <Row $gap={10} $wrap>
      <DepthLabel id="depth-label">Depth</DepthLabel>
      <SegmentGroup
        role="group"
        aria-labelledby="depth-label"
        aria-describedby={online ? undefined : OFFLINE_STATUS_ID}
      >
        {[1, 2, 3].map((value) => (
          <Segment
            key={value}
            type="button"
            $active={depth === value}
            aria-pressed={depth === value}
            disabled={!online}
            onClick={() => setDepth(value)}
            title={value === 1 ? "Holdings and their direct links" : `Pull in assets ${value} hops out`}
          >
            {value} hop{value === 1 ? "" : "s"}
          </Segment>
        ))}
      </SegmentGroup>
      <CheckLabel style={online ? undefined : { opacity: 0.45, cursor: "not-allowed" }}>
        <input
          type="checkbox"
          checked={showProposed}
          disabled={!online}
          aria-describedby={online ? undefined : OFFLINE_STATUS_ID}
          onChange={(e) => setShowProposed(e.target.checked)}
        />
        Proposals
      </CheckLabel>
      {highlight && (
        <Button type="button" $small $variant="ghost" onClick={() => setHighlight(null)}>
          Clear “{highlight.label}”
        </Button>
      )}
    </Row>
  );
}
