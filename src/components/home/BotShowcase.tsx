import Link from "@/components/ui/AppLink";
import { getBot, getSite } from "@/lib/content";
import { getDictionary } from "@/lib/i18n/dictionaries";
import { localizedRoute, type Locale } from "@/lib/i18n/config";
import { container, btnPrimary, btnSecondary, eyebrow } from "@/components/ui/styles";
import { Diamond } from "@/components/ui/Diamond";
import { ArrowForward, Calendar, Check, External, ShieldCheck, Sparkles } from "@/components/ui/icons";
import { Bear } from "@/components/bot/Bear";
import { ChatDemo } from "@/components/bot/ChatDemo";
import { Reveal, Stagger } from "@/components/motion/Reveal";
import styles from "./BotShowcase.module.css";

/**
 * Home-page showcase of the Bale bot: the same animated phone conversation and waving bear as
 * /bale-bot/, with three notification cards floating around the phone.
 *
 * Motion (all decorative, all off under reduced motion):
 * - the phone stage lifts and un-tilts as it scrolls into view (scroll timeline, with a plain
 *   pop-in where scroll timelines are unsupported);
 * - each card pops in, then bobs on its own rhythm and drifts at its own depth while scrolling;
 * - a soft glow behind the phone breathes slowly; the copy reveals line by line.
 */
const NOTES = [
  { icon: Calendar, key: "reminders", pos: styles.noteA },
  { icon: ShieldCheck, key: "payment", pos: styles.noteB },
  { icon: Sparkles, key: "certificate", pos: styles.noteC },
] as const;

export function BotShowcase({ locale }: { locale: Locale }) {
  const bot = getBot(locale);
  const site = getSite(locale);
  const t = getDictionary(locale);
  const { hero, chat } = bot;
  return (
    <section aria-labelledby="bot-showcase-title" className="relative isolate overflow-hidden py-16 sm:py-24">
      {/* backdrop: a soft green wash with the brand lattice, faded at both ends */}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-b from-white via-brand-soft/55 to-white">
        <div className="motif-lattice absolute inset-0 opacity-[0.1] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_50%,#000,transparent)]" />
      </div>

      <div className={`${container} grid items-center gap-14 lg:grid-cols-[1fr_1.05fr] lg:gap-10`}>
        {/* ------------------------------------------------ copy */}
        <Stagger step={90} className="text-center lg:text-start">
          <p className={`${eyebrow} ring-1 ring-brand/20`}>
            <Diamond className="size-3" />
            {hero.eyebrow}
          </p>
          <h2
            id="bot-showcase-title"
            className="mt-5 text-[2rem] font-black leading-[1.25] tracking-tight text-ink min-[400px]:text-4xl sm:text-5xl lg:leading-[1.2]"
          >
            {hero.title}{" "}
            <span className="mt-1 block text-brand-strong">
              <span className="relative">
                — {hero.titleAccent}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 200 14"
                  preserveAspectRatio="none"
                  className={`${styles.underline} absolute -bottom-2 start-0 h-3 w-full text-secondary`}
                >
                  <path d="M2 10C50 3 120 1 198 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" pathLength={1} />
                </svg>
              </span>
            </span>
          </h2>
          <p className="mx-auto mt-7 max-w-xl text-base leading-8 text-ink-2 sm:text-lg sm:leading-9 lg:mx-0">{hero.lead}</p>
          <ul className="mt-7 flex flex-wrap justify-center gap-2 lg:justify-start" aria-label={t.common.keyFeatures}>
            {hero.chips.map((c) => (
              <li
                key={c}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/85 px-3 py-1.5 text-sm font-semibold text-ink-2 backdrop-blur"
              >
                <Check className="size-4 text-brand-strong" />
                {c}
              </li>
            ))}
          </ul>
          <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
            <a href={bot.botUrl} target="_blank" rel="noopener" className={`${btnPrimary} px-6 py-3.5 shadow-card`}>
              {hero.primaryCta}
              <External className="size-4" />
              <span className="sr-only">{t.common.opensInBale}</span>
            </a>
            <Link href={localizedRoute("/bale-bot/", locale)} className={btnSecondary}>
              {t.bot.moreAboutBot}
              <ArrowForward className="size-4" />
            </Link>
          </div>
        </Stagger>

        {/* ------------------------------------------------ phone stage */}
        <div className="relative mx-auto w-full max-w-[34rem]">
          <div aria-hidden="true" className={`${styles.glow} absolute inset-[8%] -z-10 rounded-full`} />

          <div className={`${styles.stage} flex items-end justify-center`}>
            <Reveal variant="pop" className="flex-none">
              <ChatDemo
                chat={chat}
                logo={site.logo.mark}
                labels={t.bot.chat}
                listSeparator={t.common.listSeparator}
                className="w-[14.75rem] sm:w-[19rem] lg:w-[20rem]"
              />
            </Reveal>
            {/* The phone comes first (right in RTL, left in LTR); the bear stands after it, overlapping the frame */}
            <Bear
              pose="wave"
              locale={locale}
              sizes="(min-width: 1024px) 200px, (min-width: 640px) 168px, 104px"
              className="relative z-10 -ms-4 mb-10 w-[6.5rem] flex-none sm:-ms-6 sm:w-[10.5rem] lg:-ms-8 lg:w-[12.5rem]"
              decorative
            />
          </div>

          {/* floating notification cards (decorative: the chips and copy say the same) */}
          <Stagger variant="pop" step={160} aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
            {NOTES.map((n, i) => (
              <div key={n.key} className={`${styles.note} ${n.pos} absolute`}>
                <div className={styles.bob} style={{ animationDelay: `${i * -1.7}s` }}>
                  <div className="flex items-center gap-3 rounded-2xl bg-white/90 py-2.5 ps-2.5 pe-4 shadow-[0_18px_40px_-18px_rgb(31_61_10/0.35)] ring-1 ring-black/5 backdrop-blur-md">
                    <span className="grid size-9 place-items-center rounded-xl bg-brand-soft text-brand-strong">
                      <n.icon className="size-5" />
                    </span>
                    <span className="leading-tight">
                      <span className="block text-sm font-black text-ink">{t.bot.notes[n.key].title}</span>
                      <span className="mt-0.5 block text-xs text-ink-3">{t.bot.notes[n.key].body}</span>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </Stagger>
        </div>
      </div>
    </section>
  );
}
