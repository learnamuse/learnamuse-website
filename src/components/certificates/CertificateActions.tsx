"use client";

import { useEffect, useRef, useState } from "react";
import { Printer, LinkIcon, Share, Check } from "@/components/ui/icons";
import { pressable } from "@/components/ui/styles";

const btn = `inline-flex items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-bold text-ink hover:border-brand hover:bg-brand-soft ${pressable}`;

export type CertificateActionLabels = { print: string; copy: string; share: string; copied: string; copyFailed: string };

export function CertificateActions({
  url,
  title,
  text,
  labels,
}: {
  url: string;
  title: string;
  text: string;
  /** Dictionary certificate.actions. */
  labels: CertificateActionLabels;
}) {
  const [message, setMessage] = useState("");
  const [copied, setCopied] = useState(false);
  // Bumped on every flash so the confirmation re-animates even when the text is the same.
  const [flashId, setFlashId] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const flash = (m: string, ok = true) => {
    setMessage(m);
    setCopied(ok);
    setFlashId((n) => n + 1);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setMessage("");
      setCopied(false);
    }, 3000);
  };

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      flash(labels.copied);
    } catch {
      // Fallback for insecure contexts / old browsers.
      const ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      flash(ok ? labels.copied : labels.copyFailed, ok);
    }
  }

  async function share() {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === "AbortError") return;
      }
    }
    await copy();
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={() => window.print()} className={btn}>
        <Printer className="size-5 text-brand-strong" />
        {labels.print}
      </button>
      <button type="button" onClick={copy} className={`${btn} ${copied ? "border-brand bg-brand-soft" : ""}`}>
        <span key={copied ? "done" : "idle"} className={`inline-flex ${copied ? "icon-swap" : ""}`}>
          {copied ? <Check className="size-5 text-brand-strong" /> : <LinkIcon className="size-5 text-brand-strong" />}
        </span>
        {labels.copy}
      </button>
      <button type="button" onClick={share} className={btn}>
        <Share className="size-5 text-brand-strong" />
        {labels.share}
      </button>
      <p role="status" aria-live="polite" className="min-h-6 text-sm font-semibold text-brand-strong">
        {message && (
          <span key={flashId} className="motion-fade-in inline-flex items-center gap-1.5">
            <Check className="size-4" />
            {message}
          </span>
        )}
      </p>
    </div>
  );
}
