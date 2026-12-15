import { useEffect, useState, type FormEvent } from "react";
import styled, { keyframes } from "styled-components";
import { useExplorer } from "../state/ExplorerContext";
import { ErrorText } from "./ui/primitives";

export interface QueryResult {
  intent: string;
  answer: string;
  audio_url: string;
  warning: string | null;
  highlight_node_ids: string[];
  highlight_edge_ids: string[];
}

interface QueryPanelProps {
  portfolioId: number;
  onResult: (result: QueryResult | null) => void;
}

const BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ??
  "http://localhost:8000";

const dotPulse = keyframes`
  0%, 100% {
    opacity: 0.2;
  }
  50% {
    opacity: 1;
  }
`;

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  pointer-events: auto;
`;

const FieldGroup = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const PanelLabel = styled.div`
  color: ${(p) => p.theme.textMuted};
  font-size: 11px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin-bottom: 8px;
`;

const InputBar = styled.form`
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  background: ${(p) => p.theme.surface};
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid ${(p) => p.theme.border};
  border-radius: 26px;
  padding: 6px 6px 6px 18px;
  box-shadow: ${(p) => p.theme.shadow};

  /* The input itself has no outline, so the whole bar shows focus. */
  &:focus-within {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

const Input = styled.input`
  flex: 1;
  min-width: 0;
  border: none;
  background: transparent;
  outline: none;
  font-size: 13px;
  color: ${(p) => p.theme.text};
  font-family: inherit;

  &::placeholder {
    color: ${(p) => p.theme.textMuted};
  }
`;

const SubmitButton = styled.button`
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: ${(p) => p.theme.accent};
  color: ${(p) => p.theme.onAccent};
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-family: inherit;
  padding: 0;

  &:disabled {
    cursor: default;
    opacity: 0.5;
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

const LoadingDots = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 2px;
`;

const Dot = styled.span<{ $delay: string }>`
  animation: ${dotPulse} 1s ease-in-out infinite;
  animation-delay: ${(props) => props.$delay};
`;

const AnswerCard = styled.div`
  position: relative;
  width: 100%;
  max-height: 280px;
  margin-top: 10px;
  overflow-y: auto;
  background: ${(p) => p.theme.surface};
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1px solid ${(p) => p.theme.border};
  border-radius: 14px;
  padding: 16px 18px;
  box-shadow: ${(p) => p.theme.shadow};
`;

const WarningBanner = styled.div`
  background: ${(p) => p.theme.warningSoft};
  border: 1px solid ${(p) => p.theme.warning};
  padding: 8px 12px;
  border-radius: 6px;
  margin-bottom: 10px;
  font-size: 12px;
  color: ${(p) => p.theme.warning};
`;

const AnswerText = styled.div`
  font-size: 13px;
  color: ${(p) => p.theme.text};
  line-height: 1.6;
`;

const AudioPlayer = styled.audio`
  margin-top: 12px;
  width: 100%;
  height: 32px;
`;

const CloseButton = styled.button`
  position: absolute;
  top: 8px;
  right: 12px;
  background: none;
  border: none;
  font-size: 16px;
  color: ${(p) => p.theme.textMuted};
  cursor: pointer;
`;

export function QueryPanel({ portfolioId, onResult }: QueryPanelProps) {
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QueryResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { online } = useExplorer();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResult(null);
    setError(null);
    onResult(null);
    setQuestion("");
  }, [portfolioId, onResult]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!question.trim() || loading) return;
    setError(null);
    // The question stays in the box on every failure, so it can be retried.
    if (!online) {
      setError(
        "Questions need the analysis service. Start the backend, then ask again."
      );
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/portfolio/${portfolioId}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: question.trim() }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const data: QueryResult = await res.json();
      setResult(data);
      onResult(data);
    } catch {
      setResult(null);
      onResult(null);
      setError(
        "Couldn't get an answer from the analysis service. Your question is kept, so try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const closeResult = () => {
    setResult(null);
    onResult(null);
  };

  return (
    <>
      <Panel>
        <FieldGroup>
          <PanelLabel>Ask a Question</PanelLabel>
          <InputBar onSubmit={handleSubmit}>
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about this portfolio's risk…"
              aria-label="Ask a question about this portfolio"
              aria-describedby={error ? "query-error" : undefined}
            />
            <SubmitButton
              type="submit"
              disabled={loading || !question.trim()}
              aria-label="Submit question"
            >
              {loading ? (
                <LoadingDots aria-hidden="true">
                  <Dot $delay="0s">·</Dot>
                  <Dot $delay="0.2s">·</Dot>
                  <Dot $delay="0.4s">·</Dot>
                </LoadingDots>
              ) : (
                "→"
              )}
            </SubmitButton>
          </InputBar>
          {error && (
            <ErrorText id="query-error" role="alert">
              {error}
            </ErrorText>
          )}
        </FieldGroup>
        {result && (
          <AnswerCard role="region" aria-label="Answer to your question">
            <CloseButton
              type="button"
              aria-label="Close answer"
              onClick={closeResult}
            >
              ×
            </CloseButton>
            {result.warning !== null && (
              <WarningBanner role="alert">{result.warning}</WarningBanner>
            )}
            <AnswerText>{result.answer}</AnswerText>
            {result.audio_url && (
              <AudioPlayer
                key={result.audio_url}
                src={`${BASE_URL}${result.audio_url}`}
                controls
                autoPlay
              />
            )}
          </AnswerCard>
        )}
      </Panel>
    </>
  );
}
