// Keeps a data colour's hue but adjusts its lightness until it stands out
// from a background by a minimum contrast ratio (WCAG 1.4.11 asks 3:1 for
// graphics that carry meaning). The sector palette stays one set of hues;
// each theme just gets a lighter or darker shade of it.

type Rgb = [number, number, number];

function parse(color: string): Rgb | null {
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hsl = color.match(/^hsl\(\s*([\d.]+),\s*([\d.]+)%,\s*([\d.]+)%\s*\)$/i);
  if (hsl) return hslToRgb(Number(hsl[1]), Number(hsl[2]) / 100, Number(hsl[3]) / 100);
  return null;
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function ratio(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

function rgbToHsl([r, g, b]: Rgb): [number, number, number] {
  const [rn, gn, bn] = [r / 255, g / 255, b / 255];
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === rn ? (gn - bn) / d + (gn < bn ? 6 : 0) : max === gn ? (bn - rn) / d + 2 : (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const toHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

const cache = new Map<string, string>();

export function ensureContrast(color: string, background: string, min = 3.2): string {
  const key = `${color}|${background}|${min}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const fg = parse(color);
  const bg = parse(background);
  if (!fg || !bg) return color;

  let result = color;
  if (ratio(fg, bg) < min) {
    // Darken on light backgrounds, lighten on dark ones, one step at a time,
    // so the shade stays as close to the original as the ratio allows.
    const [h, s, l] = rgbToHsl(fg);
    const step = luminance(bg) > 0.18 ? -0.01 : 0.01;
    let lightness = l;
    let rgb = fg;
    while (ratio(rgb, bg) < min && lightness > 0 && lightness < 1) {
      lightness += step;
      rgb = hslToRgb(h, s, lightness);
    }
    result = toHex(rgb);
  }
  cache.set(key, result);
  return result;
}
