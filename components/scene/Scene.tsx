"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Character } from "./Character";
import { dolly, useExperience } from "@/lib/experience";
import { DESK_MIN } from "./layout";

const HOME_POS = new THREE.Vector3(0, 1.5, 7.2);
const HOME_TARGET = new THREE.Vector3(0, 1.3, 0);
const SCREEN_W = 1.28;
const SCREEN_H = 0.96;

// Moves the camera from its home framing to just in front of the screen, following
// dolly.value (0..1, eased by the experience store). At 1 the screen overfills the view.
function CameraRig({ screenRef }: { screenRef: React.RefObject<THREE.Mesh | null> }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const v = useMemo(
    () => ({ center: new THREE.Vector3(), normal: new THREE.Vector3(), end: new THREE.Vector3(), target: new THREE.Vector3(), q: new THREE.Quaternion() }),
    [],
  );

  useFrame(() => {
    const p = dolly.value;
    const screen = screenRef.current;
    if (!screen || p === 0) {
      camera.position.copy(HOME_POS);
      camera.lookAt(HOME_TARGET);
      return;
    }
    screen.getWorldPosition(v.center);
    v.normal.set(0, 0, 1).applyQuaternion(screen.getWorldQuaternion(v.q));
    // Distance at which the screen covers the whole view, then a bit closer.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const dist = 0.86 * Math.min(SCREEN_H / (2 * tan), SCREEN_W / (2 * tan * camera.aspect));
    v.end.copy(v.center).addScaledVector(v.normal, dist);
    camera.position.lerpVectors(HOME_POS, v.end, p);
    v.target.lerpVectors(HOME_TARGET, v.center, p);
    camera.lookAt(v.target);
  });
  return null;
}

// Light-panel studio: shown while the HDRI downloads, so the character is never unlit.
function Studio() {
  return (
    <Environment resolution={256} frames={1}>
      <Lightformer form="rect" intensity={3} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 4, 1]} />
      <Lightformer form="rect" intensity={2} position={[-5, 1.5, 1]} rotation-y={Math.PI / 2} scale={[6, 2.5, 1]} />
      <Lightformer form="rect" intensity={1.2} position={[5, 1.5, 1]} rotation-y={-Math.PI / 2} scale={[6, 2.5, 1]} />
      <Lightformer form="ring" intensity={1} position={[0, 1, -6]} scale={4} />
    </Environment>
  );
}

// Main lighting and reflections from a self-hosted HDRI (see CREDITS.md). It is fetched
// at runtime, not bundled, and never drawn as the background: the CSS gradient stays.
function HdriLighting() {
  return (
    <Suspense fallback={<Studio />}>
      <Environment files="/hdri/moon_lab_1k.hdr" environmentIntensity={1} />
    </Suspense>
  );
}

// Drawing stops while nothing of the scene can be seen: the tab is hidden, the hero is
// scrolled out of view, or the content panel covers it (the last frame stays on screen).
function useActive(host: React.RefObject<HTMLDivElement | null>) {
  const { phase } = useExperience();
  const [visible, setVisible] = useState(true);
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting));
    if (host.current) io.observe(host.current);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      io.disconnect();
    };
  }, [host]);
  return visible && onScreen && phase !== "viewing";
}

export default function Scene() {
  const screenRef = useRef<THREE.Mesh>(null);
  const host = useRef<HTMLDivElement>(null);
  const active = useActive(host);
  // Phones get a lighter canvas: at most 1.5 device pixels per CSS pixel.
  const [maxDpr] = useState(() => (window.innerWidth < DESK_MIN ? 1.5 : 2));
  return (
    <div ref={host} className="absolute inset-0">
      <Canvas
        dpr={[1, maxDpr]}
        frameloop={active ? "always" : "never"}
        gl={{ antialias: true, alpha: true }}
        camera={{ fov: 28, position: [0, 1.5, 7.2], near: 0.1, far: 50 }}
      >
        <CameraRig screenRef={screenRef} />
        {/* Key/fill/rim are secondary now: the HDRI does most of the lighting. */}
        <ambientLight intensity={0.15} />
        <directionalLight position={[-3, 5, 4]} intensity={0.9} color="#fff4e8" />
        <directionalLight position={[4, 2, -3]} intensity={0.5} color="#dfe8ff" />
        {/* Subtle cool rim from behind, so edges separate from the grey backdrop. */}
        <directionalLight position={[-3.5, 3, -4]} intensity={0.8} color="#d6e4ff" />
        <HdriLighting />
        <Character screenRef={screenRef} />
      </Canvas>
    </div>
  );
}
