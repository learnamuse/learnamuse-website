import type { Metadata } from "next";
import Image from "next/image";
import Link from "@/components/ui/AppLink";
import { brandAlt, brandName, getPages, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { ogBase, pageAlternates } from "@/lib/seo";
import { absoluteUrl } from "@/lib/url";
import { container, btnPrimary, btnSecondary, eyebrow } from "@/components/ui/styles";
import { Diamond, DiamondRule } from "@/components/ui/Diamond";
import { NumberBadge } from "@/components/ui/NumberBadge";
import { ArrowForward, ShieldCheck } from "@/components/ui/icons";
import { VerifyForm } from "@/components/certificates/VerifyForm";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import { FeatureVideo } from "@/components/home/FeatureVideo";
import { phoneVariantFor } from "@/lib/video";
import { BotShowcase } from "@/components/home/BotShowcase";

export function homeMetadata(locale: Locale): Metadata {
  const site = getSite(locale);
  return {
    alternates: pageAlternates("/", locale),
    openGraph: {
      ...ogBase(locale),
      url: absoluteUrl(localizedRoute("/", locale)),
      title: brandName(locale),
      description: site.tagline,
      images: [{ url: absoluteUrl(getPages(locale).home.hero.image), width: 1920, height: 1282 }],
    },
  };
}

export function HomePage({ locale }: { locale: Locale }) {
  const site = getSite(locale);
  const t = getDictionary(locale);
  const alt = brandAlt(locale);
  const route = (r: string) => localizedRoute(r, locale);
  const { hero, features } = getPages(locale).home;

  return (
    <>
      {/* ---------------------------------------------------------------- Hero */}
      {/*
       * Full-bleed photo from the old site: notebook + pen (top left) and a plant (top right)
       * on a white desk. The objects fill the top of the frame; the copy sits on the white
       * lower area, as on learnamuse.com. On phones the frame is zoomed toward its right half
       * so the notebook spiral and the plant stay large, with the text below them.
       */}
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-white">
        <div
          aria-hidden="true"
          className="motion-parallax absolute top-0 -z-10 aspect-[1920/1282] w-[175%] overflow-hidden left-[-72%] sm:w-[130%] sm:left-[-30%] lg:inset-x-0 lg:w-full lg:-top-[3vw]"
        >
          {/* slow Ken-Burns drift (CSS only); the wrapper adds a light scroll-linked parallax where supported */}
          <Image
            src={hero.image}
            alt=""
            fill
            preload
            sizes="(min-width: 1024px) 100vw, 175vw"
            className="motion-kenburns object-cover"
          />
          {/* blend the photo's lower edge into the page white */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-linear-to-b from-white/0 to-white" />
        </div>
        {/* soft white halo behind the copy so it reads cleanly over any part of the photo; its top is
            masked out so the halo has no visible edge across the notebook and pen */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 -z-10 h-[62%] bg-[radial-gradient(ellipse_60%_70%_at_50%_60%,white_40%,rgb(255_255_255/0)_100%)] [mask-image:linear-gradient(to_bottom,transparent,#000_35%)]"
        />

        <div
          className={`${container} motion-enter flex flex-col items-center pb-6 pt-[56vw] text-center sm:pb-8 sm:pt-[36vw] lg:pb-10 lg:pt-[min(27vw,34rem)]`}
        >
          <p className={`${eyebrow} ring-1 ring-brand/20`}>
            <Diamond className="size-3.5 text-brand" />
            {site.name}
            <span aria-hidden="true" className="text-ink-3">
              ·
            </span>
            <span lang={alt.lang} dir={alt.dir} className="font-semibold">
              {alt.text}
            </span>
          </p>
          <h1
            id="hero-title"
            className="mt-5 text-4xl font-black leading-[1.25] tracking-tight text-brand-strong sm:text-5xl lg:text-6xl"
          >
            {hero.title}
          </h1>
          <DiamondRule className="mt-5" />
          <p className="mt-5 max-w-2xl text-base leading-8 text-ink-2 sm:text-lg sm:leading-9">{hero.lead}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={route("/contact-us/")} className={btnPrimary}>
              {t.common.getInTouch}
              <ArrowForward className="size-4" />
            </Link>
            <Link href={route("/certificates/")} className={btnSecondary}>
              <ShieldCheck className="size-5 text-brand-strong" />
              {t.common.verifyCertificate}
            </Link>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ Features */}
      <section aria-labelledby="features-title" className="py-16 sm:py-24">
        <div className={container}>
          <Reveal className="mx-auto max-w-2xl text-center">
            <DiamondRule />
            <h2 id="features-title" className="mt-4 text-3xl font-black text-ink sm:text-4xl">
              {t.home.featuresTitle}
            </h2>
            <p className="mt-4 leading-8 text-ink-2">{t.home.featuresLead}</p>
          </Reveal>

        </div>

        {/*
         * Apple-style stages: each idea is a large silent looping video with the copy laid over it.
         * lg+: the clip fills about two thirds of the width on alternating sides (the first clip sits
         * on the end side, opposite the copy, so the sides mirror between RTL and LTR); its edges are
         * masked into the page white (see .feature-stage-media--left/--right in globals.css) and
         * the copy sits over the faded inner edge, clear of the characters. Below lg the clip is
         * full-bleed (4:3 on phones) and opens from an inset rounded card as it scrolls in, with
         * the copy underneath.
         */}
        <ol className="mt-12 space-y-12 sm:mt-16 lg:space-y-4">
          {features.map((f, i) => {
            // Physical side of the clip: end side for even items (left in RTL, right in LTR).
            const mediaRight = (i % 2 === 1) === (locale === "fa");
            return (
            <li key={f.title} className="feature-stage relative">
              <div
                className={`feature-stage-media relative isolate aspect-[4/3] overflow-hidden bg-[#e6e6e6] sm:aspect-video lg:aspect-auto lg:h-[min(34vw,85svh)] lg:bg-transparent ${mediaRight ? "feature-stage-media--right" : "feature-stage-media--left"}`}
              >
                {f.video ? (
                  <FeatureVideo
                    src={f.video.src}
                    phoneSrc={phoneVariantFor(f.video.src)}
                    poster={f.video.poster}
                    labels={{ play: t.home.playAnimation, pause: t.home.pauseAnimation }}
                    buttonClassName={mediaRight ? "lg:end-auto lg:right-6" : "lg:end-auto lg:left-6"}
                    className="feature-stage-video absolute inset-0 size-full object-cover object-[50%_40%] lg:inset-auto lg:inset-y-0 lg:aspect-video lg:w-auto"
                  />
                ) : f.image ? (
                  <Image src={f.image} alt="" fill sizes="100vw" className="feature-stage-video object-cover" />
                ) : (
                  <div className="absolute inset-0 grid place-items-center">
                    <MotifArt />
                  </div>
                )}
                {/* phones/tablets: melt the light-grey clip into the page at top and bottom */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-linear-to-b from-white to-white/0 sm:h-24 lg:hidden" />
                <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-white to-white/0 lg:hidden" />
              </div>

              <div className="relative -mt-6 lg:absolute lg:inset-0 lg:mt-0 lg:flex lg:items-center">
                <Reveal variant={i % 2 === 1 ? "end" : "start"} className={container}>
                  <div className={`max-w-2xl lg:max-w-sm xl:max-w-md ${i % 2 === 1 ? "lg:ms-auto" : ""}`}>
                    <div className="flex items-center gap-4" aria-hidden="true">
                      <NumberBadge value={i + 1} locale={locale} size="lg" />
                      <span className="h-0.5 w-24 rounded-full bg-linear-to-l from-brand/70 to-transparent ltr:bg-linear-to-r" />
                    </div>
                    <h3 className="mt-4 text-3xl font-black leading-tight text-ink sm:text-4xl xl:text-5xl">{f.title}</h3>
                    <p className="mt-4 text-base leading-8 text-ink-2 sm:text-lg sm:leading-9">{f.body}</p>
                  </div>
                </Reveal>
              </div>
            </li>
            );
          })}
        </ol>
      </section>

      {/* --------------------------------------------------------- Bale bot */}
      <BotShowcase locale={locale} />

      {/* ---------------------------------------------------- Verify a cert */}
      <section aria-labelledby="verify-title" className="py-16 sm:py-24">
        <div className={container}>
          <Reveal className="grid grid-cols-1 items-center gap-8 rounded-[2rem] border border-line bg-surface p-6 shadow-card sm:p-10 lg:grid-cols-[auto_1fr_1.1fr] lg:gap-10">
            <Reveal
              as="span"
              variant="pop"
              delay={200}
              className="relative inline-flex size-20 items-center justify-center text-secondary"
              aria-hidden="true"
            >
              <Diamond className="absolute inset-0 size-20 opacity-25" />
              <ShieldCheck className="relative size-9 text-ink" />
            </Reveal>
            <div>
              <h2 id="verify-title" className="text-2xl font-black text-ink sm:text-3xl">
                {t.common.verifyCertificate}
              </h2>
              <p className="mt-3 leading-8 text-ink-2">{t.home.verifyLead}</p>
            </div>
            <VerifyForm id="home-verify" locale={locale} />
          </Reveal>
        </div>
      </section>

      {/* ------------------------------------------------------ Closing CTA */}
      <section aria-labelledby="closing-title" className="pb-4">
        <Stagger className={`${container} text-center`} step={90}>
          <DiamondRule />
          <h2 id="closing-title" className="mx-auto mt-5 max-w-2xl text-3xl font-black leading-tight text-ink sm:text-4xl">
            {t.home.closingTitle}
          </h2>
          <p className="mx-auto mt-4 max-w-xl leading-8 text-ink-2">{t.home.closingLead}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href={route("/contact-us/")} className={btnPrimary}>
              {t.home.sendMessage}
              <ArrowForward className="size-4" />
            </Link>
            <Link href={route("/about-us/")} className={btnSecondary}>
              {t.home.moreAboutUs}
            </Link>
          </div>
        </Stagger>
      </section>
    </>
  );
}

/** Illustration for a feature without a photo: a field of logo diamonds, each a little different. */
function MotifArt() {
  const cells = [
    "text-brand",
    "text-secondary",
    "text-brand-strong",
    "text-brand/60",
    "text-secondary/70",
    "text-brand",
    "text-ink-3/50",
    "text-brand-strong/70",
    "text-secondary",
  ];
  const sizes = ["size-14", "size-10", "size-16", "size-12", "size-16", "size-9", "size-12", "size-14", "size-10"];
  return (
    <div
      className="relative flex aspect-[4/3] items-center justify-center overflow-hidden rounded-card border border-line bg-brand-soft"
      aria-hidden="true"
    >
      <div className="motif-lattice absolute inset-0 opacity-30" />
      <div className="relative grid grid-cols-3 place-items-center gap-6 sm:gap-8">
        {cells.map((c, i) => (
          <Diamond key={i} className={`${sizes[i]} ${c} ${i % 2 ? "rotate-12" : "-rotate-6"}`} />
        ))}
      </div>
    </div>
  );
}
