import type { Panner, Synth } from "tone";
import {
  NODE_TONE_DURATION_SEC,
  SECTOR_NOTES,
  positionToPan,
} from "../config/sonificationConfig";
import { loadTone } from "./loadTone";

let voice: { synth: Synth; panner: Panner } | null = null;

export async function playNodeTone(
  sectorName: string,
  x: number,
  canvasWidth: number
): Promise<void> {
  const note = SECTOR_NOTES[sectorName];
  if (!note) {
    console.warn(
      `No sonification note mapped for sector "${sectorName}" — skipping.`
    );
    return;
  }

  const Tone = await loadTone();
  try {
    await Tone.start();
  } catch {
    // ignore audio-context unlock failures
  }

  if (!voice) {
    const panner = new Tone.Panner(0).toDestination();
    voice = { panner, synth: new Tone.Synth().connect(panner) };
  }
  voice.panner.pan.value = positionToPan(x, canvasWidth);
  voice.synth.triggerAttackRelease(note, NODE_TONE_DURATION_SEC);
}
