import type { ReactNode } from "react";
import { RootDocument, rootViewport } from "@/components/site/RootDocument";
import { layoutMetadata } from "@/lib/seo";

/** Root layout for English: <html lang="en" dir="ltr">. Every route mirrors a Persian one under /en/. */
export const metadata = layoutMetadata("en");
export const viewport = rootViewport;

export default function RootLayout({ children }: { children: ReactNode }) {
  return <RootDocument locale="en">{children}</RootDocument>;
}
