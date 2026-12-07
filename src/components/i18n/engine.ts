/**
 * Language-switch animation engine (framework-free DOM; used by <LanguageToggle/> and
 * <LangSwitchOverlay/>, and by the boot script inlined in <head>).
 *
 * Switching fa <-> en is a full page load (separate root layouts), so the effect is split in two:
 *
 *   COVER (old page)   Three rounded diamonds (the logo motif) ripple out of the toggle: sky blue,
 *                      lime, then the brand-green curtain. Glyphs of the TARGET language burst out of
 *                      the toggle and fly across the screen in the target reading direction, and the
 *                      greeting ("Hello" / "سلام") is written in, in that direction, under a white
 *                      diamond. Then we navigate.
 *   BOOT (new page)    A tiny inline <head> script sees the sessionStorage flag and injects a <style>
 *                      that paints the very same full curtain + greeting (html::before/::after)
 *                      before first paint. No flash, the RTL/LTR flip happens behind it. It also
 *                      fades itself out after FAILSAFE_MS with pure CSS, so it can never get stuck.
 *   REVEAL (new page)  The curtain opens as a diamond iris from the dot punched through the greeting's
 *                      diamond: green, lime, then blue rings, while the glyphs blow outward and drift
 *                      in the new reading direction.
 *
 * Reduced motion: a short, calm cross-fade through a soft-green screen (no flying symbols).
 * Only transform / opacity / clip-path are animated (Web Animations API), all elements are
 * created on demand and removed afterwards.
 */

export type LfxLocale = "fa" | "en";

type Point = { x: number; y: number };

/** State the boot script leaves for the reveal (window.__lfx). */
type BootState = { to: LfxLocale; x: number; y: number; calm: boolean; t: number };

declare global {
  interface Window {
    __lfx?: BootState;
  }
}

const FLAG_KEY = "lfx:switch";
const BOOT_STYLE_ID = "lfx-boot";
const ROOT_ID = "lfx-root";
/** A flag older than this (ms since the click) is ignored by the boot script. */
const MAX_FLAG_AGE = 5000;
/** The boot curtain fades away on its own (pure CSS) this long after first paint. */
const FAILSAFE_MS = 3200;
/** The old page uncovers itself if the navigation hasn't replaced it after this long. */
const COVER_TIMEOUT_MS = 6000;

const Z = 2147483600;

/* Timings (ms). Cover ≈ 760ms to navigation, reveal ≈ 900ms. */
const T = {
  waveDur: 640,
  /** Trailing waves lag a touch; the bands come mostly from size (see playCover). */
  waveStagger: 22,
  greetAt: 340,
  greetDur: 360,
  /** Glyphs settle and fade so the greeting holds alone for a beat, like the boot frame. */
  glyphFadeAt: 560,
  navAt: 730,
  glyphSpawn: 300,
  revealHold: 80,
  holeDur: 640,
  holeStagger: 80,
  calmCover: 220,
  calmReveal: 320,
};

const EASE = {
  /** Expanding curtain: leaves the button immediately, lands softly. */
  wave: "cubic-bezier(0.5, 0, 0.12, 1)",
  /** Iris opening: gathers, then sweeps. */
  hole: "cubic-bezier(0.6, 0, 0.18, 1)",
  out: "cubic-bezier(0.22, 0.61, 0.36, 1)",
  expoOut: "cubic-bezier(0.16, 1, 0.3, 1)",
  spring: "cubic-bezier(0.34, 1.4, 0.64, 1)",
};

/* ---------------------------------------------------------------------------
 * Palette (strict brand palette; no orange/gold)
 * ------------------------------------------------------------------------- */
const COL = {
  brand: "#80d141",
  leaf: "#549424",
  strong: "#407c17",
  lime: "#a7df7c",
  soft: "#eef8e4",
  sky: "#99b8ff",
  skySoft: "#ebf1ff",
  ink: "#1f3d0a",
};

