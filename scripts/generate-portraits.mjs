#!/usr/bin/env node
/**
 * Builds a placeholder portrait for every character in a dataset.
 *
 *   node scripts/generate-portraits.mjs [datasetId]
 *
 * The art is derived from fields on the character (`hairStyle`, `hairColor`,
 * `eyeColor`, `accent`) plus one grouping field — `village` by default, or
 * whatever `portraits.symbolKey` in config.json names — so each portrait is
 * distinct and, for a fan of the series, actually guessable from the
 * emblem + hair + eyes.
 *
 * `portraits.emblem` decides what carries that emblem: a forehead protector
 * ("headband", the default) or a jolly roger on a pole ("flag").
 *
 * Drop real artwork into public/images/<dataset>/ and point the character's
 * `image` field at it to replace a placeholder; this script never overwrites a
 * file it did not generate (it only writes .svg files it owns).
 */

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const datasetId = process.argv[2] ?? "naruto";
const dataDir = path.join(root, "public", "data", datasetId);
const outDir = path.join(root, "public", "images", datasetId);

const HAIR_COLORS = {
  Blond: "#f2c14e",
  Black: "#1b1b23",
  Brown: "#6b4423",
  Pink: "#f49ac1",
  Silver: "#c9ced6",
  White: "#eef1f5",
  Red: "#b5372e",
  Blue: "#3b4b8c",
  Purple: "#6b4a8f",
  Orange: "#e07b39",
  Grey: "#9aa0a6",
  Green: "#3f7d4e",
};

const SKIN = "#f0c7a4";
const SKIN_SHADE = "#d9a67f";

/**
 * Simple, readable stand-ins for a group's symbol: a village's forehead
 * protector in Naruto, a crew's jolly roger in One Piece. Keyed by the value of
 * the dataset's `portraits.symbolKey` field, and drawn at whatever size the
 * emblem asks for — they all live in a ±10 unit box around the origin.
 */
