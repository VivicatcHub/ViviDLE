export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const LIGHT = {
  l: 0.62,
  c: 0.19,
  fg: { l: 0.99, c: 0.01 },
  shell: { l: 0.76, c: 0.16 },
};
const DARK = {
  l: 0.7,
  c: 0.18,
  fg: { l: 0.18, c: 0.03 },
  shell: { l: 0.68, c: 0.16 },
};

const RING_HUE_SHIFT = 18;

const CHROMA_FLOOR = 0.09;

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i;

export function parseHex(input: string): Oklch | null {
  const match = HEX.exec(input.trim());
  if (!match) return null;
  const digits = match[1];
  const full =
    digits.length === 3
      ? digits.replace(/./g, (digit) => digit + digit)
      : digits;
  const [r, g, b] = [0, 2, 4].map(
    (offset) => Number.parseInt(full.slice(offset, offset + 2), 16) / 255,
  );
  return rgbToOklch(r, g, b);
}

function toLinear(channel: number): number {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

function rgbToOklch(red: number, green: number, blue: number): Oklch {
  const r = toLinear(red);
  const g = toLinear(green);
  const b = toLinear(blue);

  const long = Math.cbrt(
    0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b,
  );
  const medium = Math.cbrt(
    0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b,
  );
  const short = Math.cbrt(
    0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b,
  );

  const l = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
  const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const bAxis =
    0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;

  const c = Math.hypot(a, bAxis);
  const h = c < 1e-6 ? 0 : ((Math.atan2(bAxis, a) * 180) / Math.PI + 360) % 360;

  return { l, c, h };
}

const round = (value: number, places: number) => Number(value.toFixed(places));

const oklch = (l: number, c: number, h: number) =>
  `oklch(${round(l, 3)} ${round(c, 3)} ${round(h, 1)})`;

const wrap = (hue: number) => ((hue % 360) + 360) % 360;

function accents(base: Oklch, recipe: typeof LIGHT) {
  const chroma = Math.min(Math.max(base.c, CHROMA_FLOOR), recipe.c);
  return {
    primary: oklch(recipe.l, chroma, base.h),
    foreground: oklch(recipe.fg.l, recipe.fg.c, base.h),
    ring: oklch(recipe.l, chroma, wrap(base.h + RING_HUE_SHIFT)),
    // The header band: the accent itself, lifted so the skin's dark ink reads
    // on it at AA in both themes.
    shell: oklch(recipe.shell.l, Math.min(chroma, recipe.shell.c), base.h),
  };
}

export function themeStylesheet(color: string | undefined): string {
  return accentRules(color, ":root", ".dark");
}

/**
 * The same accent for one element and what it holds rather than the page:
 * every card on the universe picker wears its own. Zero specificity, so a
 * skin's `[data-skin]` block (universes.css) still wins, as its
 * `:root[data-universe]` block does over the page-wide rules.
 */
export function scopedThemeStylesheet(
  color: string | undefined,
  selector: string,
): string {
  return accentRules(color, `:where(${selector})`, `:where(.dark ${selector})`);
}

function accentRules(
  color: string | undefined,
  lightSelector: string,
  darkSelector: string,
): string {
  const base = color ? parseHex(color) : null;
  if (!base) return "";

  const light = accents(base, LIGHT);
  const dark = accents(base, DARK);

  return [
    `${lightSelector} {`,
    `  --primary: ${light.primary};`,
    `  --primary-foreground: ${light.foreground};`,
    `  --ring: ${light.ring};`,
    `  --shell: ${light.shell};`,
    "}",
    `${darkSelector} {`,
    `  --primary: ${dark.primary};`,
    `  --primary-foreground: ${dark.foreground};`,
    `  --ring: ${dark.ring};`,
    `  --shell: ${dark.shell};`,
    "}",
  ].join("\n");
}