export const GREETING: Record<LfxLocale, string> = { en: "Hello", fa: "سلام" };

/** Radial curtain gradient: light at the toggle, deepening toward the far corner. */
const CURTAIN_STOPS = `${COL.brand} 0%, #6cb532 24%, ${COL.leaf} 62%, ${COL.strong} 100%`;
/**
 * The full curtain as a viewport-sized background (boot style + reveal). Needs --lfx-x/--lfx-y.
 * (The blue secondary lives in the leading wave, the last ring of the iris and some glyphs: a blue
 * glow laid over the green read as a muddy teal.)
 */
const CURTAIN_BG = `radial-gradient(circle farthest-corner at var(--lfx-x) var(--lfx-y), ${CURTAIN_STOPS})`;

/** White brand diamond (logo motif, dot punched through) as a data URI. */
const DIAMOND_PATH =
  "M10.44 3.56Q12 2 13.56 3.56L20.44 10.44Q22 12 20.44 13.56L13.56 20.44Q12 22 10.44 20.44L3.56 13.56Q2 12 3.56 10.44ZM15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12Z";
/** `fill` must be URI-encoded (%23 for #). */
const diamondUri = (fill: string) =>
  `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath fill='${fill}' fill-rule='evenodd' d='${DIAMOND_PATH}'/%3E%3C/svg%3E")`;

/** Greeting geometry (em of the greeting font size): diamond size and its centre above the middle. */
const GREET_DIAMOND_EM = 0.46;
const GREET_DIAMOND_UP_EM = 0.78;
const GREET_TEXT_DOWN_EM = 0.16;

/**
 * Greeting layout, shared verbatim by html::after (boot) and the DOM greeting, so the hand-over from
 * the boot curtain to the live overlay is pixel-identical.
 */
const GREET_SHADOW = "0 .03em .14em rgb(31 61 10/.32)";
const greetCss = (ink: string, shadow: string, diamondFill: string) =>
  `position:fixed;inset:0;z-index:${Z + 2};display:flex;align-items:center;justify-content:center;` +
  `box-sizing:border-box;padding-top:${GREET_TEXT_DOWN_EM * 2}em;margin:0;pointer-events:none;` +
  `font:900 clamp(3.75rem,16vw,8.5rem)/1 var(--font-vazirmatn),ui-sans-serif,system-ui,sans-serif;` +
  `color:${ink};white-space:nowrap;text-shadow:${shadow};` +
  `background:${diamondUri(diamondFill)} no-repeat 50% calc(50% - ${GREET_DIAMOND_UP_EM}em)/${GREET_DIAMOND_EM}em ${GREET_DIAMOND_EM}em;`;

/* ---------------------------------------------------------------------------
 * Boot script (inlined in <head>; runs before first paint)
 * ------------------------------------------------------------------------- */

/**
 * Covering CSS for the boot script, as one template; {G} greeting, {B} curtain background,
 * {I} ink, {S} text-shadow, {D} diamond (with {F} fill), filled in by the boot script.
 */
const BOOT_CSS_TEMPLATE =
  `html::before{content:"";position:fixed;inset:0;z-index:${Z};pointer-events:auto;background:{B};animation:lfx-failsafe .4s ${FAILSAFE_MS}ms both}` +
  `html::after{content:"{G}";${greetCss("{I}", "{S}", "{F}")}animation:lfx-failsafe .4s ${FAILSAFE_MS}ms both}` +
  `@keyframes lfx-failsafe{to{opacity:0;visibility:hidden}}`;

const BOOT_INK = {
  full: { I: "#fff", S: GREET_SHADOW, F: "%23ffffff" },
  calm: { I: COL.strong, S: "none", F: COL.brand.replace("#", "%23") },
};

/**
 * Self-contained IIFE for <head>. Reads (and consumes) the flag, ignores it unless it is fresh and
 * targets this page's language, then injects the covering <style>. It touches nothing React renders
 * (no attributes on <html>), so hydration is unaffected.
 */
