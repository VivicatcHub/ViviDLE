import * as React from "react";

import { cn } from "@/lib/utils";

/*
 * The drawn half of a universe skin (the tokens live in universes.css).
 *
 * Every universe gets the same three slots — a mark beside its name, a motif
 * behind the page and an emblem around the answer in the result panel — and
 * fills them from its own power system: Naruto with a fūinjutsu seal, One
 * Piece with a devil fruit and the black coat of armament Haki, Tower of God
 * with shinsu — a baang and its orbits — and the Tower itself, Pokémon with
 * the Poké Ball, Genshin Impact with a Vision and the star chart of a
 * constellation, Demon Slayer with a Nichirin blade, wisteria and Tanjiro's
 * haori checker, Jujutsu Kaisen with orbs of cursed energy and a domain's
 * barrier, Bleach with a crescent slash and hell butterflies. A universe
 * with no art here falls back to plain defaults, so adding one stays
 * data-only.
 */

type Point = [number, number];

const rad = (deg: number) => (deg * Math.PI) / 180;
const fmt = (n: number) => Number(n.toFixed(2));

function toPath(points: Point[]): string {
  return points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${fmt(x)} ${fmt(y)}`)
    .join(" ");
}

/** Archimedean spiral from `r0` to `r1` over `turns`, sampled every `step`°. */
function spiral(
  cx: number,
  cy: number,
  r0: number,
  r1: number,
  turns: number,
  start = 0,
  direction = 1,
  step = 5,
): Point[] {
  const count = Math.round((turns * 360) / step);
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = i / count;
    const angle = rad(start + direction * i * step);
    const r = r0 + (r1 - r0) * t;
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });
}

/* ------------------------------------------------------------------------ */
/* Naruto — the seal                                                        */
/* ------------------------------------------------------------------------ */

/** The eight trigrams, outer bar first: ☰ ☱ ☲ ☳ ☴ ☵ ☶ ☷. 1 = unbroken. */
const TRIGRAMS = [
  [1, 1, 1],
  [0, 1, 1],
  [1, 0, 1],
  [0, 0, 1],
  [1, 1, 0],
  [0, 1, 0],
  [1, 0, 0],
  [0, 0, 0],
];

/** Each trigram's bars as tangential segments around (cx, cy). */
function trigrams(cx: number, cy: number, outer: number, pitch: number) {
  return TRIGRAMS.map((bits, index) => {
    const angle = rad(-90 + index * 45);
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const half = pitch * 1.1;
    const gap = pitch * 0.3;
    return bits
      .flatMap((bit, row) => {
        const r = outer - row * pitch;
        const [x, y] = [cx + r * cos, cy + r * sin];
        const at = (s: number): Point => [x - sin * s, y + cos * s];
        const spans: [number, number][] = bit
          ? [[-half, half]]
          : [
              [-half, -gap],
              [gap, half],
            ];
        return spans.map(([a, b]) => toPath([at(a), at(b)]));
      })
      .join(" ");
  });
}

/** Ink dots between the trigrams, like the beats of a sealing formula. */
function beats(cx: number, cy: number, r: number): Point[] {
  return Array.from({ length: 8 }, (_, index): Point => {
    const angle = rad(-90 + 22.5 + index * 45);
    return [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
  });
}

const SEAL_SPIRAL = toPath(spiral(100, 100, 2, 42, 3.25, -90));
const SEAL_TRIGRAMS = trigrams(100, 100, 84, 9);
const SEAL_DOTS = beats(100, 100, 75);
const MARK_SPIRAL = toPath(spiral(100, 100, 4, 50, 2.5, -90, 1, 8));

/** The full seal, at hairline weight: the watermark behind the page. */
function NarutoSeal({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <path d={SEAL_SPIRAL} strokeWidth={3.5} strokeLinecap="round" />
      <circle cx={100} cy={100} r={54} strokeWidth={1.75} />
      <circle cx={100} cy={100} r={95} strokeWidth={1.75} />
      {SEAL_TRIGRAMS.map((d, index) => (
        <path key={index} d={d} strokeWidth={2.25} />
      ))}
      {SEAL_DOTS.map(([cx, cy], index) => (
        <circle
          key={index}
          cx={fmt(cx)}
          cy={fmt(cy)}
          r={1.3}
          fill="currentColor"
          stroke="none"
        />
      ))}
    </svg>
  );
}

function NarutoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <path d={MARK_SPIRAL} strokeWidth={16} strokeLinecap="round" />
      <circle cx={100} cy={100} r={86} strokeWidth={14} />
    </svg>
  );
}

/*
 * The emblems share one frame: a 200-unit square whose centre (100, 104)
 * holds the answer's portrait, a circle of radius 46. Both universes draw
 * around that same hole, so the moment is staged identically.
 */
const CX = 100;
const CY = 104;

const FRAME_TRIGRAMS = trigrams(CX, CY, 86, 8.5);
const FRAME_DOTS = beats(CX, CY, 77.5);

/** The seal closing over the answer: rings draw, then the trigrams land. */
function NarutoFrame({ sealed }: { sealed: boolean }) {
  const draw = sealed ? "seal-draw" : undefined;
  const mark = sealed ? "seal-mark" : undefined;
  const delay = (ms: number) =>
    sealed ? { animationDelay: `${ms}ms` } : undefined;
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <circle cx={CX} cy={CY} r={95} fill="currentColor" fillOpacity={0.08} stroke="none" />
      <circle cx={CX} cy={CY} r={53} strokeWidth={3.5} pathLength={1} className={draw} />
      <circle
        cx={CX}
        cy={CY}
        r={60}
        strokeWidth={1.5}
        pathLength={1}
        className={draw}
        style={delay(120)}
      />
      <circle
        cx={CX}
        cy={CY}
        r={95}
        strokeWidth={3}
        pathLength={1}
        className={draw}
        style={delay(260)}
      />
      {FRAME_TRIGRAMS.map((d, index) => (
        <path
          key={index}
          d={d}
          strokeWidth={4}
          className={mark}
          style={delay(380 + index * 55)}
        />
      ))}
      {FRAME_DOTS.map(([cx, cy], index) => (
        <circle
          key={index}
          cx={fmt(cx)}
          cy={fmt(cy)}
          r={2.4}
          fill="currentColor"
          stroke="none"
          className={mark}
          style={delay(410 + index * 55)}
        />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* One Piece — the devil fruit                                              */
/* ------------------------------------------------------------------------ */

/**
 * One swirl of a devil fruit's skin: a tight coil whose last quarter turn
 * hooks back in on itself, closed rather than trailing off.
 */
function curl(
  cx: number,
  cy: number,
  size: number,
  rotation: number,
  direction = 1,
): string {
  const coil = spiral(0, 0, size * 0.06, size, 2.2, 0, direction, 10);
  const last = 2.2 * 360;
  const hook: Point[] = Array.from({ length: 9 }, (_, i) => {
    const t = (i + 1) / 9;
    const angle = rad(direction * (last + t * 80));
    const r = size * (1 - 0.22 * t * t);
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
  const cos = Math.cos(rad(rotation));
  const sin = Math.sin(rad(rotation));
  return toPath(
    [...coil, ...hook].map(
      ([x, y]): Point => [cx + x * cos - y * sin, cy + x * sin + y * cos],
    ),
  );
}

const MARK_CURL = curl(100, 116, 34, 210);

/** Curls etched into the coat, in the band between portrait and rim. */
const COAT_CURLS = Array.from({ length: 7 }, (_, index) => {
  const angle = -90 + 40 + index * 45;
  const r = 74;
  return curl(
    CX + r * Math.cos(rad(angle)),
    CY + r * Math.sin(rad(angle)),
    index % 2 ? 9 : 11,
    angle * 2.3,
    index % 2 ? -1 : 1,
  );
}).join(" ");

/**
 * The fruit coated in armament Haki: a black, glossy body around the answer,
 * its swirls etched in the universe's blue. The gloss is painted, so it stays
 * after the sweep and under reduced motion.
 */
function DevilFruitFrame({ coated }: { coated: boolean }) {
  const id = React.useId();
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <defs>
        <radialGradient id={`${id}-gloss`} cx="34%" cy="26%" r="72%">
          <stop offset="0" stopColor="#fff" stopOpacity={0.38} />
          <stop offset="0.45" stopColor="#fff" stopOpacity={0.06} />
          <stop offset="1" stopColor="#fff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <path d="M100 17 C99 10 104 4 113 2" strokeWidth={5} />
      <path d={curl(115, 5, 4, 120, -1)} strokeWidth={4} />
      <circle
        cx={CX}
        cy={CY}
        r={88}
        fill={coated ? "var(--haki)" : "currentColor"}
        fillOpacity={coated ? 1 : 0.08}
        stroke="none"
        className={coated ? "seal-fill" : undefined}
        style={coated ? { animationDelay: "200ms" } : undefined}
      />
      <path
        d={COAT_CURLS}
        strokeWidth={3.2}
        pathLength={1}
        className={coated ? "seal-draw" : undefined}
        style={coated ? { animationDelay: "380ms" } : undefined}
      />
      <circle cx={CX} cy={CY} r={88} strokeWidth={3} />
      {coated && (
        <>
          <circle cx={CX} cy={CY} r={88} fill={`url(#${id}-gloss)`} stroke="none" />
          <path
            d="M38 66 A72 72 0 0 1 92 30"
            stroke="#fff"
            strokeOpacity={0.55}
            strokeWidth={4}
          />
          <circle
            cx={CX}
            cy={CY}
            r={86.5}
            stroke="#fff"
            strokeOpacity={0.16}
            strokeWidth={1.5}
          />
        </>
      )}
      <circle cx={CX} cy={CY} r={50} strokeWidth={3} />
    </svg>
  );
}

function DevilFruitMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M100 38 C98 26 106 16 120 12" strokeWidth={14} />
      <circle cx={100} cy={116} r={74} strokeWidth={14} />
      <path d={MARK_CURL} strokeWidth={14} />
    </svg>
  );
}

/*
 * The curl field behind the One Piece page: two composed strips hugging the
 * outer margins, densest near the surface, the content column left clear.
 * Each strip is anchored to its inner edge, so on a phone only the curls
 * nearest the screen edge peek in.
 */
type Curl = [x: number, y: number, size: number, rotation: number, dir: 1 | -1];

const RIGHT_FIELD: Curl[] = [
  [64, 150, 22, 30, 1],
  [190, 196, 14, 200, -1],
  [118, 286, 11, 110, 1],
  [256, 300, 26, 320, -1],
  [40, 392, 10, 80, -1],
  [170, 436, 17, 250, 1],
  [272, 528, 12, 140, 1],
  [88, 566, 19, 10, -1],
  [206, 684, 10, 300, 1],
  [128, 806, 13, 190, -1],
];

const LEFT_FIELD: Curl[] = [
  [262, 140, 18, 160, -1],
  [136, 212, 24, 40, 1],
  [282, 336, 11, 280, 1],
  [58, 330, 14, 120, -1],
  [176, 452, 21, 350, 1],
  [52, 526, 11, 200, 1],
  [266, 604, 15, 70, -1],
  [140, 706, 9, 220, -1],
  [226, 822, 18, 130, 1],
];

const fieldPath = (field: Curl[]) =>
  field.map(([x, y, size, rot, dir]) => curl(x, y, size, rot, dir)).join(" ");

const RIGHT_PATH = fieldPath(RIGHT_FIELD);

/** On a phone the margins vanish, so a cluster crests the top right instead. */
const CREST_PATH = fieldPath([
  [150, 70, 30, 40, 1],
  [70, 120, 18, 220, -1],
  [196, 168, 14, 300, 1],
  [112, 200, 10, 120, -1],
]);
const LEFT_PATH = fieldPath(LEFT_FIELD);

