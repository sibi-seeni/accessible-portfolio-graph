import { useEffect, useRef, useState } from "react";
import styled, { keyframes } from "styled-components";
import { useExplorer } from "../state/ExplorerContext";
import { EASE_OUT } from "../styles/motion";
import { Button, VisuallyHidden } from "./ui/primitives";

// One toast at a time, bottom centre. It says what just happened and, when
// the action can be reversed, offers Undo. It stays while hovered or focused,
// so nobody loses the Undo button mid-reach.
const VISIBLE_MS = 8000;

const enter = keyframes`
  from {
    opacity: 0;
    transform: translate(-50%, 8px);
  }
`;

const fade = keyframes`
  from {
    opacity: 0;
  }
`;

const Box = styled.div`
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 60;
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: min(560px, calc(100vw - 32px));
  padding: 10px 10px 10px 16px;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.45;
  color: ${(p) => p.theme.text};
  background: ${(p) => p.theme.surfaceRaised};
  border: 1px solid ${(p) => p.theme.borderStrong};
  box-shadow: ${(p) => p.theme.shadow};
  animation: ${enter} 220ms ${EASE_OUT};

  @media (prefers-reduced-motion: reduce) {
    animation: ${fade} 160ms ease;
  }
`;

const Dismiss = styled.button`
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  border: none;
  border-radius: 8px;
  background: none;
  font-family: inherit;
  font-size: 15px;
  color: ${(p) => p.theme.textMuted};
  cursor: pointer;

  &:hover {
    background: ${(p) => p.theme.border};
  }

  &:focus-visible {
    outline: 2px solid ${(p) => p.theme.focus};
  }
`;

export function Toast() {
  const { toast, dismissToast, notify } = useExplorer();
  const [held, setHeld] = useState(false);
  const [busy, setBusy] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast || held) return;
    const timeout = window.setTimeout(dismissToast, VISIBLE_MS);
    return () => window.clearTimeout(timeout);
  }, [toast, held, dismissToast]);

  // The live region stays mounted and holds only the message, so screen
  // readers hear each new one without the button labels.
  return (
    <>
      <VisuallyHidden role="status" aria-live="polite">
        {toast?.message ?? ""}
      </VisuallyHidden>
      {toast && (
        <Box
          key={toast.id}
          ref={boxRef}
          onMouseEnter={() => setHeld(true)}
          onMouseLeave={() => setHeld(false)}
          onFocus={() => setHeld(true)}
          onBlur={(event) => {
            if (!boxRef.current?.contains(event.relatedTarget as Node)) setHeld(false);
          }}
        >
          <span aria-hidden="true">{toast.message}</span>
          {toast.onAction && (
            <Button
              type="button"
              $small
              $variant="ghost"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await toast.onAction?.();
                } catch {
                  notify({
                    message: "That couldn't be undone. Check the backend is running, then try again.",
                  });
                } finally {
                  setBusy(false);
                  setHeld(false);
                }
              }}
            >
              {toast.actionLabel ?? "Undo"}
            </Button>
          )}
          <Dismiss type="button" aria-label="Dismiss" onClick={dismissToast}>
            <span aria-hidden="true">✕</span>
          </Dismiss>
        </Box>
      )}
    </>
  );
}
