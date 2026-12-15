import { useRef } from "react";
import type { Synth } from "tone";
import { loadTone } from "./loadTone";

const ALERT_CHIME_GAIN_DB = -6;

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export function useSonification() {
  const synthRef = useRef<Synth | null>(null);

  const playAlertChime = async (): Promise<void> => {
    const Tone = await loadTone();
    try {
      await Tone.start();
    } catch {
      // ignore audio-context unlock failures
    }
    if (!synthRef.current) {
      synthRef.current = new Tone.Synth().toDestination();
    }
    const synth = synthRef.current;
    const now = Tone.now();
    synth.volume.value = ALERT_CHIME_GAIN_DB;
    synth.triggerAttackRelease("C5", 0.15, now);
    synth.triggerAttackRelease("E5", 0.15, now + 0.15);
    await delay(300);
  };

  return { playAlertChime };
}
