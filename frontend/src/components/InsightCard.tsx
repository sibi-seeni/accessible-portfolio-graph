import { useState } from "react";
import styled, { keyframes } from "styled-components";
import type {
  PortfolioAudio,
  PortfolioInsight,
} from "../hooks/usePortfolioData";

interface InsightCardProps {
  portfolioId: number;
  insight: PortfolioInsight;
  audio: PortfolioAudio;
}

const pulse = keyframes`
  0%, 100% {
    opacity: 1;
    transform: scale(1);
  }
  50% {
    opacity: 0.5;
    transform: scale(0.85);
  }
`;

// Red is reserved for the flagged concentration, so the card's accents use
// theme.danger; everything else reads from the theme like the rest of the UI.
const Card = styled.div`
  position: absolute;
  bottom: 24px;
  right: 24px;
  width: 340px;
  max-height: 55vh;
  overflow-y: auto;
  z-index: 20;
  padding: 20px;
  border-radius: 14px;
  color: ${(p) => p.theme.text};
  background: ${(p) => p.theme.surfaceRaised};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border: 1px solid ${(p) => p.theme.dangerSoft};
  box-shadow: ${(p) => p.theme.shadow};
`;

const Pill = styled.button`
  position: absolute;
  bottom: 24px;
  right: 24px;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px;
  cursor: pointer;
  font-family: inherit;
  border-radius: 24px;
  background: ${(p) => p.theme.surfaceRaised};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border: 1px solid ${(p) => p.theme.danger};
  box-shadow: ${(p) => p.theme.shadow};

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

const PillDot = styled.span`
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: ${(p) => p.theme.danger};
  animation: ${pulse} 1.5s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const PillText = styled.span`
  font-size: 12px;
  font-weight: 600;
  color: ${(p) => p.theme.text};
`;

const MinimizeButton = styled.button`
  position: absolute;
  top: 10px;
  right: 10px;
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

const Header = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
`;

const HeaderLeft = styled.div`
  padding-right: 12px;
`;

const RiskLabel = styled.div`
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 1.2px;
  color: ${(p) => p.theme.danger};
  font-weight: 650;
  margin-bottom: 4px;
`;

const SectorName = styled.div`
  font-size: 16px;
  font-weight: 700;
  color: ${(p) => p.theme.text};
`;

const ScoreBox = styled.div`
  text-align: right;
  flex-shrink: 0;
  /* Clear the minimize button that sits in this corner. */
  margin-right: 26px;
`;

const Percentage = styled.div`
  font-size: 22px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: ${(p) => p.theme.danger};
`;

const ScoreLabel = styled.div`
  font-size: 11px;
  color: ${(p) => p.theme.textMuted};
`;

const DividerRed = styled.div`
  height: 1px;
  background: ${(p) => p.theme.dangerSoft};
  margin: 14px 0;
`;

const DividerNeutral = styled.div`
  height: 1px;
  background: ${(p) => p.theme.border};
  margin: 14px 0;
`;

const SectionLabel = styled.div`
  font-size: 11px;
  font-weight: 600;
  color: ${(p) => p.theme.textMuted};
  text-transform: uppercase;
  letter-spacing: 1.2px;
  margin-bottom: 8px;
`;

const NoteItem = styled.div`
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin-bottom: 8px;
`;

const NoteDot = styled.span`
  flex-shrink: 0;
  width: 6px;
  height: 6px;
  margin-top: 6px;
  border-radius: 50%;
  background: ${(p) => p.theme.danger};
`;

const NoteText = styled.div`
  font-size: 12px;
  color: ${(p) => p.theme.text};
  line-height: 1.6;
`;

const AnalysisText = styled.div`
  font-size: 12px;
  color: ${(p) => p.theme.text};
  line-height: 1.7;
`;

export function InsightCard({
  portfolioId,
  insight,
  audio,
}: InsightCardProps) {
  const [minimized, setMinimized] = useState(false);
  const [activePortfolioId, setActivePortfolioId] = useState(portfolioId);

  if (activePortfolioId !== portfolioId) {
    setActivePortfolioId(portfolioId);
    setMinimized(false);
  }

  const riskTranscript = audio.risk.transcript;

  if (minimized) {
    return (
      <Pill
        type="button"
        aria-expanded="false"
        aria-label={`Concentration risk ${insight.percentage.toFixed(
          0
        )}%. Expand details`}
        onClick={() => setMinimized(false)}
      >
        <PillDot />
        <PillText>
          Concentration Risk · {insight.percentage.toFixed(0)}%
        </PillText>
      </Pill>
    );
  }

  return (
    <Card
      role="region"
      aria-label="Concentration risk insight"
      aria-live="polite"
    >
      <MinimizeButton
        type="button"
        aria-label="Minimize concentration risk card"
        aria-expanded="true"
        onClick={() => setMinimized(true)}
      >
        −
      </MinimizeButton>
      <Header>
        <HeaderLeft>
          <RiskLabel>Concentration Risk</RiskLabel>
          <SectorName>{insight.sector}</SectorName>
        </HeaderLeft>
        <ScoreBox>
          <Percentage
            aria-label={`${insight.percentage.toFixed(
              0
            )} percent exposure score`}
          >
            {insight.percentage.toFixed(0)}%
          </Percentage>
          <ScoreLabel>exposure score</ScoreLabel>
        </ScoreBox>
      </Header>

      <DividerRed />

      <SectionLabel>Why this matters</SectionLabel>
      {insight.exposure_notes.map((note) => (
        <NoteItem key={note}>
          <NoteDot />
          <NoteText>{note}</NoteText>
        </NoteItem>
      ))}

      <DividerNeutral />

      <SectionLabel>Analysis</SectionLabel>
      <AnalysisText>{riskTranscript}</AnalysisText>
    </Card>
  );
}