function CurlStrip({ side }: { side: "left" | "right" }) {
  return (
    <svg
      viewBox="0 0 320 900"
      preserveAspectRatio={side === "left" ? "xMaxYMin slice" : "xMinYMin slice"}
      className={`universe-backdrop__strip universe-backdrop__strip--${side}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      aria-hidden
    >
      <path d={side === "left" ? LEFT_PATH : RIGHT_PATH} />
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* Tower of God — shinsu                                                    */
/* ------------------------------------------------------------------------ */

/** A point on an ellipse centred on (cx, cy), tilted by `tilt`°. */
function onOrbit(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  tilt: number,
  angle: number,
): Point {
  const [a, t] = [rad(angle), rad(tilt)];
  const [x, y] = [rx * Math.cos(a), ry * Math.sin(a)];
  return [cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t)];
}

/** Two shinsu orbits crossing around the answer, and the baang each carries. */
const ORBITS = [
  { tilt: -28, orb: onOrbit(CX, CY, 94, 36, -28, -38) },
  { tilt: 28, orb: onOrbit(CX, CY, 94, 36, 28, 152) },
];

/** A baang — a ball of shinsu with its orbit: the header mark. */
function BaangMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <circle cx={100} cy={100} r={38} fill="currentColor" stroke="none" />
      <ellipse
        cx={100}
        cy={100}
        rx={88}
        ry={34}
        strokeWidth={14}
        transform="rotate(-28 100 100)"
      />
    </svg>
  );
}

/**
 * The shinsu closing in: two orbits draw around the answer and a baang lands
 * on each. Lost, the orbits stay, still and muted.
 */
function ShinsuFrame({ charged }: { charged: boolean }) {
  const draw = charged ? "seal-draw" : undefined;
  const mark = charged ? "seal-mark" : undefined;
  const delay = (ms: number) =>
    charged ? { animationDelay: `${ms}ms` } : undefined;
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <circle cx={CX} cy={CY} r={62} fill="currentColor" fillOpacity={0.1} stroke="none" />
      <circle cx={CX} cy={CY} r={53} strokeWidth={3.5} pathLength={1} className={draw} />
      {ORBITS.map(({ tilt, orb }, index) => (
        <React.Fragment key={tilt}>
          <ellipse
            cx={CX}
            cy={CY}
            rx={94}
            ry={36}
            strokeWidth={index ? 2 : 3}
            transform={`rotate(${tilt} ${CX} ${CY})`}
            pathLength={1}
            className={draw}
            style={delay(160 + index * 140)}
          />
          <circle
            cx={fmt(orb[0])}
            cy={fmt(orb[1])}
            r={index ? 6 : 8}
            fill="currentColor"
            stroke="none"
            className={mark}
            style={delay(520 + index * 120)}
          />
        </React.Fragment>
      ))}
    </svg>
  );
}

/** Floors of the Tower, bottom up: the band each one draws around the shaft. */
const TOWER_FLOORS = Array.from({ length: 14 }, (_, index) => {
  const y = 590 - index * 44 - index * index * 0.9;
  const half = 34 - (590 - y) * 0.045;
  return { y: fmt(y), half: fmt(Math.max(half, 6)) };
});

/** The Tower, a tapered shaft rising off the top of the page, its floors banded. */
function TowerShaft({ className }: { className?: string }) {
  const last = TOWER_FLOORS[TOWER_FLOORS.length - 1];
  return (
    <svg
      viewBox="0 0 120 600"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d={`M${60 - 34} 600 L${60 - last.half} 0 M${60 + 34} 600 L${60 + last.half} 0`} strokeWidth={2} />
      {TOWER_FLOORS.map(({ y, half }) => (
        <ellipse key={y} cx={60} cy={y} rx={half} ry={fmt(half * 0.22)} strokeWidth={1.4} />
      ))}
      {[
        [18, 470, 3],
        [104, 360, 2.2],
        [12, 250, 1.8],
        [100, 150, 2.6],
      ].map(([cx, cy, r]) => (
        <circle key={cy} cx={cx} cy={cy} r={r} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* Pokémon — the Poké Ball                                                  */
/* ------------------------------------------------------------------------ */

/**
 * A Poké Ball in outline around (cx, cy): the shell, the seam across it with
 * a gap for the button, and the button's two rings. `r` is the shell's radius.
 */
function pokeBallPaths(cx: number, cy: number, r: number) {
  const button = r * 0.3;
  return {
    seam: `M${fmt(cx - r)} ${fmt(cy)} L${fmt(cx - button)} ${fmt(cy)} M${fmt(cx + button)} ${fmt(cy)} L${fmt(cx + r)} ${fmt(cy)}`,
    button,
    core: r * 0.16,
  };
}

/** The header mark: a Poké Ball, its top half filled. */
function PokeBallMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M14 100 A86 86 0 0 1 186 100 L134 100 A34 34 0 0 0 66 100 Z" fill="currentColor" stroke="none" />
      <circle cx={100} cy={100} r={86} strokeWidth={14} />
      <path d="M14 100 L66 100 M134 100 L186 100" strokeWidth={14} />
      <circle cx={100} cy={100} r={22} strokeWidth={14} />
    </svg>
  );
}

const BALL = pokeBallPaths(100, 100, 94);

/** The Poké Ball at hairline weight: the watermark behind the page. */
function PokeBallOutline({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className={className}
      aria-hidden
    >
      <circle cx={100} cy={100} r={94} strokeWidth={2} />
      <circle cx={100} cy={100} r={86} strokeWidth={1} />
      <path d={BALL.seam} strokeWidth={2} />
      <path d="M8 92 L70 92 M130 92 L192 92" strokeWidth={1} />
      <circle cx={100} cy={100} r={fmt(BALL.button)} strokeWidth={2} />
      <circle cx={100} cy={100} r={fmt(BALL.core)} strokeWidth={1.5} />
    </svg>
  );
}

/**
 * The catch: the ball's shell closes over the answer from both sides, the
 * seam snaps across, the button lands, and three wobble stars settle on top —
 * "Gotcha!". Lost, the ball stays open, muted.
 */
function PokeBallFrame({ caught }: { caught: boolean }) {
  const draw = caught ? "seal-draw" : undefined;
  const mark = caught ? "seal-mark" : undefined;
  const delay = (ms: number) =>
    caught ? { animationDelay: `${ms}ms` } : undefined;
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <path
        d={`M${CX - 94} ${CY} A94 94 0 0 1 ${CX + 94} ${CY} Z`}
        fill="currentColor"
        fillOpacity={0.14}
        stroke="none"
      />
      <circle cx={CX} cy={CY} r={53} strokeWidth={3.5} pathLength={1} className={draw} />
      <path
        d={`M${CX - 94} ${CY} A94 94 0 0 1 ${CX + 94} ${CY}`}
        strokeWidth={3.5}
        pathLength={1}
        className={draw}
        style={delay(120)}
      />
      <path
        d={`M${CX + 94} ${CY} A94 94 0 0 1 ${CX - 94} ${CY}`}
        strokeWidth={2}
        pathLength={1}
        className={draw}
        style={delay(240)}
      />
      <path d={`M${CX - 94} ${CY} L${CX - 60} ${CY} M${CX + 60} ${CY} L${CX + 94} ${CY}`} strokeWidth={4} className={mark} style={delay(420)} />
      {[-1, 0, 1].map((step) => (
        <path
          key={step}
          d={star(CX + step * 22, 14 + Math.abs(step) * 6, step ? 5 : 7)}
          fill="currentColor"
          stroke="none"
          className={mark}
          style={delay(620 + (step + 1) * 110)}
        />
      ))}
    </svg>
  );
}

/** A four-pointed sparkle centred on (cx, cy). */
function star(cx: number, cy: number, r: number): string {
  const k = r * 0.28;
  return `M${fmt(cx)} ${fmt(cy - r)} L${fmt(cx + k)} ${fmt(cy - k)} L${fmt(cx + r)} ${fmt(cy)} L${fmt(cx + k)} ${fmt(cy + k)} L${fmt(cx)} ${fmt(cy + r)} L${fmt(cx - k)} ${fmt(cy + k)} L${fmt(cx - r)} ${fmt(cy)} L${fmt(cx - k)} ${fmt(cy - k)} Z`;
}

/* ------------------------------------------------------------------------ */
/* Genshin Impact — Visions and constellations                              */
/* ------------------------------------------------------------------------ */

/** A four-pointed star, its sides curving in, centred on (x, y). */
function sparkle(x: number, y: number, r: number): string {
  const [l, t, rr, b] = [fmt(x - r), fmt(y - r), fmt(x + r), fmt(y + r)];
  const [cx, cy] = [fmt(x), fmt(y)];
  return `M${cx} ${t} Q${cx} ${cy} ${rr} ${cy} Q${cx} ${cy} ${cx} ${b} Q${cx} ${cy} ${l} ${cy} Q${cx} ${cy} ${cx} ${t} Z`;
}

/**
 * The six constellation stars around the answer, C1 to C6: a ring of nodes,
 * joined in order, the way the constellation screen links them.
 */
const CONSTELLATION_NODES: Point[] = [-112, -58, -8, 52, 128, 178].map(
  (angle, index) => {
    const r = index % 2 ? 80 : 74;
    return [CX + r * Math.cos(rad(angle)), CY + r * Math.sin(rad(angle))];
  },
);
const CONSTELLATION_LINE = toPath(CONSTELLATION_NODES);

/** A Vision: the diamond frame and the star it holds. The header mark. */
function VisionMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M100 10 L176 100 L100 190 L24 100 Z" strokeWidth={14} />
      <path d={sparkle(100, 100, 52)} fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * The answer's constellation activating: a ring draws around the portrait,
 * the line runs from star to star, and C1 to C6 light up one after another.
 * Lost, the chart stays, unlit.
 */
function ConstellationFrame({ lit }: { lit: boolean }) {
  const draw = lit ? "seal-draw" : undefined;
  const mark = lit ? "seal-mark" : undefined;
  const delay = (ms: number) => (lit ? { animationDelay: `${ms}ms` } : undefined);
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <circle cx={CX} cy={CY} r={95} fill="currentColor" fillOpacity={0.08} stroke="none" />
      <circle cx={CX} cy={CY} r={54} strokeWidth={3.5} pathLength={1} className={draw} />
      <circle
        cx={CX}
        cy={CY}
        r={94}
        strokeWidth={1.25}
        strokeDasharray={lit ? undefined : "2 5"}
        pathLength={lit ? 1 : undefined}
        className={draw}
        style={delay(120)}
      />
      <path
        d={CONSTELLATION_LINE}
        strokeWidth={1.75}
        strokeOpacity={0.8}
        pathLength={1}
        className={draw}
        style={delay(260)}
      />
      {CONSTELLATION_NODES.map(([x, y], index) => (
        <React.Fragment key={index}>
          <circle
            cx={fmt(x)}
            cy={fmt(y)}
            r={8.5}
            fill="var(--card)"
            strokeWidth={1.5}
            className={mark}
            style={delay(420 + index * 90)}
          />
          <path
            d={sparkle(x, y, 7)}
            fill="currentColor"
            stroke="none"
            className={mark}
            style={delay(440 + index * 90)}
          />
        </React.Fragment>
      ))}
    </svg>
  );
}

/** One figure of the star chart behind the page: stars, and the lines between them. */
const SKY_STARS: [x: number, y: number, r: number][] = [
  [318, 58, 13],
  [262, 112, 9],
  [292, 196, 15],
  [206, 232, 8],
  [138, 196, 11],
  [96, 282, 7],
  [214, 330, 10],
];
const SKY_LINE = toPath(SKY_STARS.map(([x, y]): Point => [x, y]));
const SKY_DUST: Point[] = [
  [360, 150],
  [176, 74],
  [240, 270],
  [60, 220],
  [150, 360],
  [340, 290],
  [110, 120],
  [300, 380],
];

/** The star chart: a constellation, the circles of the celestial sphere, dust. */
function StarChart({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx={230} cy={200} r={178} strokeWidth={1.4} />
      <circle cx={230} cy={200} r={150} strokeWidth={0.9} strokeDasharray="3 7" />
      <path d="M52 200 A178 70 0 0 0 408 200" strokeWidth={1} />
      <path d={SKY_LINE} strokeWidth={1.6} />
      {SKY_STARS.map(([x, y, r]) => (
        <path key={`${x}-${y}`} d={sparkle(x, y, r)} fill="currentColor" stroke="none" />
      ))}
      {SKY_DUST.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={2.2} fill="currentColor" stroke="none" />
      ))}
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* Demon Slayer — Nichirin steel, wisteria and the haori checker            */
/* ------------------------------------------------------------------------ */

/** A circle as a path, so a whole cluster of them is one `<path>`. */
const dot = (x: number, y: number, r: number) =>
  `M${fmt(x - r)} ${fmt(y)}a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(2 * r)} 0a${fmt(r)} ${fmt(r)} 0 1 0 ${fmt(-2 * r)} 0`;

/** Wisteria racemes under the branch: [x, length, sway]. */
const RACEMES: [number, number, number][] = [
  [28, 300, 1],
  [76, 430, -1],
  [128, 250, 1],
  [176, 520, -1],
  [226, 340, 1],
  [272, 460, -1],
];

/** Each raceme: a stem, then blossoms shrinking towards the tip, left and right in turn. */
const WISTERIA = (() => {
  const stems: string[] = [];
  const petals: string[] = [];
  for (const [x0, length, sway] of RACEMES) {
    const levels = Math.floor(length / 17);
    const at = (t: number): Point => [x0 + sway * Math.sin(t * Math.PI) * 10, 16 + t * length];
    stems.push(toPath(Array.from({ length: 11 }, (_, i) => at((i / 10) * 0.96))));
    for (let i = 1; i <= levels; i += 1) {
      const t = i / levels;
      const [x, y] = at(t);
      const r = 2.2 + 8 * (1 - 0.75 * t);
      const side = i % 2 ? -1 : 1;
      petals.push(dot(x + side * r * 0.85, y, r));
    }
  }
  return {
    branch: "M-10 18 C60 4 120 30 190 14 S290 6 310 22",
    stems: stems.join(" "),
    petals: petals.join(" "),
  };
})();

/** Wisteria hanging from its branch: what keeps demons away. */
function WisteriaFall({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 300 600"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d={WISTERIA.branch} strokeWidth={3} />
      <path d={WISTERIA.stems} strokeWidth={1.2} />
      <path d={WISTERIA.petals} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The cord wrapped round the hilt: a lattice of diamonds. */
const HILT_WRAP = Array.from({ length: 11 }, (_, i) => {
  const y = 642 + i * 20;
  return `M32 ${y} L48 ${y + 10} M48 ${y} L32 ${y + 10}`;
}).join(" ");

/** A Nichirin katana standing point up: blade and its temper line, guard, wrapped hilt. */
function NichirinBlade({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 900"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      strokeLinecap="round"
      className={className}
      aria-hidden
    >
      <path d="M33 600 L33 92 Q33 42 38 16 Q47 48 47 96 L47 600 Z" strokeWidth={2.2} />
      <path d="M43 592 Q41 400 44 104" strokeWidth={1.2} />
      <rect x={31} y={600} width={18} height={18} rx={2} strokeWidth={2} />
      <ellipse cx={40} cy={626} rx={28} ry={7} strokeWidth={2.6} />
      <rect x={32} y={634} width={16} height={226} rx={4} strokeWidth={2} />
      <path d={HILT_WRAP} strokeWidth={1.2} />
      <rect x={30} y={860} width={20} height={12} rx={4} strokeWidth={2} />
    </svg>
  );
}

/** The header mark: a Nichirin sword across, guard and hilt. */
function NichirinMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="currentColor" className={className} aria-hidden>
      <g transform="rotate(40 100 100)">
        <path d="M91 128 L91 34 Q91 16 100 4 Q109 20 109 36 L109 128 Z" />
        <ellipse cx={100} cy={137} rx={32} ry={10} />
        <rect x={91} y={150} width={18} height={46} rx={5} />
      </g>
    </svg>
  );
}

/** One cell of the checker ring: the slice of the annulus r0..r1 between a0 and a1°. */
function ringCell(r0: number, r1: number, a0: number, a1: number): string {
  const p = (r: number, a: number) => `${fmt(CX + r * Math.cos(rad(a)))} ${fmt(CY + r * Math.sin(rad(a)))}`;
  return `M${p(r1, a0)} A${r1} ${r1} 0 0 1 ${p(r1, a1)} L${p(r0, a1)} A${r0} ${r0} 0 0 0 ${p(r0, a0)} Z`;
}

/** Tanjiro's haori checker, two rows round the answer, every other cell filled. */
const CHECKER_CELLS = 28;
const CHECKER = Array.from({ length: CHECKER_CELLS * 2 }, (_, index) => {
  const [cell, row] = [index % CHECKER_CELLS, Math.floor(index / CHECKER_CELLS)];
  if ((cell + row) % 2) return "";
  const step = 360 / CHECKER_CELLS;
  return ringCell(row ? 64 : 58, row ? 70 : 64, cell * step - 90, (cell + 1) * step - 90);
})
  .filter(Boolean)
  .join(" ");

/** A blade's sweep round the frame, as a path a stroke can draw. */
function sweep(r: number, from: number, to: number): string {
  const p = (a: number) => `${fmt(CX + r * Math.cos(rad(a)))} ${fmt(CY + r * Math.sin(rad(a)))}`;
  return `M${p(from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
}

/**
 * Won, a blade sweeps round the answer and the haori checker fills in around
 * the portrait. Lost, the frame stays, still and muted.
 */
function HaoriFrame({ cut }: { cut: boolean }) {
  const draw = cut ? "seal-draw" : undefined;
  const fill = cut ? "seal-fill" : undefined;
  const delay = (ms: number) => (cut ? { animationDelay: `${ms}ms` } : undefined);
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className="absolute inset-0 size-full" aria-hidden>
      <circle cx={CX} cy={CY} r={58} strokeWidth={1.5} pathLength={1} className={draw} />
      <circle cx={CX} cy={CY} r={70} strokeWidth={1.5} pathLength={1} className={draw} style={delay(80)} />
      <path d={CHECKER} fill="currentColor" stroke="none" className={fill} style={delay(420)} />
      <path d={sweep(84, 150, 330)} strokeWidth={3.5} strokeLinecap="round" pathLength={1} className={draw} style={delay(160)} />
      <path d={sweep(90, 340, 420)} strokeWidth={2} strokeLinecap="round" pathLength={1} className={draw} style={delay(300)} />
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* Jujutsu Kaisen — cursed energy and the barrier of a domain                */
/* ------------------------------------------------------------------------ */

/** A point on the circle of radius r round (cx, cy), at `angle`°. */
const polar = (cx: number, cy: number, r: number, angle: number): Point => [
  cx + r * Math.cos(rad(angle)),
  cy + r * Math.sin(rad(angle)),
];

/** Short strokes across a ring, from r0 to r1, `count` of them. */
function ticks(cx: number, cy: number, r0: number, r1: number, count: number, from = -90): string {
  return Array.from({ length: count }, (_, i) => {
    const angle = from + (i * 360) / count;
    return toPath([polar(cx, cy, r0, angle), polar(cx, cy, r1, angle)]);
  }).join(" ");
}

/** An almond eye on (cx, cy): its two lids, `w` wide and `h` open. */
function eyeLids(cx: number, cy: number, w: number, h: number): string {
  const [l, r] = [fmt(cx - w / 2), fmt(cx + w / 2)];
  return `M${l} ${fmt(cy)} Q${fmt(cx)} ${fmt(cy - h)} ${r} ${fmt(cy)} Q${fmt(cx)} ${fmt(cy + h)} ${l} ${fmt(cy)} Z`;
}

/** Talisman strips hanging from the barrier's rim: [angle on the rim, length]. */
const TALISMANS: [number, number][] = [
  [104, 74],
  [122, 52],
  [140, 66],
];

/**
 * A domain's barrier behind the page: the rim and its ticks, the closed
 * circle inside, an eye open at its centre, paper talismans hanging off.
 */
function DomainBarrier({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <circle cx={200} cy={200} r={186} strokeWidth={2.4} />
      <circle cx={200} cy={200} r={168} strokeWidth={1.2} />
      <path d={ticks(200, 200, 170, 184, 72)} strokeWidth={1.4} />
      <circle cx={200} cy={200} r={118} strokeWidth={1} strokeDasharray="2 9" />
      <path d={eyeLids(200, 200, 150, 62)} strokeWidth={2.6} />
      <circle cx={200} cy={200} r={26} strokeWidth={2.2} />
      <circle cx={200} cy={200} r={11} fill="currentColor" stroke="none" />
      {TALISMANS.map(([angle, length]) => {
        const [x, y] = polar(200, 200, 186, angle);
        return (
          <g key={angle} transform={`translate(${fmt(x)} ${fmt(y)}) rotate(${angle - 90})`}>
            <rect x={-9} y={0} width={18} height={length} rx={1.5} strokeWidth={1.6} />
            <path d={`M-4 10 L4 10 M0 16 L0 ${length - 12}`} strokeWidth={1.2} />
          </g>
        );
      })}
    </svg>
  );
}

/** The header mark: two orbs of cursed energy meeting, their overlap solid. */
function CursedOrbsMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className={className} aria-hidden>
      <circle cx={72} cy={100} r={56} strokeWidth={14} />
      <circle cx={128} cy={100} r={56} strokeWidth={14} />
      <path d="M100 53.1 A56 56 0 0 1 100 146.9 A56 56 0 0 1 100 53.1 Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The ticks of the frame's barrier, between its two rims. */
const BARRIER_TICKS = ticks(CX, CY, 61, 69, 40);

/**
 * Won, a domain closes over the answer: its two rims draw, the barrier's
 * ticks fill in, and two orbs of cursed energy settle on the rim. Lost, the
 * barrier stands, open and muted.
 */
function DomainFrame({ closed }: { closed: boolean }) {
  const draw = closed ? "seal-draw" : undefined;
  const mark = closed ? "seal-mark" : undefined;
  const fill = closed ? "seal-fill" : undefined;
  const delay = (ms: number) => (closed ? { animationDelay: `${ms}ms` } : undefined);
  const [red, blue] = [polar(CX, CY, 84, -135), polar(CX, CY, 84, -45)];
  return (
    <svg
      viewBox="0 0 200 200"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      className="absolute inset-0 size-full"
      aria-hidden
    >
      <circle cx={CX} cy={CY} r={57} strokeWidth={2} pathLength={1} className={draw} />
      <circle cx={CX} cy={CY} r={73} strokeWidth={2} pathLength={1} className={draw} style={delay(100)} />
      <path d={BARRIER_TICKS} strokeWidth={1.6} className={fill} style={delay(380)} />
      <circle cx={CX} cy={CY} r={88} strokeWidth={1} strokeDasharray="1 6" className={fill} style={delay(260)} />
      <circle cx={fmt(red[0])} cy={fmt(red[1])} r={8} fill="currentColor" stroke="none" className={mark} style={delay(520)} />
      <circle cx={fmt(blue[0])} cy={fmt(blue[1])} r={8} strokeWidth={2.5} className={mark} style={delay(620)} />
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* Bleach — a Shinigami's crescent slash and hell butterflies               */
/* ------------------------------------------------------------------------ */

/**
 * A crescent slash: the lit edge of a sword's arc, as one closed shape. The
 * outer arc of radius `r` from `from` to `to`°, the inner one `thick` in at
 * the middle and meeting it at both tips.
 */
function crescent(cx: number, cy: number, r: number, from: number, to: number, thick: number): string {
  const [ax, ay] = polar(cx, cy, r, from);
  const [bx, by] = polar(cx, cy, r, to);
  const mid = (from + to) / 2;
  const [mx, my] = polar(cx, cy, r - thick, mid);
  // The inner edge: a quadratic through the middle point, back to the start.
  const [qx, qy] = [2 * mx - (ax + bx) / 2, 2 * my - (ay + by) / 2];
  return `M${fmt(ax)} ${fmt(ay)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${fmt(bx)} ${fmt(by)} Q${fmt(qx)} ${fmt(qy)} ${fmt(ax)} ${fmt(ay)} Z`;
}

/** A hell butterfly at (x, y), `s` across, turned `turn`°: four wings and a body. */
function butterfly(x: number, y: number, s: number, turn: number): string {
  const k = s / 20;
  const wing = (dx: number) =>
    `M0 0 C${dx * 4} -14 ${dx * 14} -16 ${dx * 10} -3 C${dx * 9} 0 ${dx * 4} 1 0 0 Z ` +
    `M0 1 C${dx * 3} 4 ${dx * 9} 10 ${dx * 6} 12 C${dx * 3} 13 ${dx * 1} 6 0 1 Z`;
  const local = `${wing(1)} ${wing(-1)} M-0.6 -3 L0.6 -3 L0.6 9 L-0.6 9 Z`;
  // Scale and turn every coordinate of the local drawing.
  const cos = Math.cos(rad(turn));
  const sin = Math.sin(rad(turn));
  return local.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, px: string, py: string) => {
    const [u, v] = [Number(px) * k, Number(py) * k];
    return `${fmt(x + u * cos - v * sin)} ${fmt(y + u * sin + v * cos)}`;
  });
}

const BUTTERFLIES = [
  butterfly(250, 120, 46, -18),
  butterfly(318, 214, 30, 14),
  butterfly(210, 262, 22, -32),
  butterfly(344, 86, 18, 22),
].join(" ");

/** Behind the page: a great crescent slash across the sky, hell butterflies drifting off it. */
function GetsugaSky({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 400 400"
      fill="none"
      stroke="currentColor"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d={crescent(130, 250, 210, -118, -10, 46)} fill="currentColor" stroke="none" />
      <path d={crescent(130, 250, 236, -110, -18, 10)} strokeWidth={1.6} />
      <path d={BUTTERFLIES} fill="currentColor" stroke="none" />
    </svg>
  );
}

/** The header mark: a crescent slash. */
function CrescentMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" fill="currentColor" className={className} aria-hidden>
      <path d={crescent(76, 132, 118, -100, 2, 44)} />
    </svg>
  );
}

/** Diamonds round the frame, like the trim of a captain's haori. */
const HAORI_TRIM = Array.from({ length: 16 }, (_, i) => {
  const [x, y] = polar(CX, CY, 66, -90 + i * 22.5);
  return `M${fmt(x)} ${fmt(y - 4.5)} L${fmt(x + 3.2)} ${fmt(y)} L${fmt(x)} ${fmt(y + 4.5)} L${fmt(x - 3.2)} ${fmt(y)} Z`;
}).join(" ");

/**
 * Won, a crescent slash sweeps round the answer, the haori's diamonds fill in
 * and a hell butterfly alights. Lost, the frame stays, still and muted.
 */
function GetsugaFrame({ released }: { released: boolean }) {
  const draw = released ? "seal-draw" : undefined;
  const mark = released ? "seal-mark" : undefined;
  const fill = released ? "seal-fill" : undefined;
  const delay = (ms: number) => (released ? { animationDelay: `${ms}ms` } : undefined);
  return (
    <svg viewBox="0 0 200 200" fill="none" stroke="currentColor" className="absolute inset-0 size-full" aria-hidden>
      <circle cx={CX} cy={CY} r={57} strokeWidth={2} pathLength={1} className={draw} />
      <path d={HAORI_TRIM} fill="currentColor" stroke="none" className={fill} style={delay(360)} />
      <path d={crescent(CX, CY, 92, 150, 300, 14)} fill="currentColor" stroke="none" className={fill} style={delay(140)} />
      <path d={butterfly(152, 40, 30, 16)} fill="currentColor" stroke="none" className={mark} style={delay(620)} />
    </svg>
  );
}

/* ------------------------------------------------------------------------ */
/* The three slots                                                          */
/* ------------------------------------------------------------------------ */

/** The universe's sigil, beside its name in the header. */
export function UniverseMark({
  universe,
  className,
}: {
  universe: string | undefined;
  className?: string;
}) {
  if (universe === "naruto") return <NarutoMark className={className} />;
  if (universe === "onepiece") return <DevilFruitMark className={className} />;
  if (universe === "towerofgod") return <BaangMark className={className} />;
  if (universe === "pokemon") return <PokeBallMark className={className} />;
  if (universe === "genshin") return <VisionMark className={className} />;
  if (universe === "demonslayer") return <NichirinMark className={className} />;
  if (universe === "jujutsukaisen") return <CursedOrbsMark className={className} />;
  if (universe === "bleach") return <CrescentMark className={className} />;
  return (
    <span
      aria-hidden
      className={cn("rounded-full bg-current", className, "scale-75")}
    />
  );
}

/** What the universe draws behind the page, in `--motif`. */
/** Desktop only: a full-screen glow is too much for a phone to paint. */
const NEON_MEDIA =
  "(pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)";
/** First glow after 1–2 min, then one every 2–4 min, each lasting 4 s. */
const NEON_FIRST: [number, number] = [60_000, 120_000];
const NEON_EVERY: [number, number] = [120_000, 240_000];
const NEON_LENGTH = 4_000;

const between = ([low, high]: [number, number]) =>
  low + Math.random() * (high - low);

/** The key that lights it on demand, between two pulses: N for neon. */
const NEON_KEY = "n";

/** Typing a name in the search box must not set the page alight. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/**
 * Now and then the drawing behind the page lights up like a neon tube or a
 * lightsaber blade, in the universe's colour — rare enough to surprise, often
 * enough to be seen two or three times over a day's puzzles. Pressing N lights
 * it at once, on any screen with a keyboard; the next pulse then comes a full
 * interval later.
 */
function useNeonPulse(): boolean {
  const [lit, setLit] = React.useState(false);
  React.useEffect(() => {
    const media = window.matchMedia?.(NEON_MEDIA);
    if (!media) return;
    let timer = 0;
    let frame = 0;
    const strike = () => {
      setLit(true);
      timer = window.setTimeout(() => {
        setLit(false);
        schedule(NEON_EVERY);
      }, NEON_LENGTH);
    };
    const schedule = (range: [number, number]) => {
      timer = window.setTimeout(() => {
        // Nobody to see it in a background tab: wait for the next one.
        if (media.matches && !document.hidden) strike();
        else schedule(NEON_EVERY);
      }, between(range));
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== NEON_KEY) return;
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target)) return;
      // Asked for, so the screen size does not matter; reduced motion still does.
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      // Already lit: put the tube out for a frame so the flicker strikes again.
      setLit(false);
      frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(strike);
      });
    };
    schedule(NEON_FIRST);
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
  return lit;
}

