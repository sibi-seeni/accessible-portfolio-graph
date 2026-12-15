import { useState } from "react";
import styled, { useTheme } from "styled-components";
import { VisuallyHidden } from "./ui/primitives";
import {
  GROUP_DASH,
  groupColor,
  type AssetClass,
} from "../config/visualConfig";

const LegendRoot = styled.div`
  margin-top: 8px;
`;

const LegendBox = styled.div`
  position: relative;
  width: 100%;
  background: ${(p) => p.theme.surface};
  border: 1px solid ${(p) => p.theme.border};
  border-radius: 10px;
  padding: 14px 18px;
  min-width: 200px;
`;

const LegendTitle = styled.div`
  font-weight: 600;
  color: ${(p) => p.theme.textMuted};
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1.2px;
  margin-bottom: 8px;
`;

const LegendRow = styled.div`
  color: ${(p) => p.theme.textMuted};
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 6px;

  &:last-child {
    margin-bottom: 0;
  }
`;

const LegendLabel = styled.span`
  font-size: 12px;
  color: ${(p) => p.theme.text};
`;

const LegendDivider = styled.div`
  height: 1px;
  background: ${(p) => p.theme.border};
  margin: 10px 0;
`;

const LegendMinimizeButton = styled.button`
  position: absolute;
  top: 8px;
  right: 8px;
  width: 28px;
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: none;
  border: none;
  font-family: inherit;
  font-size: 16px;
  color: ${(p) => p.theme.textMuted};
  cursor: pointer;

  &:hover {
    background: ${(p) => p.theme.border};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 1px;
  }
`;

const LegendPill = styled.button`
  width: fit-content;
  display: flex;
  align-items: center;
  gap: 8px;
  background: ${(p) => p.theme.surface};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border: 1px solid ${(p) => p.theme.border};
  border-radius: 24px;
  padding: 10px 18px;
  cursor: pointer;
  box-shadow: ${(p) => p.theme.shadow};
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  color: ${(p) => p.theme.text};

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

const ASSET_CLASS_LEGEND: { assetClass: AssetClass; label: string }[] = [
  { assetClass: "public_equity", label: "Public Equity" },
  { assetClass: "private_equity", label: "Private Equity" },
  { assetClass: "real_estate", label: "Real Estate" },
  { assetClass: "private_credit", label: "Private Credit" },
  { assetClass: "infrastructure", label: "Infrastructure" },
];

interface ExposureLegendRow {
  label: string;
  stroke: string;
  dash?: string;
  opacity?: number;
}

// Built from the same sources the graph draws with, so the two can't drift.
function exposureLegend(structural: string, proposed: string, bg: string): ExposureLegendRow[] {
  return [
    { label: "Cash-flow linked", stroke: groupColor("cash_flow", bg), dash: GROUP_DASH.cash_flow },
    { label: "Financing linked", stroke: groupColor("financing", bg), dash: GROUP_DASH.financing },
    { label: "Housing cycle", stroke: groupColor("housing_cycle", bg), dash: GROUP_DASH.housing_cycle },
    { label: "Sector membership", stroke: structural },
    { label: "Proposed, awaiting review", stroke: proposed, dash: "3,3" },
  ];
}

function AssetClassIcon({ assetClass }: { assetClass: AssetClass }) {
  const fill = "currentColor";

  switch (assetClass) {
    case "private_equity":
      return (
        <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
          <rect x={4} y={4} width={12} height={12} fill={fill} />
        </svg>
      );
    case "real_estate":
      return (
        <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
          <polygon points="10,2 18,10 18,18 2,18 2,10" fill={fill} />
        </svg>
      );
    case "private_credit":
      return (
        <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
          <polygon points="10,2 18,10 10,18 2,10" fill={fill} />
        </svg>
      );
    case "infrastructure":
      return (
        <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
          <polygon
            points="18,10 14,16.93 6,16.93 2,10 6,3.07 14,3.07"
            fill={fill}
          />
        </svg>
      );
    case "public_equity":
    default:
      return (
        <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
          <circle cx={10} cy={10} r={6} fill={fill} />
        </svg>
      );
  }
}

export function Legend() {
  const [minimized, setMinimized] = useState(false);
  const theme = useTheme();
  const exposureRows = exposureLegend(
    theme.graph.structuralEdge,
    theme.graph.proposedEdge,
    theme.bg
  );

  if (minimized) {
    return (
      <LegendRoot>
        <LegendPill
          type="button"
          aria-expanded="false"
          aria-label="Expand legend"
          onClick={() => setMinimized(false)}
        >
          <svg width={14} height={14} viewBox="0 0 20 20" aria-hidden="true">
            <circle cx={10} cy={10} r={6} fill="currentColor" />
          </svg>
          Legend
        </LegendPill>
      </LegendRoot>
    );
  }

  return (
    <LegendRoot>
      <LegendBox>
        <LegendMinimizeButton
          type="button"
          aria-label="Minimize legend"
          aria-expanded="true"
          onClick={() => setMinimized(true)}
        >
          −
        </LegendMinimizeButton>
        <VisuallyHidden as="h2">Legend</VisuallyHidden>
        <LegendTitle as="h3">Asset Class</LegendTitle>
        {ASSET_CLASS_LEGEND.map((row) => (
          <LegendRow key={row.assetClass}>
            <AssetClassIcon assetClass={row.assetClass} />
            <LegendLabel>{row.label}</LegendLabel>
          </LegendRow>
        ))}
        <LegendRow>
          <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
            <circle cx={10} cy={10} r={6} fill="none" stroke="currentColor" strokeWidth={2} />
          </svg>
          <LegendLabel>Linked asset, not held</LegendLabel>
        </LegendRow>
        <LegendRow>
          <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
            <circle cx={10} cy={10} r={8.5} fill="none" stroke="currentColor" strokeWidth={2.5} />
          </svg>
          <LegendLabel>Sector hub (larger, labelled ring)</LegendLabel>
        </LegendRow>
        <LegendRow>
          <svg width={20} height={20} viewBox="0 0 20 20" aria-hidden="true">
            <circle cx={10} cy={10} r={4} fill="currentColor" />
            <circle cx={10} cy={10} r={6.5} fill="none" stroke={theme.danger} strokeWidth={1.5} />
            <circle cx={10} cy={10} r={9} fill="none" stroke={theme.danger} strokeWidth={1.5} opacity={0.45} />
          </svg>
          <LegendLabel>Part of the flagged concentration</LegendLabel>
        </LegendRow>
        <LegendDivider />
        <LegendTitle as="h3">Exposure Type</LegendTitle>
        {exposureRows.map((row) => (
          <LegendRow key={row.label}>
            <svg width={32} height={12} aria-hidden="true">
              <line
                x1={1}
                y1={6}
                x2={31}
                y2={6}
                stroke={row.stroke}
                strokeWidth={2}
                strokeDasharray={row.dash}
                opacity={row.opacity}
              />
            </svg>
            <LegendLabel>{row.label}</LegendLabel>
          </LegendRow>
        ))}
      </LegendBox>
    </LegendRoot>
  );
}
