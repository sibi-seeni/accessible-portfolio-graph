// Tone.js is only needed once someone hears a sound, so it loads on first
// use instead of in the main bundle. Every caller shares one import.
type ToneModule = typeof import("tone");

let tone: Promise<ToneModule> | null = null;

export function loadTone(): Promise<ToneModule> {
  tone ??= import("tone");
  return tone;
}
