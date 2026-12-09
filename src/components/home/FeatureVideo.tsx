"use client";

import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/url";
import { Pause, Play } from "@/components/ui/icons";

/**
 * Silent looping background video for a home-page feature stage.
 *
 * - Plays only while at least a quarter of it is on screen; pauses off screen (saves battery/CPU).
 * - Reduced motion: never autoplays; the poster frame is shown and the button can start it.
 * - The visitor can pause/resume at any time (WCAG 2.2.2); that choice sticks while scrolling.
 * - preload="none": nothing but the small poster downloads until the video is about to play.
 * - Phones (< 640 px) get `phoneSrc`, a 540p copy about half the size. Make one with:
 *     ffmpeg -i x.mp4 -vf "scale=-2:540,format=yuv420p" -c:v libx264 -profile:v main \
 *       -preset slow -crf 27 -g 48 -an -movflags +faststart x-540.mp4
 * - Data Saver on, or a 2G-class connection: no autoplay (not 3G: Chrome reports "3g" from round-trip time
 *   alone, which also hits fast connections far from the CDN); the poster stays and the
 *   button can still start it.
 */
export function FeatureVideo({
  src,
  phoneSrc,
  poster,
  labels,
  className = "",
  buttonClassName = "",
}: {
  src: string;
  /** Smaller copy for phones (phoneVariantFor(src)). */
  phoneSrc?: string;
  poster: string;
  /** Accessible names for the pause/play button (dictionary home.play/pauseAnimation). */
  labels: { play: string; pause: string };
  className?: string;
  /** Extra classes for the pause/play button (e.g. which side it sits on). */
  buttonClassName?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const userPaused = useRef(false);
  const inView = useRef(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
      .connection;
    const slow = !!conn && (conn.saveData === true || /(^|-)2g$/.test(conn.effectiveType ?? ""));
    if (reduce.matches || slow) userPaused.current = true;
    if (phoneSrc && window.matchMedia("(max-width: 639px)").matches) video.src = asset(phoneSrc);

    const sync = () => {
      if (inView.current && !userPaused.current) video.play().catch(() => {});
      else video.pause();
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        inView.current = entry.isIntersecting;
        sync();
      },
      { threshold: 0.25 },
    );
    io.observe(video);
    return () => io.disconnect();
  }, [phoneSrc]);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) {
      userPaused.current = false;
      video.play().catch(() => {});
    } else {
      userPaused.current = true;
      video.pause();
    }
  };

  return (
    <>
      <video
        ref={ref}
        muted
        loop
        playsInline
        preload="none"
        poster={asset(poster)}
        aria-hidden="true"
        tabIndex={-1}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        className={className}
      >
        <source src={asset(src)} type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? labels.pause : labels.play}
        className={`absolute bottom-4 end-4 z-20 grid size-10 place-items-center rounded-full bg-white/75 text-ink shadow-card ring-1 ring-black/5 backdrop-blur-md transition hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:bottom-6 sm:end-6 ${buttonClassName}`}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
    </>
  );
}
