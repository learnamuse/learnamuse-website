"use client";

import { useEffect } from "react";
import type { Locale } from "@/lib/i18n/config";
import { onPageShow, playReveal } from "./engine";
import "./lang-switch.css";

/**
 * Host for the language-switch transition; render once near the end of <body> in each root layout.
 * Renders nothing: if the boot script covered this page (we arrived via the language toggle), it
 * takes over that curtain and opens it; it also uncovers pages restored from the bfcache.
 * The curtain elements are created on demand by ./engine and removed when done.
 */
export function LangSwitchOverlay(props: { locale?: Locale }) {
  void props; // the boot state already knows the language
  useEffect(() => {
    playReveal();
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);
  return null;
}