export const LANG_SWITCH_BOOT_SCRIPT =
  `(function(){try{var s=sessionStorage,k=${JSON.stringify(FLAG_KEY)},v=s.getItem(k);if(!v)return;s.removeItem(k);` +
  `var f=JSON.parse(v),d=document,a=Date.now()-f.t,l=(d.documentElement.lang||"").slice(0,2);` +
  `if(!(f.to===l&&a>=0&&a<${MAX_FLAG_AGE}))return;` +
  `var m=matchMedia("(prefers-reduced-motion: reduce)").matches,x=+f.x,y=+f.y;if(!(x>=0))x=innerWidth/2;if(!(y>=0))y=0;` +
  `var V=${JSON.stringify({
    fa: { G: GREETING.fa, B: [CURTAIN_BG, COL.soft] },
    en: { G: GREETING.en, B: [CURTAIN_BG, COL.soft] },
    i: [BOOT_INK.full, BOOT_INK.calm],
  })},` +
  `o=V.i[m?1:0];o.G=V[l].G;o.B=V[l].B[m?1:0];` +
  `var e=d.createElement("style");e.id=${JSON.stringify(BOOT_STYLE_ID)};` +
  `e.textContent=":root{--lfx-x:"+x+"px;--lfx-y:"+y+"px}"+${JSON.stringify(BOOT_CSS_TEMPLATE)}.replace(/\\{(\\w)\\}/g,function(_,c){return o[c]});d.head.appendChild(e);` +
  `window.__lfx={to:l,x:x,y:y,calm:m,t:performance.now()}}catch(e){}})();`;

/* ---------------------------------------------------------------------------
 * Glyphs
 * ------------------------------------------------------------------------- */

const SVG_OPEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="display:block">`;
const svg = (body: string) => `${SVG_OPEN}${body}</svg>`;
const SHAPES = {
  diamond: svg(`<path d="${DIAMOND_PATH.split("Z")[0]}Z"/><circle cx="12" cy="12" r="2.2" fill="currentColor" stroke="none"/>`),
  bubble: svg(`<path d="M6 5h12a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-6l-4.5 3.2V17H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3z"/>`),
  pencil: svg(`<path d="M4 20l1.2-4.6L15.6 5a2 2 0 0 1 2.8 0l.6.6a2 2 0 0 1 0 2.8L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>`),
  /** Eight-point girih star (khatam). */
  girih: svg(`<rect x="5.8" y="5.8" width="12.4" height="12.4" rx=".6"/><rect x="5.8" y="5.8" width="12.4" height="12.4" rx=".6" transform="rotate(45 12 12)"/><circle cx="12" cy="12" r="2.4"/>`),
  /** Persian nokhteh: calligraphic dots are rhombi, like the brand diamond. */
  dot1: svg(`<path d="M12 8l4 4-4 4-4-4z" fill="currentColor" stroke="none"/>`),
  dot2: svg(`<path d="M7.5 9l3.2 3.2-3.2 3.2-3.2-3.2zM16.5 9l3.2 3.2-3.2 3.2-3.2-3.2z" fill="currentColor" stroke="none"/>`),
  dot3: svg(`<path d="M12 4.6l3.2 3.2-3.2 3.2-3.2-3.2zM7.5 12.6l3.2 3.2-3.2 3.2-3.2-3.2zM16.5 12.6l3.2 3.2-3.2 3.2-3.2-3.2z" fill="currentColor" stroke="none"/>`),
};

type Glyph = { text: string } | { svg: string };
const t = (...items: string[]): Glyph[] => items.map((text) => ({ text }));
const s = (...items: (keyof typeof SHAPES)[]): Glyph[] => items.map((k) => ({ svg: SHAPES[k] }));

