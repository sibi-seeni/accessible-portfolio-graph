import styled from "styled-components";

// The layout switch sits at the same spot in both layouts: top-right,
// centred in the 52px top band. Each layout used to place it in its own
// chrome (Canvas: under the title, Workspace: end of the header), so the
// button you had just clicked jumped across the screen.
export const LAYOUT_SWITCH_BAND = 52;
// Space the Workspace header keeps free on its right for the switch.
export const LAYOUT_SWITCH_RESERVE = 200;

export const LayoutSwitchDock = styled.div`
  position: absolute;
  top: 0;
  right: 16px;
  height: ${LAYOUT_SWITCH_BAND}px;
  z-index: 50;
  display: flex;
  align-items: center;
`;
