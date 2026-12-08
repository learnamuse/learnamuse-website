import Image from "next/image";
import type { TeacherView } from "@/lib/content";

/**
 * Monogram colour pairs (background / letter), all AA or better for large text:
 * brand-ink on brand, ink on secondary, brand-strong on brand-soft, ink on secondary-soft.
 * The lattice texture on top is tinted per pair so it stays a whisper, never noise.
 */
const PAIRS = [
  { bg: "bg-brand", fg: "text-brand-ink", lattice: "var(--brand-ink)", latticeOpacity: 0.14 },
  { bg: "bg-secondary", fg: "text-ink", lattice: "#ffffff", latticeOpacity: 0.3 },
  { bg: "bg-brand-soft", fg: "text-brand-strong", lattice: "var(--brand)", latticeOpacity: 0.45 },
  { bg: "bg-secondary-soft", fg: "text-ink", lattice: "var(--secondary)", latticeOpacity: 0.35 },
] as const;

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

/** First letter of the first two words; a single letter for Persian (letters would join). */
export function monogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (/[؀-ۿ]/.test(name)) return words[0]?.charAt(0) ?? "";
  return words
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join("");
}

/**
 * A teacher's portrait (round, cover-cropped) or, without a photo, a monogram avatar whose colour
 * pair is picked from the slug, so a teacher keeps the same colours everywhere.
 * The monogram is decorative (the name is always printed next to it).
 */
export function TeacherAvatar({
  teacher,
  alt,
  sizes,
  className = "size-20",
  letterClass = "text-3xl",
  preload = false,
}: {
  teacher: Pick<TeacherView, "slug" | "name" | "photo">;
  /** Alt text for the photo (dictionary teachers.portraitAlt). */
  alt: string;
  sizes: string;
  className?: string;
  letterClass?: string;
  preload?: boolean;
}) {
  if (teacher.photo) {
    return (
      <span className={`relative block overflow-hidden rounded-full bg-surface-2 ${className}`}>
        <Image src={teacher.photo} alt={alt} fill sizes={sizes} preload={preload} className="object-cover" />
      </span>
    );
  }
  const pair = PAIRS[hash(teacher.slug) % PAIRS.length];
  return (
    <span aria-hidden="true" className={`relative flex items-center justify-center overflow-hidden rounded-full ${pair.bg} ${className}`}>
      <span
        className="motif-lattice absolute inset-0"
        style={{ backgroundColor: pair.lattice, opacity: pair.latticeOpacity }}
      />
      <span className={`relative font-black leading-none ${pair.fg} ${letterClass}`}>{monogram(teacher.name)}</span>
    </span>
  );
}
