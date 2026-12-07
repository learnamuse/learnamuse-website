import Image from "next/image";
import { getDictionary } from "@/lib/i18n/dictionaries";
import type { Locale } from "@/lib/i18n/config";
import styles from "./bot.module.css";

/**
 * The Learnamuse mascot: a green plush bear with a headset, a vest and the brand badge.
 * Renders are from the Blender model (blender/make_bear.py, phone variant, teddy texture),
 * exported as transparent PNGs in public/images/bot/ (WebP variants are built by optimize-images).
 */
export const BEAR_POSES = {
  wave: { src: "/images/bot/bear-wave.png", width: 851, height: 1248 },
  idle: { src: "/images/bot/bear-idle.png", width: 820, height: 1248 },
  point: { src: "/images/bot/bear-point.png", width: 822, height: 1248 },
} as const;

export type BearPose = keyof typeof BEAR_POSES;

/** Alt text comes from the dictionary (bot.bear.<pose>). */
export function Bear({
  pose,
  locale,
  sizes,
  className = "",
  preload = false,
  slow = false,
  decorative = false,
}: {
  pose: BearPose;
  locale: Locale;
  /** next/image sizes hint, e.g. "(min-width: 1024px) 280px, 180px". */
  sizes: string;
  className?: string;
  preload?: boolean;
  /** Slower, offset bob so two bears on screen never move in lockstep. */
  slow?: boolean;
  /** Hide from assistive tech when the bear only repeats nearby text. */
  decorative?: boolean;
}) {
  const p = BEAR_POSES[pose];
  return (
    // Pops in once when it scrolls into view (shared reveal system); the inner div keeps bobbing.
    <div data-reveal="pop" className={className}>
      <div className="relative">
        <div className={`${styles.float} ${slow ? styles.floatSlow : ""}`}>
          <Image
            src={p.src}
            alt={decorative ? "" : getDictionary(locale).bot.bear[pose]}
            width={p.width}
            height={p.height}
            sizes={sizes}
            preload={preload}
            className="relative z-10 h-auto w-full select-none"
            draggable={false}
          />
        </div>
        {/* soft contact shadow; breathes with the bob */}
        <div
          aria-hidden="true"
          className={`${styles.shadow} ${slow ? styles.shadowSlow : ""} absolute inset-x-[14%] -bottom-1 h-[6%] rounded-[50%] bg-[radial-gradient(closest-side,rgb(43_85_16/0.35),rgb(43_85_16/0))]`}
        />
      </div>
    </div>
  );
}