export function UniverseBackdrop({
  universe,
}: {
  universe: string | undefined;
}) {
  const lit = useNeonPulse();
  const layer = cn("universe-backdrop", lit && "universe-backdrop--neon");
  if (universe === "naruto") {
    return (
      <div className={layer} aria-hidden>
        <NarutoSeal className="universe-backdrop__seal" />
      </div>
    );
  }
  if (universe === "onepiece") {
    return (
      <div className={cn(layer, "universe-backdrop--surface")} aria-hidden>
        <CurlStrip side="left" />
        <CurlStrip side="right" />
        <svg
          viewBox="0 0 240 240"
          className="universe-backdrop__crest"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
        >
          <path d={CREST_PATH} />
        </svg>
      </div>
    );
  }
  if (universe === "towerofgod") {
    return (
      <div className={layer} aria-hidden>
        <TowerShaft className="universe-backdrop__tower" />
      </div>
    );
  }
  if (universe === "pokemon") {
    return (
      <div className={layer} aria-hidden>
        <PokeBallOutline className="universe-backdrop__ball" />
      </div>
    );
  }
  if (universe === "genshin") {
    return (
      <div className={layer} aria-hidden>
        <StarChart className="universe-backdrop__sky" />
      </div>
    );
  }
  if (universe === "demonslayer") {
    return (
      <div className={layer} aria-hidden>
        <WisteriaFall className="universe-backdrop__wisteria" />
        <NichirinBlade className="universe-backdrop__blade" />
      </div>
    );
  }
  if (universe === "jujutsukaisen") {
    return (
      <div className={layer} aria-hidden>
        <DomainBarrier className="universe-backdrop__domain" />
      </div>
    );
  }
  if (universe === "bleach") {
    return (
      <div className={layer} aria-hidden>
        <GetsugaSky className="universe-backdrop__getsuga" />
      </div>
    );
  }
  return null;
}

