"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { asset } from "@/lib/url";

/**
 * Narrated video with controls, streamed adaptively when an HLS version exists.
 *
 * - Safari / iOS (and any browser with native HLS): the .m3u8 is played directly.
 * - Other browsers: hls.js (light build) is loaded only when the player nears the viewport,
 *   and it downloads segments only after the visitor presses play. Quality follows the
 *   connection (270p → 720p), so playback starts fast and keeps going on slow networks.
 * - No HLS, or no MediaSource support, or hls.js fails: the progressive MP4 is used.
 */
export function VideoPlayer({
  src,
  hls,
  poster,
  className = "",
  label,
  width,
  height,
  children,
}: {
  /** Progressive MP4 (fallback). */
  src: string;
  /** HLS master playlist from hlsFor(src), if one was generated. */
  hls?: string;
  poster: string;
  className?: string;
  label?: string;
  width?: number;
  height?: number;
  /** Fallback content for browsers without <video>. */
  children?: ReactNode;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || !hls) return;
    const mp4 = asset(src);
    const stream = asset(hls);

    // Native HLS: Safari, iOS, recent Chrome on Android.
    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = stream;
      return;
    }
    if (!("MediaSource" in window || "ManagedMediaSource" in window)) return; // keep the MP4

    let destroyed = false;
    let instance: { destroy(): void } | undefined;
    let started = false;

    const attach = async () => {
      const { default: Hls } = await import("hls.js/light");
      // Already playing the MP4 (pressed play very early): leave it alone.
      if (destroyed || !Hls.isSupported() || !video.paused || video.currentTime > 0) return;
      const h = new Hls({ autoStartLoad: false, capLevelToPlayerSize: true, startLevel: -1 });
      instance = h;
      let fatal = 0;
      h.on(Hls.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && fatal++ < 3) {
          h.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR && fatal++ < 3) {
          h.recoverMediaError();
        } else {
          // Give up on streaming: fall back to the plain file at the same position.
          const t = video.currentTime;
          const wasPlaying = !video.paused;
          h.destroy();
          instance = undefined;
          video.src = mp4;
          video.currentTime = t;
          if (wasPlaying) video.play().catch(() => {});
        }
      });
      const begin = () => {
        if (started) return;
        started = true;
        h.startLoad();
      };
      video.addEventListener("play", begin, { once: true });
      h.loadSource(stream);
      h.attachMedia(video);
      if (!video.paused) begin();
    };

    // Load hls.js only when the player is close to the screen.
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        attach().catch(() => {});
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(video);

    return () => {
      destroyed = true;
      io.disconnect();
      instance?.destroy();
    };
  }, [src, hls]);

  return (
    <video
      ref={ref}
      controls
      preload="none"
      playsInline
      width={width}
      height={height}
      poster={asset(poster)}
      className={className}
      aria-label={label}
    >
      <source src={asset(src)} type="video/mp4" />
      {children}
    </video>
  );
}
