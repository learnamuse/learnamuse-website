"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * next/link that prefetches only on intent (hover, touch, keyboard focus), not on sight.
 *
 * By default every link that scrolls into view prefetches its page. On a slow phone that is
 * about 170 KB of other pages downloading while this page's own scripts are still loading,
 * which delays the moment the page responds. Pages here are static and small, so a click
 * without prefetch still opens quickly.
 *
 * Use it like next/link (drop-in: `import Link from "@/components/ui/AppLink"`).
 * An explicit `prefetch` prop is respected.
 */
export default function AppLink({
  prefetch,
  onMouseEnter,
  onTouchStart,
  onFocus,
  ...props
}: ComponentProps<typeof NextLink>) {
  const [intent, setIntent] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={prefetch !== undefined ? prefetch : intent ? null : false}
      onMouseEnter={(e) => {
        setIntent(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setIntent(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setIntent(true);
        onFocus?.(e);
      }}
    />
  );
}
