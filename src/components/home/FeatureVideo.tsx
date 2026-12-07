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
 */
export function FeatureVideo({
  src,
  poster,
  labels,
  className = "",
  buttonClassName = "",
}: {
  src: string;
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
    if (reduce.matches) userPaused.current = true;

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
  }, []);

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