/**
 * The signature move: the emblem around the answer in the result panel.
 *
 * Won, the universe's power closes over the portrait — Naruto's seal draws
 * its rings and trigrams around it; the devil fruit is coated in glossy
 * armament Haki. Lost, the same frame stays inert and muted. One slot, one
 * size, one timing in every universe, so the moment reads the same anywhere.
 */
export function UniverseSeal({
  universe,
  won,
  children,
}: {
  universe: string | undefined;
  won: boolean;
  /** The answer's portrait, cropped to the emblem's centre. */
  children: React.ReactNode;
}) {
  const frame =
    universe === "naruto" ? (
      <NarutoFrame sealed={won} />
    ) : universe === "onepiece" ? (
      <DevilFruitFrame coated={won} />
    ) : universe === "towerofgod" ? (
      <ShinsuFrame charged={won} />
    ) : universe === "pokemon" ? (
      <PokeBallFrame caught={won} />
    ) : universe === "genshin" ? (
      <ConstellationFrame lit={won} />
    ) : universe === "demonslayer" ? (
      <HaoriFrame cut={won} />
    ) : universe === "jujutsukaisen" ? (
      <DomainFrame closed={won} />
    ) : universe === "bleach" ? (
      <GetsugaFrame released={won} />
    ) : (
      <svg viewBox="0 0 200 200" className="absolute inset-0 size-full" aria-hidden>
        <circle cx={CX} cy={CY} r={60} fill="none" stroke="currentColor" strokeWidth={4} />
      </svg>
    );

  const skinned =
    universe === "naruto" ||
    universe === "onepiece" ||
    universe === "towerofgod" ||
    universe === "pokemon" ||
    universe === "genshin" ||
    universe === "demonslayer" ||
    universe === "jujutsukaisen" ||
    universe === "bleach";
  return (
    <div
      className={cn(
        "relative size-28 shrink-0 sm:size-34",
        !won && "text-muted-foreground",
        won && (skinned ? "text-primary" : "text-correct"),
      )}
    >
      {frame}
      <div className="absolute top-[52%] left-1/2 size-[46%] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full">
        {children}
      </div>
      {universe === "onepiece" && won && (
        <span className="haki-sheen" aria-hidden />
      )}
    </div>
  );
}

