"use client";

import React, { useMemo } from "react";
import katex from "katex";

/** Renders real KaTeX output so the marketing mockups are typeset, not faked. */
export function TeX({
  math,
  display = false,
  className = "",
}: {
  math: string;
  display?: boolean;
  className?: string;
}) {
  const html = useMemo(
    () =>
      katex.renderToString(math, {
        displayMode: display,
        throwOnError: false,
        output: "html",
      }),
    [math, display]
  );

  return (
    <span
      className={className}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** The TeX-style wordmark: Tₑxy with the lowered E, a nod to Knuth's logo. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display tracking-[-0.01em] leading-none ${className}`} aria-label="Texy">
      T
      <span className="relative inline-block" style={{ top: "0.2em", marginLeft: "-0.06em", marginRight: "-0.04em" }}>
        e
      </span>
      xy
    </span>
  );
}

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-[8px] bg-neutral-950 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(0,0,0,0.2)]"
      style={{ width: size, height: size }}
    >
      <span className="font-display italic leading-none" style={{ fontSize: size * 0.68, marginTop: size * 0.04 }}>
        T
      </span>
    </span>
  );
}
