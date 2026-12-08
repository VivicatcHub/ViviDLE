import type * as React from "react";
import {
  Aperture,
  BookOpen,
  Brain,
  Compass,
  Contrast,
  Crown,
  Droplet,
  Egg,
  Eye,
  Feather,
  Fingerprint,
  Flame,
  Focus,
  Gem,
  Ghost,
  Grid3x3,
  Image,
  Languages,
  Leaf,
  MessageSquareQuote,
  Moon,
  Orbit,
  PawPrint,
  Quote,
  ScanEye,
  Scroll,
  Shield,
  Skull,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Sword,
  Swords,
  Telescope,
  Type,
  WandSparkles,
  Wind,
  Zap,
  ZoomIn,
} from "lucide-react";

/**
 * The icons a game's `icon` can name, in lucide's kebab case. Kept to a list
 * rather than all of lucide so the bundle only carries these; add one here to
 * offer it to every universe.
 */
export const GAME_ICONS: Record<string, React.ElementType> = {
  aperture: Aperture,
  "book-open": BookOpen,
  brain: Brain,
  compass: Compass,
  contrast: Contrast,
  crown: Crown,
  droplet: Droplet,
  egg: Egg,
  eye: Eye,
  feather: Feather,
  fingerprint: Fingerprint,
  flame: Flame,
  focus: Focus,
  gem: Gem,
  ghost: Ghost,
  "grid-3x3": Grid3x3,
  image: Image,
  languages: Languages,
  leaf: Leaf,
  "message-square-quote": MessageSquareQuote,
  moon: Moon,
  orbit: Orbit,
  "paw-print": PawPrint,
  quote: Quote,
  "scan-eye": ScanEye,
  scroll: Scroll,
  shield: Shield,
  skull: Skull,
  snowflake: Snowflake,
  sparkles: Sparkles,
  star: Star,
  sun: Sun,
  sword: Sword,
  swords: Swords,
  telescope: Telescope,
  type: Type,
  "wand-sparkles": WandSparkles,
  wind: Wind,
  zap: Zap,
  "zoom-in": ZoomIn,
};

/** A game's icon by name; an unknown name falls back to a sparkle. */
export function GameIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = GAME_ICONS[name] ?? Sparkles;
  return <Icon className={className} aria-hidden />;
}