/**
 * The page's motif at the size of a card, for the universe picker: the seal
 * half off the corner, a crest of curls, the Tower rising out of the frame.
 * In `currentColor`. A universe with no art draws nothing; its card keeps the
 * plain glow.
 */
export function UniverseMotif({
  universe,
  className,
}: {
  universe: string | undefined;
  className?: string;
}) {
  if (universe === "naruto") {
    return (
      <NarutoSeal
        className={cn(
          "absolute -top-[38%] -right-[14%] h-[150%] w-auto",
          className,
        )}
      />
    );
  }
  if (universe === "onepiece") {
    return (
      <svg
        viewBox="0 0 240 240"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        className={cn(
          "absolute -top-[22%] -right-[10%] h-[140%] w-auto",
          className,
        )}
        aria-hidden
      >
        <path d={CREST_PATH} />
      </svg>
    );
  }
  if (universe === "towerofgod") {
    return (
      <TowerShaft
        className={cn(
          "absolute right-[9%] -bottom-[6%] h-[150%] w-auto",
          className,
        )}
      />
    );
  }
  if (universe === "pokemon") {
    return (
      <PokeBallOutline
        className={cn(
          "absolute -right-[16%] -bottom-[46%] h-[150%] w-auto rotate-[-18deg]",
          className,
        )}
      />
    );
  }
  if (universe === "genshin") {
    return (
      <StarChart
        className={cn(
          "absolute -top-[30%] -right-[12%] h-[160%] w-auto",
          className,
        )}
      />
    );
  }
  if (universe === "demonslayer") {
    return (
      <WisteriaFall
        className={cn("absolute -top-[4%] right-[2%] h-[150%] w-auto", className)}
      />
    );
  }
  if (universe === "jujutsukaisen") {
    return (
      <DomainBarrier
        className={cn("absolute -top-[40%] -right-[16%] h-[170%] w-auto", className)}
      />
    );
  }
  if (universe === "bleach") {
    return (
      <GetsugaSky
        className={cn("absolute -top-[30%] -right-[10%] h-[160%] w-auto", className)}
      />
    );
  }
  return null;
}
