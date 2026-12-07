import type { ReactNode } from "react";
import Image from "next/image";
import { container } from "./styles";
import { Diamond } from "./Diamond";

/**
 * Optional full-bleed photo behind the header. The photos are the old site's bright
 * "white desk" shots; a white scrim on the text side (the start edge: right in RTL, left in LTR)
 * keeps the title readable, so pick a photo whose subject sits on the left. In LTR the photo is
 * mirrored so its subject lands on the right, away from the text (the photos have no lettering).
 */
export type PageHeaderImage = {
  src: string;
  /** CSS object-position for the photo, e.g. "left 30%". Defaults to "center". */
  position?: string;
};

/** Top-of-page intro band shared by inner pages. */
export function PageHeader({
  eyebrow,
  title,
  lead,
  image,
  children,
}: {
  /** Text, or one inline element (e.g. with a `lang` span); it is a single flex item next to the diamond. */
  eyebrow?: ReactNode;
  title: string;
  lead?: ReactNode;
  image?: PageHeaderImage;
  children?: ReactNode;
}) {
  return (
    <header className={`relative overflow-hidden border-b border-line ${image ? "bg-white" : "bg-surface-2/60"}`}>
      {image ? (
        <>
          <Image
            src={image.src}
            alt=""
            fill
            preload
            sizes="100vw"
            className="motion-settle object-cover ltr:-scale-x-100"
            style={{ objectPosition: image.position ?? "center" }}
          />
          {/* Scrim: solid white behind the text (the start side), fading out toward the photo's subject. */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-white/80 md:bg-transparent md:bg-linear-to-l md:from-white md:from-35% md:via-white/80 md:via-55% md:to-white/0 ltr:md:bg-linear-to-r"
          />
        </>
      ) : (
        <>
          <div className="motif-lattice absolute inset-0 opacity-[0.18]" aria-hidden="true" />
          <Diamond className="pointer-events-none absolute -end-10 -top-12 size-56 text-brand opacity-[0.07]" />
        </>
      )}
      <div className={`${container} motion-enter relative ${image ? "py-14 sm:py-20 lg:py-24" : "py-12 sm:py-16"}`}>
        {children}
        {eyebrow && (
          <p className="mb-3 flex items-center gap-2 text-sm font-bold text-brand-strong">
            <Diamond className="size-3.5 text-brand" />
            {eyebrow}
          </p>
        )}
        <h1 className="max-w-3xl text-3xl font-black leading-tight tracking-tight text-ink sm:text-4xl lg:text-5xl">
          {title}
        </h1>
        {lead && <div className="mt-5 max-w-2xl text-base leading-8 text-ink-2 sm:text-lg sm:leading-9">{lead}</div>}
      </div>
    </header>
  );
}
