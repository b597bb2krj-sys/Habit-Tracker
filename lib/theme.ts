import type { Theme } from './habits';

export const BASE: Theme = { bg: '#27346f', mark: '#ff9468' };
const YELLOW: Theme = { bg: '#ffd02e', mark: '#17894a' };
export const THEMES: (Theme & { name: string })[] = [
  { name: 'Sunrise', ...BASE },
  { name: 'Yellow', ...YELLOW },
  { name: 'Sky', bg: '#8fd3ff', mark: '#0b4fd6' },
  { name: 'Coral', bg: '#ff8f78', mark: '#5b1fa8' },
  { name: 'Mint', bg: '#a5ecc6', mark: '#0a7350' },
  { name: 'Lilac', bg: '#cdb8ff', mark: '#c2187a' },
  { name: 'Midnight', bg: '#16233f', mark: '#e8590c' },
  { name: 'White', bg: '#ffffff', mark: '#1b1813' },
];

type RGB = number[];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const css = (c: RGB) => `rgb(${c.join(',')})`;
const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const luminance = (c: RGB) => {
  const [r, g, b] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contrast = (a: RGB, b: RGB) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** Nudges a dot colour until it stands out from the squares it sits on. */
function readable(c: RGB, on: RGB, to: RGB) {
  for (let t = 0; t < 1; t += 0.05) {
    const m = mix(c, to, t);
    if (contrast(m, on) >= 3.2) return m;
  }
  return to;
}

const both = (light: string, dark: string) => `light-dark(${light},${dark})`;

/** CSS variables for a theme. The base theme uses the ones in globals.css. */
export function themeVars(t: Theme): Record<string, string> {
  if (t.bg === BASE.bg && t.mark === BASE.mark) return {};
  const mark = rgb(t.mark);
  const white = [255, 255, 255];
  const marks = (light: RGB, dark: RGB) => both(css(readable(mark, light, [0, 0, 0])), css(readable(mark, dark, white)));
  // Sunrise with other dots. These are --cell, then --done, in globals.css.
  if (t.bg === BASE.bg) return { '--mark': marks(rgb('#f1dfcc'), rgb('#3f4d93')), '--dot': both(css(readable(mark, rgb('#27346f'), white)), css(readable(mark, rgb('#0f1533'), white))) };
  // On any other page, finished days have a plain square.
  const plain = { '--done': 'var(--cell)', '--dot': 'var(--mark)', '--red': both('#d92316', '#ff6a50'), '--lift': both('transparent', '#ffffff2b') };
  if (t.bg === YELLOW.bg) return {
    ...plain,
    '--bg': both(YELLOW.bg, '#1c1708'),
    '--pi': 'var(--ink)',
    '--ink': both('#1b1813', '#fff3cf'),
    '--soft': both('#5f584a', '#c9bb92'),
    '--sheet': both('#fff', '#2b2412'),
    '--cell': both('#f4f0e6', '#3a3119'),
    '--mark': marks(rgb('#f4f0e6'), rgb('#3a3119')),
  };
  const bg = rgb(t.bg);
  const ink = [27, 24, 19];
  const lightCell = mix([243, 242, 240], bg, 0.12);
  const darkCell = mix([54, 54, 54], bg, 0.12);
  return {
    ...plain,
    '--bg': t.bg,
    '--pi': css(contrast(ink, bg) >= contrast(white, bg) ? ink : white),
    '--ink': both('#1b1813', '#f6f4ef'),
    '--soft': both('#55524b', '#c9c6be'),
    '--sheet': both('#fff', css(mix([34, 34, 34], bg, 0.1))),
    '--cell': both(css(lightCell), css(darkCell)),
    '--mark': marks(lightCell, darkCell),
  };
}