const SYMBOLS = {
  Konohagakure: `<path d="M0 -7 C 6 -7 8 -1 4 3 C 1 6 -4 6 -5 3 C -6 0 -3 -1 -2 1" fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"/>`,
  Sunagakure: `<path d="M-6 -7 H6 L-6 7 H6" fill="none" stroke="COLOR" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`,
  Kirigakure: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-7 -4 H7"/><path d="M-7 0 H7"/><path d="M-7 4 H7"/><path d="M-4 -8 V8"/></g>`,
  Kumogakure: `<path d="M-7 4 a4 4 0 0 1 1 -7 a5 5 0 0 1 9 -2 a4 4 0 0 1 4 9 z" fill="COLOR"/>`,
  Iwagakure: `<g fill="COLOR"><rect x="-7" y="-6" width="8" height="5"/><rect x="-1" y="1" width="8" height="5"/></g>`,
  Amegakure: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-6 -7 L-8 6"/><path d="M-1 -7 L-3 6"/><path d="M4 -7 L2 6"/><path d="M9 -7 L7 6"/></g>`,
  Otogakure: `<g fill="COLOR"><circle cx="-4" cy="5" r="3.5"/><rect x="-1" y="-8" width="2" height="12"/><path d="M0 -8 q7 1 6 6 q-2 -4 -6 -3z"/></g>`,
  Takigakure: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-5 -8 V2 a3 3 0 0 0 6 0"/><path d="M5 -8 V8"/></g>`,
  Yugakure: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-5 6 q-3 -5 0 -8 q3 -3 0 -6"/><path d="M1 6 q-3 -5 0 -8 q3 -3 0 -6"/><path d="M7 6 q-3 -5 0 -8"/></g>`,

  "Straw Hat Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-10 4 q10 4 20 0"/><path d="M-5 3 a5 6 0 0 1 10 0"/><path d="M-6 1 q6 3 12 0"/></g>`,
  "Red Hair Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-7 -7 L-3 7"/><path d="M0 -7 L4 7"/></g>`,
  "Heart Pirates": `<path d="M0 7 C-9 1 -8 -7 -3 -7 C-1 -7 0 -5 0 -4 C0 -5 1 -7 3 -7 C8 -7 9 1 0 7 z" fill="COLOR"/>`,
  "Kid Pirates": `<path d="M2 -8 L-6 1 H-1 L-3 8 L6 -1 H1 z" fill="COLOR"/>`,
  "Blackbeard Pirates": `<g fill="COLOR"><circle cx="0" cy="-4" r="3"/><circle cx="-5" cy="4" r="3"/><circle cx="5" cy="4" r="3"/></g>`,
  "Big Mom Pirates": `<g fill="COLOR"><circle cx="0" cy="-7" r="2"/><path d="M-5 -1 a5 4 0 0 1 10 0 z"/><path d="M-6 0 h12 l-2 7 h-8 z"/></g>`,
  "Beasts Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-8 6 q-1 -10 5 -12"/><path d="M8 6 q1 -10 -5 -12"/></g>`,
  "Whitebeard Pirates": `<g fill="none" stroke="COLOR" stroke-width="2.5" stroke-linecap="round"><path d="M0 -2 q-6 0 -8 6"/><path d="M0 -2 q6 0 8 6"/></g>`,
  "Kuja Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-6 7 q7 -2 0 -7 q-7 -5 1 -7"/><circle cx="4" cy="-7" r="1.6" fill="COLOR"/></g>`,
  "Donquixote Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-8 -6 L-2 -1"/><path d="M-2 -6 L-8 -1"/><path d="M2 -6 L8 -1"/><path d="M8 -6 L2 -1"/><path d="M-5 3 q5 5 10 0"/></g>`,
  "Cross Guild": `<g fill="COLOR"><rect x="-2" y="-8" width="4" height="16"/><rect x="-7" y="-2" width="14" height="4"/></g>`,
  Marines: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><circle cx="0" cy="-7" r="2"/><path d="M0 -4 V7"/><path d="M-5 -3 H5"/><path d="M-7 1 a7 7 0 0 0 14 0"/></g>`,
  "Revolutionary Army": `<path d="M0 8 q-7 -3 -5 -9 q1 3 3 3 q-3 -6 2 -10 q0 5 4 7 q3 3 1 7 q-1 2 -5 2 z" fill="COLOR"/>`,
  "Roger Pirates": `<path d="M-8 6 h16 l-2 -12 l-4 5 l-2 -7 l-2 7 l-4 -5 z" fill="COLOR"/>`,
  "Cipher Pol": `<g><path d="M-8 0 q8 -7 16 0 q-8 7 -16 0z" fill="none" stroke="COLOR" stroke-width="2"/><circle r="2.5" fill="COLOR"/></g>`,
  "Thriller Bark Pirates": `<path d="M-6 7 v-8 a6 6 0 0 1 12 0 v8 l-3 -3 l-3 3 l-3 -3 z" fill="COLOR"/>`,
  "Arlong Pirates": `<path d="M-8 4 l4 -7 l4 7 l4 -7 l4 7" fill="none" stroke="COLOR" stroke-width="2" stroke-linejoin="round"/>`,
  "Alabasta Kingdom": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><circle cx="0" cy="-3" r="4"/><path d="M-8 5 q4 -3 8 0 q4 3 8 0"/></g>`,
  "Ryugu Kingdom": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-8 -3 q4 -4 8 0 q4 4 8 0"/><path d="M-8 4 q4 -4 8 0 q4 4 8 0"/></g>`,
  Skypiea: `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><ellipse cx="0" cy="-5" rx="5" ry="2"/><path d="M-8 6 q4 -6 8 -2 q4 -4 8 2"/></g>`,
  "Kozuki Family": `<path d="M3 -8 a8 8 0 1 0 0 16 a6 6 0 1 1 0 -16 z" fill="COLOR"/>`,
  "Bonney Pirates": `<g fill="none" stroke="COLOR" stroke-width="2" stroke-linecap="round"><path d="M-7 -8 v5 M-3 -8 v5 M-5 -3 v11 M-8 -3 h6"/><ellipse cx="5" cy="-4" rx="3" ry="4"/><path d="M5 0 v8"/></g>`,
};

