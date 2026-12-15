// Shared motion values, so every transition in the app speaks one dialect.
// This is an analyst tool: motion is short, decisive and never bouncy.

// Strong ease-out: starts fast (feels responsive), settles softly.
export const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";

export const DURATION = {
  // Press feedback on buttons.
  press: 160,
  // Hover and colour changes.
  hover: 150,
  // Swapping one portfolio graph for another, and camera fits.
  swap: 300,
} as const;
