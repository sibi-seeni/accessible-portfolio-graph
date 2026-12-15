import "styled-components";

export type LayoutName = "canvas" | "workspace";

export interface AppTheme {
  name: LayoutName;
  bg: string;
  surface: string;
  surfaceRaised: string;
  surfaceBlur: string;
  border: string;
  borderStrong: string;
  // Outline of inputs and selects: 3:1 against the surface (WCAG 1.4.11).
  controlBorder: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  // Text on a solid accent fill (primary buttons, submit).
  onAccent: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  shadow: string;
  focus: string;
  graph: {
    label: string;
    labelPill: string;
    sectorLabel: string;
    sectorPill: string;
    structuralEdge: string;
    proposedEdge: string;
    externalFill: string;
    // Gold ring for question answers and tool highlights.
    highlight: string;
  };
}

// Canvas keeps the original warm, light, glassy look.
export const canvasTheme: AppTheme = {
  name: "canvas",
  bg: "#f0f0eb",
  surface: "rgba(255, 255, 255, 0.78)",
  surfaceRaised: "rgba(255, 255, 255, 0.92)",
  surfaceBlur: "blur(16px)",
  border: "rgba(26, 32, 53, 0.14)",
  borderStrong: "rgba(26, 32, 53, 0.28)",
  controlBorder: "#868995",
  text: "#1a1d2e",
  textMuted: "#5d6070",
  // Semantic colours are tuned to clear 4.5:1 as small text on the glass
  // surfaces and on their own soft tints.
  accent: "#246a87",
  accentSoft: "rgba(36, 106, 135, 0.14)",
  onAccent: "#ffffff",
  danger: "#a83232",
  dangerSoft: "rgba(168, 50, 50, 0.12)",
  success: "#23704a",
  successSoft: "rgba(35, 112, 74, 0.12)",
  warning: "#7f520c",
  warningSoft: "rgba(127, 82, 12, 0.12)",
  shadow: "0 8px 28px rgba(26, 32, 53, 0.12)",
  focus: "#1a1d2e",
  graph: {
    label: "#1a1d2e",
    labelPill: "rgba(240, 240, 235, 0.82)",
    sectorLabel: "#0f1117",
    sectorPill: "rgba(240, 240, 235, 0.85)",
    // Graph strokes clear 3:1 on bg; data colours are adjusted per theme by
    // sectorColor / groupColor (config/visualConfig.ts).
    structuralEdge: "#808089",
    proposedEdge: "#7d7d8a",
    externalFill: "rgba(240, 240, 235, 0.95)",
    highlight: "#96740f",
  },
};

// Workspace is a dense, dark analyst layout.
export const workspaceTheme: AppTheme = {
  name: "workspace",
  bg: "#0d1117",
  surface: "#151b23",
  surfaceRaised: "#1c232d",
  surfaceBlur: "none",
  border: "#262f3b",
  borderStrong: "#3a4656",
  controlBorder: "#66728a",
  text: "#e6e9ef",
  textMuted: "#9aa4b2",
  accent: "#5cc0e6",
  accentSoft: "rgba(92, 192, 230, 0.14)",
  onAccent: "#071018",
  danger: "#f07171",
  dangerSoft: "rgba(240, 113, 113, 0.14)",
  success: "#5fd39a",
  successSoft: "rgba(95, 211, 154, 0.14)",
  warning: "#e8b45a",
  warningSoft: "rgba(232, 180, 90, 0.14)",
  shadow: "0 8px 28px rgba(0, 0, 0, 0.45)",
  focus: "#e6e9ef",
  graph: {
    label: "#e6e9ef",
    labelPill: "rgba(21, 27, 35, 0.88)",
    sectorLabel: "#e6e9ef",
    sectorPill: "rgba(21, 27, 35, 0.9)",
    structuralEdge: "#5f6b7e",
    proposedEdge: "#7c8796",
    externalFill: "#0d1117",
    highlight: "#d4af37",
  },
};

export const THEMES: Record<LayoutName, AppTheme> = {
  canvas: canvasTheme,
  workspace: workspaceTheme,
};

declare module "styled-components" {
  // eslint-disable-next-line @typescript-eslint/no-empty-object-type
  export interface DefaultTheme extends AppTheme {}
}
