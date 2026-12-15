import { useId, useRef, type KeyboardEvent } from "react";
import styled from "styled-components";
import { DURATION } from "../styles/motion";

interface Portfolio {
  id: number;
  name: string;
}

interface PortfolioSelectorProps {
  portfolios: Portfolio[];
  selectedId: number;
  onSelect: (id: number) => void;
}

const Wrapper = styled.div`
  pointer-events: auto;
`;

const SectionLabel = styled.div`
  font-weight: 600;
  color: ${(p) => p.theme.textMuted};
  font-size: 11px;
  letter-spacing: 1.5px;
  text-transform: uppercase;
  margin: 0 0 12px 0;
`;

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const Item = styled.button<{ $selected: boolean }>`
  width: 100%;
  padding: 10px 16px;
  cursor: pointer;
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  border-radius: 10px;
  transition: background-color ${DURATION.hover}ms ease, border-color ${DURATION.hover}ms ease,
    box-shadow ${DURATION.hover}ms ease;
  backdrop-filter: ${(p) => p.theme.surfaceBlur};
  -webkit-backdrop-filter: ${(p) => p.theme.surfaceBlur};
  background: ${(props) =>
    props.$selected ? props.theme.accentSoft : props.theme.surface};
  border: 1px solid
    ${(props) => (props.$selected ? props.theme.accent : props.theme.border)};
  color: ${(p) => p.theme.text};
  font-weight: ${(props) => (props.$selected ? 600 : 400)};

  ${(props) =>
    !props.$selected &&
    `
      &:hover {
        background: ${props.theme.surfaceRaised};
        border-color: ${props.theme.borderStrong};
      }
    `}

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
    outline-offset: 2px;
  }
`;

// A radio group: one tab stop, arrows move and select (the ARIA radio
// pattern), and each option is read by the portfolio's own name.
export function PortfolioSelector({
  portfolios,
  selectedId,
  onSelect,
}: PortfolioSelectorProps) {
  const buttonRefs = useRef<HTMLButtonElement[]>([]);
  const headingId = useId();

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const forward = event.key === "ArrowDown" || event.key === "ArrowRight";
    const back = event.key === "ArrowUp" || event.key === "ArrowLeft";
    if (!forward && !back) return;
    event.preventDefault();
    const next =
      (index + (forward ? 1 : -1) + portfolios.length) % portfolios.length;
    buttonRefs.current[next]?.focus();
    onSelect(portfolios[next].id);
  };

  return (
    <Wrapper>
      <SectionLabel as="h2" id={headingId}>
        Portfolios
      </SectionLabel>
      <List role="radiogroup" aria-labelledby={headingId}>
        {portfolios.map((portfolio, index) => {
          const selected = portfolio.id === selectedId;
          return (
            <Item
              key={portfolio.id}
              type="button"
              role="radio"
              ref={(element) => {
                if (element) buttonRefs.current[index] = element;
              }}
              $selected={selected}
              aria-checked={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onSelect(portfolio.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
            >
              {portfolio.name}
            </Item>
          );
        })}
      </List>
    </Wrapper>
  );
}
