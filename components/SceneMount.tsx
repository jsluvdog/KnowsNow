"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { can3D } from "@/lib/capability";
import { disableDolly } from "@/lib/experience";
import { sceneReady, useIntroStage, useSceneReady } from "@/lib/intro";
import { FlatCharacter } from "./FlatCharacter";
import { useI18n } from "./I18nProvider";
import { CHAR_OFFSET_X, DESK_MIN, unitPx } from "./scene/layout";

// The 3D layer is client-only and lazy-loaded so the HTML content paints first.
const Scene = dynamic(() => import("./scene/Scene"), { ssr: false });

const SCREEN_Y = 0.62; // world units the screen centre sits above the camera's aim point
const SCREEN_W = 1.2; // world units

// While the 3D scene loads during the opening sequence, a thin flickering line stands in
// for the character's screen, in the place the screen will appear.
function LoadingLine() {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState<{ x: number; y: number; w: number } | null>(null);
  useLayoutEffect(() => {
    const host = ref.current?.parentElement;
    if (!host) return;
    const place = () => {
      const { width, height } = host.getBoundingClientRect();
      const k = unitPx(height);
      const x = width / 2 + (window.innerWidth >= DESK_MIN ? CHAR_OFFSET_X * k : 0);
      setBox({ x, y: height / 2 - SCREEN_Y * k, w: SCREEN_W * k });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);
  return (
    <div
      ref={ref}
      className="crt-line absolute h-[2px] -translate-x-1/2 -translate-y-1/2"
      style={box ? { left: box.x, top: box.y, width: box.w } : { visibility: "hidden" }}
    />
  );
}

export function SceneMount() {
  const stage = useIntroStage();
  const ready = useSceneReady();
  const { t } = useI18n();
  // Decided after hydration (the server cannot know), before the 3D bundle is requested.
  const [mode, setMode] = useState<"3d" | "flat" | null>(null);
  useEffect(() => {
    if (can3D()) return setMode("3d");
    disableDolly();
    sceneReady(); // nothing to wait for: the intro goes straight to the bubbles
    setMode("flat");
  }, []);
  return (
    <div
      role="img"
      aria-label={t.character}
      className="flat-scene hero-fade pointer-events-none absolute inset-0"
    >
      {mode === "3d" && <Scene />}
      {mode === "flat" && <FlatCharacter />}
      {stage === "wait" && !ready && <LoadingLine />}
    </div>
  );
}
