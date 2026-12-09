#!/usr/bin/env node
/**
 * Prepare narrated videos for smooth online playback (needs ffmpeg on PATH).
 *
 *   npm run videos -- public/media/learnamuse-website-intro-fa.mp4 [more.mp4 ...]
 *
 * For each MP4 it writes:
 *   public/media/hls/<name>/master.m3u8  adaptive stream (270p / 480p / 720p, 4 s segments).
 *     The player switches quality to match the connection, so playback starts fast and does
 *     not stall on slow mobile networks.
 *   <name>.mp4 (rewritten in place)    fallback for browsers without HLS: standard
 *     yuv420p colour, a keyframe every 2 s (fast start and seeking), moov atom first.
 *
 * VideoPlayer picks up the HLS folder automatically (see src/lib/video.ts); no content change.
 * Run it again whenever a video file is replaced.
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, renameSync, rmSync, existsSync } from "node:fs";
import path from "node:path";

const files = process.argv.slice(2);
if (!files.length) {
  console.error("usage: npm run videos -- public/media/<file>.mp4 [...]");
  process.exit(1);
}

const run = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" });
const fps = (file) => {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", file]).toString().trim();
  const [n, d] = out.split("/").map(Number);
  return Math.round(n / (d || 1)) || 30;
};
const hasAudio = (file) =>
  execFileSync("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", file]).toString().trim() !== "";

// height, max video bitrate, audio bitrate
const LADDER = [
  { h: 270, v: "250k", a: "64k" },
  { h: 480, v: "550k", a: "96k" },
  { h: 720, v: "1000k", a: "128k" },
];

for (const file of files) {
  if (!existsSync(file)) throw new Error(`not found: ${file}`);
  const name = path.basename(file, ".mp4");
  const gop = fps(file) * 2;
  const audio = hasAudio(file);
  const x264 = ["-c:v", "libx264", "-profile:v", "main", "-preset", "slow", "-crf", "23", "-g", String(gop), "-keyint_min", String(gop), "-sc_threshold", "0"];

  // 1) Fallback MP4, rewritten in place.
  const tmp = `${file}.tmp.mp4`;
  run([
    "-i", file,
    "-vf", "scale=-2:'min(720,ih)':out_range=tv,format=yuv420p",
    ...x264, "-maxrate", "1000k", "-bufsize", "2000k",
    ...(audio ? ["-c:a", "aac", "-b:a", "128k", "-ac", "2"] : ["-an"]),
    "-movflags", "+faststart", tmp,
  ]);
  renameSync(tmp, file);

  // 2) HLS ladder.
  const outDir = path.join(path.dirname(file), "hls", name);
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  const split = LADDER.map((_, i) => `[v${i}]`).join("");
  const scales = LADDER.map((r, i) => `[v${i}]scale=-2:${r.h}:out_range=tv,format=yuv420p[o${i}]`).join(";");
  const args = ["-i", file, "-filter_complex", `[0:v]split=${LADDER.length}${split};${scales}`];
  LADDER.forEach((r, i) => {
    args.push("-map", `[o${i}]`, ...x264.map((a) => (a === "-c:v" ? `-c:v:${i}` : a)));
    args.push(`-maxrate:v:${i}`, r.v, `-bufsize:v:${i}`, `${parseInt(r.v) * 2}k`);
  });
  if (audio) LADDER.forEach((r, i) => args.push("-map", "0:a:0", `-c:a:${i}`, "aac", `-b:a:${i}`, r.a, "-ac", "2"));
  args.push(
    "-f", "hls", "-hls_time", "4", "-hls_playlist_type", "vod", "-hls_flags", "independent_segments",
    "-hls_segment_type", "fmp4", "-hls_fmp4_init_filename", "init.mp4",
    "-hls_segment_filename", path.join(outDir, "v%v/seg%03d.m4s"),
    "-master_pl_name", "master.m3u8",
    "-var_stream_map", LADDER.map((_, i) => (audio ? `v:${i},a:${i}` : `v:${i}`)).join(" "),
    path.join(outDir, "v%v/index.m3u8"),
  );
  run(args);
  console.log(`✓ ${file} → ${outDir}/master.m3u8`);
}
