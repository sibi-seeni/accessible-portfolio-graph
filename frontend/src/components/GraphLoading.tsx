import styled from "styled-components";
import { Spinner } from "./ui/primitives";

// One loading state for the graph in both layouts: centred over the stage,
// on a surface so it reads over any graph, and announced politely.
const Pill = styled.p`
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  z-index: 30;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-radius: 999px;
  font-size: 13px;
  color: ${(p) => p.theme.text};
  background: ${(p) => p.theme.surfaceRaised};
  border: 1px solid ${(p) => p.theme.border};
  box-shadow: ${(p) => p.theme.shadow};
`;

export function GraphLoading() {
  return (
    <Pill role="status">
      <Spinner aria-hidden="true" />
      Loading portfolio…
    </Pill>
  );
}
