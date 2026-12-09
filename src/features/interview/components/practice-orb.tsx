import { useEffect, useRef } from "react";

import { cn } from "@/lib/utils";
import "./practice-orb.css";

export type OrbMode = "idle" | "speaking" | "listening" | "thinking";

/**
 * The orb of the hands-free practice. `getLevel` (0 to 1) is read every
 * animation frame and written to the `--orb-level` CSS variable: no React
 * render per frame. Rises quickly with the sound, settles slowly. With
 * `onTap` it is a button (« Touchez pour écouter »), otherwise decoration.
 */
export function PracticeOrb({
  mode,
  getLevel,
  onTap,
  label,
  className,
}: Readonly<{
  mode: OrbMode;
  getLevel: () => number;
  onTap?: () => void;
  label?: string;
  className?: string;
}>) {
  const ref = useRef<HTMLElement | null>(null);
  const levelRef = useRef(getLevel);
  useEffect(() => {
    levelRef.current = getLevel;
  });

  useEffect(() => {
    let frame = 0;
    let smooth = 0;
    const tick = () => {
      const raw = Math.max(0, Math.min(1, levelRef.current() || 0));
      smooth = raw > smooth ? smooth * 0.4 + raw * 0.6 : smooth * 0.88 + raw * 0.12;
      ref.current?.style.setProperty("--orb-level", smooth.toFixed(3));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  const layers = (
    <>
      <span className="practice-orb__glow" />
      <span className="practice-orb__body">
        <span className="practice-orb__cloud practice-orb__cloud--a" />
        <span className="practice-orb__cloud practice-orb__cloud--b" />
        <span className="practice-orb__cloud practice-orb__cloud--c" />
      </span>
    </>
  );

  if (onTap) {
    return (
      <button
        ref={(el) => {
          ref.current = el;
        }}
        type="button"
        data-mode={mode}
        aria-label={label}
        onClick={onTap}
        className={cn(
          "practice-orb block focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-whatsapp/40",
          className,
        )}
      >
        {layers}
      </button>
    );
  }
  return (
    <div
      ref={(el) => {
        ref.current = el;
      }}
      data-mode={mode}
      aria-hidden
      className={cn("practice-orb", className)}
    >
      {layers}
    </div>
  );
}