const DEFAULT_SYMBOL = `<circle r="6" fill="none" stroke="COLOR" stroke-width="2"/>`;

/**
 * What carries the symbol, and what that implies for the hair.
 *
 * `hairline` is the shape the front hair is drawn through: a straight cut for
 * the headband, which hides its own edge, and a curved fringe when nothing
 * covers the forehead. `frontHair` decides what to draw through it — the
 * headband needs a dome even for bald characters, or the band would float over
 * the background; the flag leaves a bald head bald.
 *
 * `band` is drawn under the front hair, `badge` on top of the whole portrait.
 */
const EMBLEMS = {
  headband: {
    symbolColor: "#334155",
    hairline: `<rect x="0" y="0" width="256" height="84"/>`,
    frontHair: (back) => back || `<ellipse cx="128" cy="100" rx="55" ry="53"/>`,
    band: (symbol) => `
      <rect x="70" y="80" width="116" height="22" rx="5" fill="#20232b"/>
      <rect x="98" y="76" width="60" height="30" rx="5" fill="#cfd6e0" stroke="#9aa3b2" stroke-width="2"/>
      <g transform="translate(128 91)">${symbol}</g>`,
    badge: () => "",
  },
  flag: {
    symbolColor: "#f1f5f9",
    hairline: `<path d="M52 0 H204 V72 q-38 28 -76 28 q-38 0 -76 -28 z"/>`,
    frontHair: (back) => back,
    band: () => "",
    // The rim is light and the pole mid-grey so the flag still reads against a
    // near-black accent colour as well as a bright one.
    badge: (symbol) => `
      <path d="M24 12 V132" stroke="#98a1b3" stroke-width="5" stroke-linecap="round"/>
      <circle cx="24" cy="10" r="4" fill="#98a1b3"/>
      <path d="M27 10 H92 q-8 12 0 24 q8 12 0 24 H27 z" fill="#12161f" stroke="#c7ceda" stroke-width="2" stroke-linejoin="round"/>
      <g transform="translate(59 34) scale(1.7)">${symbol}</g>`,
  },
};

