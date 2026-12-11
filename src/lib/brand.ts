/*
 * Per-universe logos. Each universe with a logo has its icon set under
 * `public/brand/<id>/`, generated from `brand/<id>.png` by
 * `scripts/brand/build.sh`. A universe without one keeps the plain "V" mark
 * and whatever favicon is already showing.
 */

const BRANDED = new Set(["naruto", "onepiece", "towerofgod", "pokemon", "genshin", "demonslayer", "jujutsukaisen"]);

const base = import.meta.env.BASE_URL.replace(/\/$/, "");

export function hasBrand(universe: string | undefined): universe is string {
  return !!universe && BRANDED.has(universe);
}

export function brandAsset(universe: string, file: string): string {
  return `${base}/brand/${universe}/${file}`;
}

const LINKS: Array<[id: string, file: string]> = [
  ["brand-ico", "favicon.ico"],
  ["brand-32", "favicon-32x32.png"],
  ["brand-16", "favicon-16x16.png"],
  ["brand-touch", "apple-touch-icon.png"],
  ["brand-manifest", "site.webmanifest"],
];

/**
 * Points the tab icon, home-screen icon and manifest at the universe's logo.
 * The links live in `index.html`, whose inline script already did this once
 * for the URL the visitor landed on; this keeps them in step on navigation.
 */
export function applyBrandIcons(universe: string | undefined): void {
  if (!hasBrand(universe)) return;
  for (const [id, file] of LINKS) {
    const link = document.getElementById(id) as HTMLLinkElement | null;
    const href = brandAsset(universe, file);
    if (link && link.getAttribute("href") !== href) link.href = href;
  }
}
