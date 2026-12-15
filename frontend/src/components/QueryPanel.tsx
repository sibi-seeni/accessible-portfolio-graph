import { useEffect, useMemo, useState, type FormEvent } from "react";
import styled, { keyframes } from "styled-components";
import { useExplorer } from "../state/ExplorerContext";
import { ErrorText } from "./ui/primitives";

import { api, BASE_URL } from "../api/client";
import type { QueryResult } from "../api/types";

export type { QueryResult };

interface QueryPanelProps {
  portfolioId: number;
  onResult: (result: QueryResult | null) => void;
}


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
  font-weight: 600;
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
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  border: 1px solid ${(p) => p.theme.controlBorder};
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

const Examples = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
`;

const ExampleChip = styled.button`
  font-family: inherit;
  font-size: 12px;
  line-height: 1.35;
  text-align: left;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid ${(p) => p.theme.border};
  background: ${(p) => p.theme.surface};
  color: ${(p) => p.theme.text};
  cursor: pointer;

  &:hover:not(:disabled) {
    border-color: ${(p) => p.theme.borderStrong};
  }

  &:disabled {
    opacity: 0.5;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

// A short form of a holding name the backend still recognises: it matches any
// run of words from the name, so company suffixes can go.
const SUFFIX = /\s+(corporation|corp\.?|inc\.?|co\.?|company|fund|partners)$/i;
function shortName(label: string): string {
  let name = label.split(",")[0].trim();
  while (SUFFIX.test(name)) name = name.replace(SUFFIX, "");
  return name;
}

const AnswerCard = styled.div`
  position: relative;
  width: 100%;
  max-height: 280px;
  margin-top: 10px;
  overflow-y: auto;
  background: ${(p) => p.theme.surface};
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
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
  const { online, graph } = useExplorer();

  // One example per question type the backend answers; the connection one
  // names a real pair from this portfolio.
  const examples = useMemo(() => {
    const labelOf = (id: string) => graph.nodes.find((node) => node.id === id)?.label;
    const pair = graph.edges.find(
      (edge) =>
        edge.type !== "belongs_to_sector" &&
        edge.source.startsWith("holding:") &&
        edge.target.startsWith("holding:")
    );
    const from = pair && labelOf(pair.source);
    const to = pair && labelOf(pair.target);
    return [
      "Where is my biggest hidden risk?",
      ...(from && to ? [`How is ${shortName(from)} connected to ${shortName(to)}?`] : []),
      "Summarize what I own",
    ];
  }, [graph]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setResult(null);
    setError(null);
    onResult(null);
    setQuestion("");
  }, [portfolioId, onResult]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void ask(question);
  };

  const ask = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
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
      const data = await api.ask(portfolioId, question);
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
          <PanelLabel as="h2">Ask a Question</PanelLabel>
          <InputBar onSubmit={handleSubmit}>
            <Input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question…"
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
          {!result && (
            <Examples role="group" aria-label="Example questions">
              {examples.map((example) => (
                <ExampleChip
                  key={example}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setQuestion(example);
                    void ask(example);
                  }}
                >
                  {example}
                </ExampleChip>
              ))}
            </Examples>
          )}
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
