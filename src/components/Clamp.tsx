import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/utils";

const CLAMP: Record<1 | 2 | 3, string> = {
  1: "truncate",
  2: "line-clamp-2",
  3: "line-clamp-3",
};

/** Gap between the text and its bubble, and the bubble and the screen edge. */
const GAP = 6;
const EDGE = 8;

interface ClampProps {
  children: React.ReactNode;
  /** Lines shown before the text is cut: 1 ends it with "…" on one line. */
  lines?: 1 | 2 | 3;
  className?: string;
  /**
   * `false` keeps the bubble to a mouse hover: a tap belongs to what the text
   * sits in, like a grid cell that opens its own pop-up.
   */
  tap?: boolean;
}

/**
 * Text cut to fit a fixed space, which still lets anyone read all of it.
 *
 * Only when the text actually overflows, it becomes revealable: hovering with
 * a mouse or tapping it — on a phone, or a click on a computer — opens a bubble
 * with the whole text. A tap elsewhere, a scroll or Escape closes it. Text
 * that fits stays plain, with nothing to tap.
 *
 * Not for text inside a button or link: a tap there is the button's. Let such
 * text wrap instead, or show it in full where the button leads.
 */
export function Clamp({
  children,
  lines = 1,
  className,
  tap = true,
}: ClampProps) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [cut, setCut] = React.useState(false);
  const [anchor, setAnchor] = React.useState<DOMRect | null>(null);
  const [full, setFull] = React.useState("");
  // A mouse already opened the bubble by hovering: its click must not close it.
  const pointer = React.useRef<string>("");

  React.useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const measure = () =>
      setCut(
        element.scrollWidth > element.clientWidth + 1 ||
          element.scrollHeight > element.clientHeight + 1,
      );
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [children, lines]);

  const show = () => {
    const element = ref.current;
    if (!element) return;
    setFull(element.textContent?.trim() ?? "");
    setAnchor(element.getBoundingClientRect());
  };
  const hide = () => setAnchor(null);

  React.useEffect(() => {
    if (!anchor) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) hide();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    // The bubble is pinned to where the text was: any scroll leaves it behind.
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [anchor]);

  return (
    <>
      <span
        ref={ref}
        className={cn(CLAMP[lines], cut && tap && "cursor-help", className)}
        {...(cut &&
          !tap && {
            onPointerEnter: (event: React.PointerEvent) => {
              if (event.pointerType === "mouse") show();
            },
            onPointerLeave: (event: React.PointerEvent) => {
              if (event.pointerType === "mouse") hide();
            },
          })}
        {...(cut &&
          tap && {
            role: "button",
            tabIndex: 0,
            "aria-expanded": anchor !== null,
            onPointerDown: (event: React.PointerEvent) => {
              pointer.current = event.pointerType;
            },
            onClick: () => {
              if (pointer.current === "mouse" || !anchor) show();
              else hide();
            },
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              if (anchor) hide();
              else show();
            },
            onPointerEnter: (event: React.PointerEvent) => {
              if (event.pointerType === "mouse") show();
            },
            onPointerLeave: (event: React.PointerEvent) => {
              if (event.pointerType === "mouse") hide();
            },
          })}
      >
        {children}
      </span>
      {anchor && full && <Bubble anchor={anchor} text={full} />}
    </>
  );
}

function Bubble({ anchor, text }: { anchor: DOMRect; text: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [position, setPosition] = React.useState<{
    left: number;
    top: number;
  } | null>(null);

  // Measured before paint: centred on the text, above it when there is room,
  // and never past the edge of the screen.
  React.useLayoutEffect(() => {
    const bubble = ref.current;
    if (!bubble) return;
    const { width, height } = bubble.getBoundingClientRect();
    const centre = anchor.left + anchor.width / 2;
    const left = Math.min(
      Math.max(centre - width / 2, EDGE),
      window.innerWidth - width - EDGE,
    );
    const above = anchor.top - height - GAP;
    const top = above >= EDGE ? above : anchor.bottom + GAP;
    setPosition({ left, top });
  }, [anchor, text]);

  return createPortal(
    <div
      ref={ref}
      role="tooltip"
      style={{
        left: position?.left ?? 0,
        top: position?.top ?? 0,
        visibility: position ? "visible" : "hidden",
      }}
      className="bg-popover text-popover-foreground pointer-events-none fixed z-50 max-w-[min(20rem,calc(100vw-1rem))] rounded-md border px-2.5 py-1.5 text-xs font-medium normal-case tracking-normal shadow-lg [overflow-wrap:anywhere]"
    >
      {text}
    </div>,
    document.body,
  );
}
