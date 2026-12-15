import { useEffect, useRef, useState, type RefObject } from "react";
import styled from "styled-components";
import { BASE_URL } from "../api/client";
import { DURATION } from "../styles/motion";
import type { AudioClip, PortfolioAudio } from "../hooks/usePortfolioData";
import { useSonification } from "../hooks/useSonification";

export interface AudioNarrationPortfolio {
  id: number;
  name: string;
  audio: PortfolioAudio;
}

interface AudioNarrationBarProps {
  portfolio: AudioNarrationPortfolio;
}

type Clip = "holdings" | "risk";


// Sits in the page flow above the layout (not fixed), so a long transcript
// pushes content down instead of covering the header.
const Bar = styled.section`
  position: relative;
  z-index: 40;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 18px;
  color: ${(p) => p.theme.text};
  background: ${(p) => p.theme.surfaceRaised};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border-bottom: 1px solid ${(p) => p.theme.border};
`;

const ButtonRow = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
`;

const NarrationButton = styled.button<{ $active: boolean }>`
  flex: 1 1 220px;
  min-height: 48px;
  padding: 0 20px;
  cursor: pointer;
  font-family: inherit;
  font-size: 14px;
  font-weight: 600;
  text-align: center;
  color: ${(p) => p.theme.text};
  border-radius: 12px;
  background: ${(p) => (p.$active ? p.theme.accentSoft : p.theme.surface)};
  border: 1px solid
    ${(p) => (p.$active ? p.theme.accent : p.theme.borderStrong)};
  transition: background-color ${DURATION.hover}ms ease, border-color ${DURATION.hover}ms ease;

  &:hover {
    border-color: ${(p) => p.theme.accent};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

const Transcript = styled.p`
  margin: 0;
  max-height: 54px;
  overflow-y: auto;
  font-size: 13px;
  line-height: 1.55;
  color: ${(p) => p.theme.text};
`;

const Notice = styled.p`
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: ${(p) => p.theme.warning};
`;

const stopClip = (ref: RefObject<HTMLAudioElement | null>) => {
  const element = ref.current;
  if (!element) return;
  element.pause();
  element.currentTime = 0;
};

export function AudioNarrationBar({ portfolio }: AudioNarrationBarProps) {
  // The clip whose transcript is shown, and the clip actually playing. They
  // differ when playback fails: the transcript still shows, but the button
  // is not marked as pressed.
  const [activeClip, setActiveClip] = useState<Clip | null>(null);
  const [playingClip, setPlayingClip] = useState<Clip | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const holdingsRef = useRef<HTMLAudioElement | null>(null);
  const riskRef = useRef<HTMLAudioElement | null>(null);
  const { playAlertChime } = useSonification();

  useEffect(() => {
    stopClip(holdingsRef);
    stopClip(riskRef);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setActiveClip(null);
    setPlayingClip(null);
    setNotice(null);
  }, [portfolio.id]);

  const handlePlay = async (clip: Clip) => {
    const target = clip === "holdings" ? holdingsRef : riskRef;
    const other = clip === "holdings" ? riskRef : holdingsRef;

    stopClip(other);
    setActiveClip(clip);
    setNotice(null);
    if (clip === "risk") {
      await playAlertChime();
    }
    try {
      await target.current?.play();
    } catch {
      setPlayingClip(null);
      setNotice("Audio is unavailable right now, so the transcript is shown below.");
    }
  };

  const transcripts: Record<Clip, AudioClip> = {
    holdings: portfolio.audio.holdings,
    risk: portfolio.audio.risk,
  };
  const transcript = activeClip ? transcripts[activeClip].transcript : null;

  const audioEvents = (clip: Clip) => ({
    onPlaying: () => setPlayingClip(clip),
    onPause: () => setPlayingClip((current) => (current === clip ? null : current)),
    onEnded: () => setPlayingClip((current) => (current === clip ? null : current)),
  });

  return (
    <Bar role="region" aria-label="Audio-visual narration controls">
      <ButtonRow>
        <NarrationButton
          type="button"
          $active={activeClip === "holdings"}
          aria-pressed={playingClip === "holdings"}
          onClick={() => {
            void handlePlay("holdings");
          }}
        >
          Play Holdings Overview
        </NarrationButton>
        <NarrationButton
          type="button"
          $active={activeClip === "risk"}
          aria-pressed={playingClip === "risk"}
          onClick={() => {
            void handlePlay("risk");
          }}
        >
          Play Risk Narration
        </NarrationButton>
      </ButtonRow>

      {/* Only the notice is live: reading the transcript aloud would talk
          over the narration it transcribes. */}
      <div aria-live="polite">{notice && <Notice>{notice}</Notice>}</div>
      <Transcript>
        {transcript ?? "Select a clip to hear the portfolio breakdown."}
      </Transcript>

      <audio
        ref={holdingsRef}
        src={`${BASE_URL}${portfolio.audio.holdings.url}`}
        preload="none"
        {...audioEvents("holdings")}
      />
      <audio
        ref={riskRef}
        src={`${BASE_URL}${portfolio.audio.risk.url}`}
        preload="none"
        {...audioEvents("risk")}
      />
    </Bar>
  );
}
