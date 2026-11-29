import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Where an image from a universe's JSON actually lives. Local paths
 * (`/images/naruto/x.webp`) sit under the app's base URL; portraits hot-linked
 * from the wikis are absolute and must be left alone, or a deploy under a
 * sub-path would glue the base in front of `https://`.
 */
export function assetUrl(src: string): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(src)) return src;
  return `${import.meta.env.BASE_URL.replace(/\/$/, "")}${src}`;
}
