// Sends keyboard focus back to the active graph (the single focus stop that
// PortfolioGraph renders inside #graph-main). Used when a panel that took
// focus closes, so focus never falls back to <body>.
export function focusGraph(): void {
  const target = document.querySelector<HTMLElement>(
    '#graph-main [role="application"]'
  );
  target?.focus();
}