const GLYPHS: Record<LfxLocale, { pool: Glyph[]; words: Glyph[] }> = {
  en: {
    pool: [
      ...t("A", "a", "B", "b", "C", "c", "Aa", "E", "g", "R", "&", "?", "!", "@", "“", "”", "abc", "Hi!", "x", "k"),
      ...s("bubble", "pencil", "diamond", "dot1"),
    ],
    words: t("ABC", "Hi!", "Yes!"), // not the greeting itself: it lands alone in the middle
  },
  fa: {
    pool: [
      ...t("ا", "ب", "پ", "ت", "ج", "چ", "ش", "س", "گ", "ک", "ی", "ع", "آ", "ن", "۱", "۲", "۳", "۴", "؟", "«»", "،"),
      ...s("girih", "dot1", "dot2", "dot3", "diamond", "girih"),
    ],
    words: t("الفبا", "ابجد", "آفرین"),
  },
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

type Depth = { size: number; opacity: number; blur: number; color: string; z: number };

function depthFor(i: number): Depth {
  const r = (i * 0.618034) % 1; // golden-ratio spread: an even mix of depths
  if (r < 0.38) return { size: rand(14, 24), opacity: rand(0.38, 0.55), blur: 1, color: pick([COL.lime, COL.sky, COL.soft]), z: 0 };
  if (r < 0.84) return { size: rand(26, 46), opacity: rand(0.7, 0.92), blur: 0, color: pick(["#fff", "#fff", COL.soft, COL.skySoft]), z: 1 };
  return { size: rand(64, 110), opacity: rand(0.34, 0.5), blur: 2.5, color: pick(["#fff", COL.skySoft]), z: 2 };
}

function makeGlyph(g: Glyph, d: Depth, lang: LfxLocale): HTMLElement {
  const el = document.createElement("span");
  let size = d.size;
  if ("text" in g) {
    el.textContent = g.text;
    el.lang = lang;
    if (g.text.length > 2) size = Math.max(16, size / Math.sqrt(g.text.length / 1.6));
  } else {
    el.innerHTML = g.svg;
    size *= 0.9;
  }
  el.style.cssText =
    `position:absolute;left:0;top:0;font-size:${size.toFixed(1)}px;line-height:1;font-weight:${d.z === 0 ? 700 : 900};` +
    `color:${d.color};white-space:nowrap;opacity:0;will-change:transform,opacity;z-index:${d.z};` +
    (d.blur ? `filter:blur(${d.blur}px);` : "");
  return el;
}

const tf = (x: number, y: number, rot: number, sc: number) =>
  `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-50%) rotate(${rot.toFixed(1)}deg) scale(${sc.toFixed(3)})`;

function glyphCount(w: number, h: number, base: number) {
  return Math.round(clamp((w * h) / 36000, base * 0.62, base));
}

function chooseGlyphs(lang: LfxLocale, n: number): Glyph[] {
  const set = GLYPHS[lang];
  const out: Glyph[] = [set.words[0], pick(set.words.slice(1))];
  const pool = [...set.pool].sort(() => Math.random() - 0.5);
  for (let i = 0; out.length < n; i++) out.push(pool[i % pool.length]);
  return out;
}

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */

const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function layer(css: string): HTMLDivElement {
  const el = document.createElement("div");
  el.style.cssText = css;
  return el;
}

function makeRoot(to: LfxLocale, x: number, y: number): HTMLDivElement {
  document.getElementById(ROOT_ID)?.remove();
  const root = layer(
    `position:fixed;inset:0;z-index:${Z};overflow:hidden;pointer-events:auto;contain:strict;` +
      `--lfx-x:${x}px;--lfx-y:${y}px;-webkit-tap-highlight-color:transparent;`,
  );
  root.id = ROOT_ID;
  root.setAttribute("aria-hidden", "true");
  root.dataset.to = to;
  return root;
}

function makeGreeting(to: LfxLocale, calm: boolean): HTMLDivElement {
  const ink = calm ? BOOT_INK.calm : BOOT_INK.full;
  const g = layer(greetCss(ink.I, ink.S, ink.F));
  g.textContent = GREETING[to];
  g.lang = to;
  return g;
}

/** Rounded diamond path (Diamond.tsx geometry) centred on (cx, cy), half-diagonal h. */
function diamondPath(cx: number, cy: number, h: number) {
  const k = h / 10;
  const p = (dx: number, dy: number) => `${(cx + dx * k).toFixed(1)} ${(cy + dy * k).toFixed(1)}`;
  return (
    `M${p(-1.56, -8.44)}Q${p(0, -10)} ${p(1.56, -8.44)}L${p(8.44, -1.56)}Q${p(10, 0)} ${p(8.44, 1.56)}` +
    `L${p(1.56, 8.44)}Q${p(0, 10)} ${p(-1.56, 8.44)}L${p(-8.44, 1.56)}Q${p(-10, 0)} ${p(-8.44, -1.56)}Z`
  );
}

/** Half-diagonal a rounded diamond centred at p needs to cover the whole viewport. */
function coverRadius(p: Point, w: number, h: number) {
  const r = Math.max(p.x + p.y, w - p.x + p.y, p.x + h - p.y, w - p.x + h - p.y);
  return r / 0.92 + 24; // the rounded tips reach ~92% of the sharp diagonal
}

/* ---------------------------------------------------------------------------
 * Prefetch
 * ------------------------------------------------------------------------- */
const prefetched = new Set<string>();

/** Warm the HTTP cache for the target page (hover / focus / pointerdown on the toggle). */
export function prefetchDocument(href: string) {
  if (prefetched.has(href)) return;
  prefetched.add(href);
  try {
    const l = document.createElement("link");
    l.rel = "prefetch";
    l.href = href;
    l.setAttribute("as", "document");
    document.head.appendChild(l);
  } catch {
    /* best effort */
  }
}

/** True for a plain primary click (no modifier, not middle-click): only then do we animate. */
export function isPlainClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; defaultPrevented: boolean }) {
  return !e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

/* ---------------------------------------------------------------------------
 * COVER (old page)
 * ------------------------------------------------------------------------- */
let coverTimers: number[] = [];
let switching = false;

function clearTimers() {
  coverTimers.forEach((id) => window.clearTimeout(id));
  coverTimers = [];
}

/** Undo any cover on this page (bfcache restore, navigation failure). */
export function resetCover() {
  clearTimers();
  switching = false;
  document.getElementById(ROOT_ID)?.remove();
  document.documentElement.removeAttribute("data-lfx-switching");
  try {
    sessionStorage.removeItem(FLAG_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Play the cover from `origin` (viewport px), then hard-navigate to `href`.
 * Returns false (caller should let the link behave normally) when it can't run.
 */
export function startLanguageSwitch(opts: { to: LfxLocale; href: string; origin: Point }): boolean {
  const { to, href } = opts;
  if (switching) return true; // swallow double clicks; the first switch is under way
  const w = window.innerWidth;
  const h = window.innerHeight;
  const o = { x: clamp(opts.origin.x, 0, w), y: clamp(opts.origin.y, 0, h) };
  const calm = prefersCalm();
  const navigate = () => {
    try {
      // Stamp the flag at navigation time: the new page judges freshness from here.
      sessionStorage.setItem(FLAG_KEY, JSON.stringify({ to, t: Date.now(), x: Math.round(o.x), y: Math.round(o.y) }));
    } catch {
      /* ignore: the new page just won't be covered */
    }
    window.location.assign(href);
  };
  try {
    sessionStorage.setItem(FLAG_KEY, "{}"); // storage must work, or the new page would flash
  } catch {
    return false;
  }
  if (typeof Element.prototype.animate !== "function") return false;

  switching = true;
  prefetchDocument(href);
  document.documentElement.setAttribute("data-lfx-switching", to);
  const root = makeRoot(to, o.x, o.y);

  if (calm) {
    root.style.background = COL.soft;
    root.append(makeGreeting(to, true));
    document.body.append(root);
    root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T.calmCover, easing: "ease-out", fill: "both" });
    coverTimers.push(window.setTimeout(navigate, T.calmCover + 40));
  } else {
    playCover(root, to, o, w, h);
    coverTimers.push(window.setTimeout(navigate, T.navAt));
  }

  // Never leave the page covered: if we're still here long after navigating, uncover.
  coverTimers.push(
    window.setTimeout(() => {
      const r = document.getElementById(ROOT_ID);
      if (!r) return resetCover();
      r.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" }).finished.then(resetCover, resetCover);
    }, COVER_TIMEOUT_MS),
  );
  return true;
}

function playCover(root: HTMLDivElement, to: LfxLocale, o: Point, w: number, h: number) {
  const dir = to === "en" ? 1 : -1;
  const reach = coverRadius(o, w, h);
  const baseSide = reach * Math.SQRT2 * 1.04; // square side whose 45° turn reaches `reach`
  const far = Math.hypot(Math.max(o.x, w - o.x), Math.max(o.y, h - o.y));
  document.body.append(root);

  // Three diamond waves: sky blue leading edge, lime, then the brand curtain.
  const fills = [COL.sky, COL.lime, `radial-gradient(${far.toFixed(0)}px circle at 50% 50%, ${CURTAIN_STOPS})`];
  fills.forEach((bg, i) => {
    // Leading waves are slightly larger, so the bands grow with the wave instead of
    // opening up into wide stripes early on; the top (curtain) wave alone covers everything.
    const side = baseSide * (1 + (fills.length - 1 - i) * 0.07);
    const wave = layer(
      `position:absolute;left:${(o.x - side / 2).toFixed(1)}px;top:${(o.y - side / 2).toFixed(1)}px;` +
        `width:${side.toFixed(1)}px;height:${side.toFixed(1)}px;border-radius:${(side * 0.14).toFixed(1)}px;` +
        `background:${bg};transform:rotate(45deg) scale(0);will-change:transform;`,
    );
    root.append(wave);
    wave.animate([{ transform: "rotate(45deg) scale(0.002)" }, { transform: "rotate(45deg) scale(1)" }], {
      duration: T.waveDur,
      delay: i * T.waveStagger,
      easing: EASE.wave,
      fill: "both",
    });
  });

  // Glyph burst: out of the toggle, across the screen in the target reading direction.
  const field = layer(`position:absolute;inset:0;`);
  field.setAttribute("dir", to === "en" ? "ltr" : "rtl");
  root.append(field);
  const n = glyphCount(w, h, 32);
  const farEdge = dir > 0 ? w * 1.04 : -w * 0.04;
  chooseGlyphs(to, n).forEach((g, i) => {
    const d = depthFor(i);
    const el = makeGlyph(g, d, to);
    field.append(el);
    const u = Math.pow(rand(0.08, 1), 0.8);
    const ex = o.x + (farEdge - o.x) * u + rand(-40, 40);
    let ey = rand(0.04, 0.96) * h;
    // Keep the greeting's stage clear.
    if (Math.abs(ex - w / 2) < Math.max(170, w * 0.2) && Math.abs(ey - h * 0.46) < Math.max(110, h * 0.15))
      ey += (ey < h * 0.46 ? -1 : 1) * Math.max(130, h * 0.17);
    const bend = rand(-0.18, 0.18) * h;
    const mx = o.x + (ex - o.x) * 0.42;
    const my = o.y + (ey - o.y) * 0.42 + bend;
    const r0 = rand(-70, 70);
    const r1 = rand(-16, 16);
    const drift = dir * rand(30, 90) * (1 + d.z * 0.5); // parallax: nearer moves more
    const sx = o.x + rand(-14, 14);
    const sy = o.y + rand(-10, 10);
    el.animate(
      [
        { transform: tf(sx, sy, r0, 0.25), opacity: 0, offset: 0 },
        { opacity: d.opacity, offset: 0.1 },
        { transform: tf(mx, my, (r0 + r1) / 2, 0.9), offset: 0.3 },
        { transform: tf(ex, ey, r1, 1), offset: 0.62 },
        { transform: tf(ex + drift, ey - rand(6, 24), r1 + dir * 6, 1.04), opacity: d.opacity, offset: 1 },
      ],
      {
        duration: rand(2200, 2800),
        delay: 70 + (i / n) * T.glyphSpawn + rand(0, 50),
        easing: EASE.expoOut,
        fill: "both",
      },
    );
  });

  field.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: T.navAt - T.glyphFadeAt,
    delay: T.glyphFadeAt,
    easing: "ease-in",
    fill: "both",
  });

  // The greeting is written in, in the target reading direction.
  const greet = makeGreeting(to, false);
  root.append(greet);
  const box = measureText(greet);
  const pad = box.fontSize * 0.3; // room for the text-shadow
  const clip = (edge: number) =>
    dir > 0 ? `inset(0px ${(w - edge).toFixed(0)}px 0px 0px)` : `inset(0px 0px 0px ${edge.toFixed(0)}px)`;
  const [startEdge, endEdge] = dir > 0 ? [box.left - pad, box.right + pad] : [box.right + pad, box.left - pad];
  greet.animate(
    [
      { clipPath: clip(startEdge), transform: `translate3d(${-dir * 10}px,6px,0)`, opacity: 0 },
      { opacity: 1, offset: 0.25 },
      { clipPath: clip(endEdge), transform: "translate3d(0,0,0)", opacity: 1 },
    ],
    { duration: T.greetDur, delay: T.greetAt, easing: EASE.out, fill: "both" },
  );
}

