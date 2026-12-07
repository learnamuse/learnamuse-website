/**
 * Language switch: the toggle, the transition host and the <head> boot script.
 *
 *   <head><script dangerouslySetInnerHTML={{ __html: LANG_SWITCH_BOOT_SCRIPT }} /></head>
 *   <LanguageToggle locale={locale} variant="header" />   (and variant="menu" in the mobile panel)
 *   <LangSwitchOverlay locale={locale} />                  (once, at the end of <body>)
 *
 * See ./engine.ts for the choreography and its fallbacks.
 */
export { LanguageToggle } from "./LanguageToggle";
export { LangSwitchOverlay } from "./LangSwitchOverlay";
export { LANG_SWITCH_BOOT_SCRIPT } from "./engine";