function spikeStar() {
  const points = [];
  const steps = 13;
  for (let i = 0; i <= steps; i += 1) {
    const angle = Math.PI + (Math.PI * i) / steps;
    const radius = i % 2 === 0 ? 76 : 52;
    const x = 128 + Math.cos(angle) * radius;
    const y = 102 + Math.sin(angle) * radius * 0.95;
    points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  points.push("184,120", "72,120");
  return `<polygon points="${points.join(" ")}"/>`;
}

function hairBack(style) {
  switch (style) {
    case "long":
      return `<ellipse cx="128" cy="120" rx="66" ry="78"/>`;
    case "bob":
      return `<ellipse cx="128" cy="112" rx="61" ry="66"/>`;
    case "ponytail":
      return `<ellipse cx="128" cy="100" rx="57" ry="57"/><path d="M150 62 q56 12 58 84 q-4 30 -20 24 q10 -66 -42 -92z"/>`;
    case "bun":
      return `<ellipse cx="128" cy="100" rx="57" ry="57"/><circle cx="92" cy="40" r="18"/><circle cx="164" cy="40" r="18"/>`;
    case "spiky":
      return `${spikeStar()}<ellipse cx="128" cy="102" rx="57" ry="55"/>`;
    case "afro":
      return `<circle cx="128" cy="94" r="74"/>`;
    case "bald":
      return "";
    default:
      return `<ellipse cx="128" cy="100" rx="55" ry="53"/>`;
  }
}

function portrait(character, { symbolKey, emblem }) {
  const hair = HAIR_COLORS[character.hairColor] ?? "#4b5563";
  const eye = character.eyeColor ?? "#1f2937";
  const accent = character.accent ?? "#334155";
  const symbol = (SYMBOLS[character[symbolKey]] ?? DEFAULT_SYMBOL).replaceAll(
    "COLOR",
    emblem.symbolColor,
  );
  const back = hairBack(character.hairStyle);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" role="img" aria-label="${character.name}">
  <defs>
    <radialGradient id="bg" cx="50%" cy="30%" r="80%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.95"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0.45"/>
    </radialGradient>
    <clipPath id="hairline">${emblem.hairline}</clipPath>
    <clipPath id="frame"><rect x="0" y="0" width="256" height="256" rx="20"/></clipPath>
  </defs>
  <g clip-path="url(#frame)">
    <rect width="256" height="256" fill="url(#bg)"/>
    <circle cx="128" cy="132" r="96" fill="#0b1020" opacity="0.12"/>

    <g fill="${hair}">${back}</g>

    <path d="M34 256 q10 -58 62 -72 h64 q52 14 62 72 z" fill="${accent}"/>
    <path d="M112 152 h32 v44 h-32 z" fill="${SKIN_SHADE}"/>
    <ellipse cx="128" cy="118" rx="50" ry="58" fill="${SKIN}"/>
    <ellipse cx="79" cy="124" rx="8" ry="11" fill="${SKIN}"/>
    <ellipse cx="177" cy="124" rx="8" ry="11" fill="${SKIN}"/>

    <g>
      <ellipse cx="106" cy="126" rx="14" ry="9.5" fill="#fdfdfd"/>
      <ellipse cx="150" cy="126" rx="14" ry="9.5" fill="#fdfdfd"/>
      <circle cx="106" cy="126" r="6.5" fill="${eye}"/>
      <circle cx="150" cy="126" r="6.5" fill="${eye}"/>
      <circle cx="106" cy="126" r="2.8" fill="#101014"/>
      <circle cx="150" cy="126" r="2.8" fill="#101014"/>
      <path d="M92 114 q14 -7 28 -2" fill="none" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>
      <path d="M164 114 q-14 -7 -28 -2" fill="none" stroke="${hair}" stroke-width="4" stroke-linecap="round"/>
    </g>
    <path d="M116 154 q12 9 24 0" fill="none" stroke="${SKIN_SHADE}" stroke-width="3.5" stroke-linecap="round"/>

    <g>${emblem.band(symbol)}</g>

    <g fill="${hair}" clip-path="url(#hairline)">${emblem.frontHair(back)}</g>
    <g>${emblem.badge(symbol)}</g>
  </g>
</svg>
`;
}

const characters = JSON.parse(
  await fs.readFile(path.join(dataDir, "characters.json"), "utf8"),
);
const config = JSON.parse(
  await fs.readFile(path.join(dataDir, "config.json"), "utf8"),
);
const symbolKey = config.portraits?.symbolKey ?? "village";
const emblemName = config.portraits?.emblem ?? "headband";
const emblem = EMBLEMS[emblemName];
if (!emblem) {
  throw new Error(
    `Unknown portraits.emblem "${emblemName}" — expected ${Object.keys(EMBLEMS).join(" or ")}`,
  );
}
await fs.mkdir(outDir, { recursive: true });

let written = 0;
for (const character of characters) {
  const file = path.basename(String(character.image ?? `${character.id}.svg`));
  if (!file.endsWith(".svg")) continue; // real artwork: leave it alone
  await fs.writeFile(
    path.join(outDir, file),
    portrait(character, { symbolKey, emblem }),
    "utf8",
  );
  written += 1;
}

console.log(`Generated ${written} portraits in public/images/${datasetId}/`);
