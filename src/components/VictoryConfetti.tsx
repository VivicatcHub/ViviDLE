import * as React from "react";

import { VICTORY_EVENT } from "@/lib/victory";

/** Pulled from the guess-feedback palette so the burst matches the universe. */
const COLORS = [
  "var(--correct)",
  "var(--partial)",
  "var(--primary)",
  "var(--ring)",
];

const PIECE_COUNT = 80;
/** Long enough to outlast the slowest piece (max delay + duration), then clear. */
const CLEAR_AFTER = 4200;

interface Piece {
  left: number;
  size: number;
  color: string;
  delay: number;
  duration: number;
  drift: string;
  rotate: string;
}

function makePieces(): Piece[] {
  return Array.from({ length: PIECE_COUNT }, () => {
    const size = 6 + Math.random() * 6;
    return {
      left: Math.random() * 100,
      size,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      delay: Math.random() * 0.5,
      duration: 2.6 + Math.random() * 1,
      drift: `${(Math.random() - 0.5) * 30}vw`,
      rotate: `${(Math.random() < 0.5 ? -1 : 1) * (360 + Math.random() * 720)}deg`,
    };
  });
}

/**
 * A one-shot confetti shower, mounted once for the whole app. It sits idle
 * until {@link VICTORY_EVENT} fires, rains a fresh batch of pieces, then clears
 * itself so no stale nodes linger. Purely decorative, so it never traps clicks.
 */
export function VictoryConfetti() {
  const [pieces, setPieces] = React.useState<Piece[]>([]);

  React.useEffect(() => {
    const onVictory = () => setPieces(makePieces());
    window.addEventListener(VICTORY_EVENT, onVictory);
    return () => window.removeEventListener(VICTORY_EVENT, onVictory);
  }, []);

  React.useEffect(() => {
    if (pieces.length === 0) return;
    const id = window.setTimeout(() => setPieces([]), CLEAR_AFTER);
    return () => window.clearTimeout(id);
  }, [pieces]);

  if (pieces.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden"
      aria-hidden
    >
      {pieces.map((piece, i) => (
        <span
          key={i}
          className="animate-confetti absolute top-0 block rounded-[1px]"
          style={
            {
              left: `${piece.left}%`,
              width: `${piece.size}px`,
              height: `${piece.size * 0.4}px`,
              background: piece.color,
              animationDelay: `${piece.delay}s`,
              "--confetti-duration": `${piece.duration}s`,
              "--confetti-drift": piece.drift,
              "--confetti-rotate": piece.rotate,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