/** Horizontal extent of the greeting's text (and diamond), viewport px. */
function measureText(greet: HTMLElement) {
  const range = document.createRange();
  range.selectNodeContents(greet);
  const r = range.getBoundingClientRect();
  const fs = parseFloat(getComputedStyle(greet).fontSize) || 96;
  const cx = window.innerWidth / 2;
  const half = Math.max(r.width / 2, (GREET_DIAMOND_EM * fs) / 2);
  return { left: Math.min(r.left, cx - half), right: Math.max(r.right, cx + half), fontSize: fs };
}

/* ---------------------------------------------------------------------------
 * REVEAL (new page)
 * ------------------------------------------------------------------------- */
let revealed = false;

/**
 * If the boot script covered this page, take over its curtain and open it. Safe to call more than once;
 * does nothing on a normal page load.
 */
export function playReveal() {
  const st = window.__lfx;
  const boot = document.getElementById(BOOT_STYLE_ID);
  if (revealed || !st || !boot) return;
  revealed = true;
  delete window.__lfx;

  // Past the CSS failsafe? It's fading (or gone) on its own: just tidy up.
  if (performance.now() - st.t > FAILSAFE_MS - 120) {
    window.setTimeout(() => boot.remove(), 600);
    return;
  }

  const w = window.innerWidth;
  const h = window.innerHeight;
  const to = st.to;
  const root = makeRoot(to, st.x, st.y);
  const greet = makeGreeting(to, st.calm);
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    root.remove();
    boot.remove();
  };
  // Hard stop, whatever happens to the animations.
  window.setTimeout(finish, 2600);

  if (st.calm) {
    root.style.background = COL.soft;
    root.append(greet);
    document.body.append(root);
    boot.remove();
    root
      .animate([{ opacity: 1 }, { opacity: 0 }], { duration: T.calmReveal, delay: 60, easing: "ease-in-out", fill: "both" })
      .finished.then(finish, finish);
    return;
  }

  // Rings under the curtain: blue (bottom), lime, then the curtain itself (top).
  const rings = [COL.sky, COL.lime, CURTAIN_BG].map((bg) => layer(`position:absolute;inset:0;background:${bg};`));
  const field = layer(`position:absolute;inset:0;`);
  field.setAttribute("dir", to === "en" ? "ltr" : "rtl");
  root.append(...rings, field, greet);
  // Swap the boot pseudo-curtain for the live one in the same frame: no flicker.
  document.body.append(root);
  boot.remove();

  const start = () => {
    const fs = parseFloat(getComputedStyle(greet).fontSize) || 96;
    const c = { x: w / 2, y: h / 2 - GREET_DIAMOND_UP_EM * fs + GREET_TEXT_DOWN_EM * 0 };
    const reach = coverRadius(c, w, h);
    const frame = `M0 0H${w}V${h}H0Z`;
    const hole = (r: number) => `path(evenodd, "${frame}${diamondPath(c.x, c.y, r)}")`;
    const holeFrom = hole(0.01); // opens out of the diamond's punched dot
    const anims: Animation[] = [];

    // Iris: the curtain opens first, then the lime and blue rings follow.
    [...rings].reverse().forEach((ring, i) => {
      anims.push(
        ring.animate([{ clipPath: holeFrom }, { clipPath: hole(reach) }], {
          duration: T.holeDur,
          delay: T.revealHold + i * T.holeStagger,
          easing: EASE.hole,
          fill: "both",
        }),
      );
    });

    // Greeting: a breath in, then it lifts away as the iris opens through its diamond.
    greet.style.transformOrigin = `50% ${c.y}px`;
    anims.push(
      greet.animate(
        [
          { transform: "scale(1)", opacity: 1 },
          { transform: "scale(0.97)", opacity: 1, offset: 0.3 },
          { transform: "scale(1.16)", opacity: 0 },
        ],
        { duration: 520, delay: T.revealHold - 40, easing: "cubic-bezier(0.5, 0, 0.6, 1)", fill: "both" },
      ),
    );

    // Glyphs scattered over the curtain blow outward and drift in the new reading direction.
    const dir = to === "en" ? 1 : -1;
    const n = glyphCount(w, h, 26);
    chooseGlyphs(to, n).forEach((g, i) => {
      const d = depthFor(i);
      const el = makeGlyph(g, d, to);
      field.append(el);
      const x = rand(0.04, 0.96) * w;
      const y = rand(0.04, 0.96) * h;
      const vx = x - c.x;
      const vy = y - c.y;
      const len = Math.hypot(vx, vy) || 1;
      const push = rand(120, 260) * (1 + d.z * 0.4);
      const ex = x + (vx / len) * push + dir * rand(40, 90);
      const ey = y + (vy / len) * push;
      const r = rand(-20, 20);
      anims.push(
        el.animate(
          [
            { transform: tf(x - dir * 30, y, r - dir * 6, 0.9), opacity: 0 },
            { transform: tf(x, y, r, 1), opacity: d.opacity, offset: 0.28 },
            { transform: tf(ex, ey, r + dir * 14, 1.12), opacity: 0 },
          ],
          { duration: rand(820, 1050), delay: rand(0, 90), easing: "cubic-bezier(0.3, 0, 0.4, 1)", fill: "both" },
        ),
      );
    });

    Promise.all(anims.map((a) => a.finished)).then(finish, finish);
  };

  // Let the page settle (fonts) behind the curtain, but never wait long.
  const fonts = document.fonts?.ready ?? Promise.resolve();
  Promise.race([fonts, new Promise((r) => window.setTimeout(r, 300))]).then(() =>
    requestAnimationFrame(() => requestAnimationFrame(start)),
  );
}

/** bfcache: a page restored after we navigated away from it must come back uncovered. */
export function onPageShow(e: PageTransitionEvent) {
  if (e.persisted) {
    resetCover();
    document.getElementById(BOOT_STYLE_ID)?.remove();
  }
}
