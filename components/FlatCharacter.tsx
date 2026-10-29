"use client";

import { useEffect, useRef } from "react";
import { IDLE_AFTER_MS } from "./scene/gaze";

// The character without WebGL: the same CRT head drawn with CSS, sized and placed like
// the 3D one (see scene/layout.ts; sizes are in cqh of the hero, 1 world unit = 27.86cqh).
// Script only writes where the pointer is (--gx/--gy, -1..1); the eye and head movement,
// blinking and idle wander are CSS transitions and animations (see .flat-char in globals.css).
export function FlatCharacter() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const head = el?.querySelector<HTMLElement>(".flat-head");
    if (!el || !head) return;
    let frame = 0;
    let idle = 0;
    let last = { x: 0, y: 0 };
    const goIdle = () => {
      el.dataset.idle = "";
      el.style.setProperty("--gx", "0");
      el.style.setProperty("--gy", "0");
    };
    const update = () => {
      frame = 0;
      const r = head.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      el.style.setProperty("--gx", clamp((last.x - cx) / (window.innerWidth * 0.4)).toFixed(3));
      el.style.setProperty("--gy", clamp((last.y - cy) / (window.innerHeight * 0.4)).toFixed(3));
    };
    const onMove = (e: PointerEvent) => {
      last = { x: e.clientX, y: e.clientY };
      delete el.dataset.idle;
      clearTimeout(idle);
      idle = window.setTimeout(goIdle, IDLE_AFTER_MS);
      if (!frame) frame = requestAnimationFrame(update);
    };
    goIdle();
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onMove);
      cancelAnimationFrame(frame);
      clearTimeout(idle);
    };
  }, []);

  return (
    <div ref={ref} className="flat-char">
      <div className="flat-shadow" />
      <div className="flat-foot" />
      <div className="flat-foot" />
      <div className="flat-body" />
      <div className="flat-ring" />
      <div className="flat-head">
        <div className="flat-screen">
          <div className="flat-face">
            <span className="flat-eye" />
            <span className="flat-eye" />
            <span className="flat-mouth" />
          </div>
        </div>
        <span className="flat-light" />
      </div>
    </div>
  );
}
