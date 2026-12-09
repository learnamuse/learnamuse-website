import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

/**
 * Adaptive (HLS) stream made by `npm run videos` for an MP4 in public/media, or undefined.
 *   /media/foo.mp4 → /media/hls/foo/master.m3u8 (only if that file exists at build time)
 */
export function hlsFor(mp4: string): string | undefined {
  const m = mp4.match(/^(\/media\/(?:.+\/)?)([^/]+)\.mp4$/);
  if (!m) return undefined;
  const route = `${m[1]}hls/${m[2]}/master.m3u8`;
  return existsSync(path.join(process.cwd(), "public", route)) ? route : undefined;
}

/**
 * Smaller copy of a looping clip for phones, if one exists: /media/x.mp4 → /media/x-540.mp4.
 * Made with ffmpeg (see the comment in FeatureVideo); FeatureVideo uses it below 640 px.
 */
export function phoneVariantFor(mp4: string): string | undefined {
  const route = mp4.replace(/\.mp4$/, "-540.mp4");
  return route !== mp4 && existsSync(path.join(process.cwd(), "public", route)) ? route : undefined;
}
