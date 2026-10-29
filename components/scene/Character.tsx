"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { ACCENT, FACE_H, FACE_W, drawFace } from "./face";
import { IDLE_AFTER_MS, attachPointer, lookAt, pointer } from "./gaze";
import { dolly } from "@/lib/experience";
import { tuning } from "@/lib/tuning";
import { getIntroStage, introClock, introScale, sceneReady } from "@/lib/intro";
import { CHAR_OFFSET_X, DESK_MIN } from "./layout";
import { BASES, readBaseId } from "./bases";

// The whole character lives here so a real .glb can replace it later.

const CREAM = "#e7e1d3";
const CREAM_DARK = "#d9d2c2";
const GRAPHITE = "#303238";
const HEAD_CENTER = new THREE.Vector3(0, 1.86, 0.5);

// A plane whose centre bulges forward, like curved CRT glass.
function bulgedPlane(w: number, h: number, bulge: number, seg = 32) {
  const g = new THREE.PlaneGeometry(w, h, seg, seg);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const nx = p.getX(i) / (w / 2);
    const ny = p.getY(i) / (h / 2);
    p.setZ(i, bulge * (1 - nx * nx) * (1 - ny * ny));
  }
  g.computeVertexNormals();
  return g;
}

// Soft diagonal highlight for the screen glass.
function reflectionTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, "rgba(255,255,255,0.6)");
  g.addColorStop(0.4, "rgba(255,255,255,0.15)");
  g.addColorStop(0.7, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  // Fade every edge out so the highlight has no visible border.
  const mask = ctx.createRadialGradient(40, 40, 0, 40, 40, 90);
  mask.addColorStop(0, "rgba(0,0,0,1)");
  mask.addColorStop(1, "rgba(0,0,0,0)");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Soft elliptical shadow on the floor under the body.
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(20,24,33,0.55)");
  g.addColorStop(0.55, "rgba(20,24,33,0.25)");
  g.addColorStop(1, "rgba(20,24,33,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Click reaction: tapping the character turns the eyes into pixel hearts for a moment.
const HEART_POP_MS = 320; // scale up past full size, then settle
const HEART_HOLD_MS = 1300; // hearts visible (including the pop)
const HEART_BLINK_MS = 160; // the eyes come back with one blink
// Clicks on these never count as touching the character.
const UI_SELECTOR = 'a, button, input, label, [role="radio"], [role="radiogroup"], #bubbles, header, #panel, .greeting-slot';

const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
function heartScale(ms: number) {
  if (ms < 180) return 0.35 + 0.83 * easeOut(ms / 180);
  if (ms < HEART_POP_MS) return 1.18 - 0.18 * easeOut((ms - 180) / (HEART_POP_MS - 180));
  return 1;
}

type Spring = { x: number; y: number; vx: number; vy: number };
function stepSpring(s: Spring, tx: number, ty: number, k: number, c: number, dt: number) {
  s.vx += (k * (tx - s.x) - c * s.vx) * dt;
  s.vy += (k * (ty - s.y) - c * s.vy) * dt;
  s.x += s.vx * dt;
  s.y += s.vy * dt;
}

export function Character({ screenRef }: { screenRef: React.RefObject<THREE.Mesh | null> }) {
  const root = useRef<THREE.Group>(null!);
  const head = useRef<THREE.Group>(null!);
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const width = useThree((s) => s.size.width);
  const offsetX = width >= DESK_MIN ? CHAR_OFFSET_X : 0;

  const geo = useMemo(
    () => ({
      screen: bulgedPlane(1.28, 0.96, 0.045),
      glass: bulgedPlane(1.28, 0.96, 0.05),
    }),
    [],
  );

  const face = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = FACE_W;
    canvas.height = FACE_H;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return { ctx: canvas.getContext("2d")!, tex };
  }, []);
  const reflection = useMemo(reflectionTexture, []);
  const shadow = useMemo(shadowTexture, []);
  // The body under the head is swappable (?base=1|2|3); the head never changes.
  const base = useMemo(() => BASES[readBaseId()], []);

  useEffect(() => attachPointer(), []);

  // The canvas ignores pointer events (the UI sits on top of it), so clicks and hover are
  // read at the window and tested with a raycast against the character's own meshes.
  const heartAt = useRef<number | null>(null);
  const reducedMotion = useMemo(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);
  useEffect(() => {
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const hitsCharacter = (e: PointerEvent) => {
      if (dolly.value > 0) return false;
      if ((e.target as Element | null)?.closest?.(UI_SELECTOR)) return false;
      const rect = gl.domElement.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return false;
      ndc.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      // Shadows, glows and the screen glass do not write depth; they are not "the character".
      return ray
        .intersectObject(root.current, true)
        .some((h) => ((h.object as THREE.Mesh).material as THREE.Material | undefined)?.depthWrite !== false);
    };
    const onDown = (e: PointerEvent) => {
      const stage = getIntroStage();
      if (stage !== "off" && stage !== "done") return; // this click is skipping the intro
      if (!hitsCharacter(e)) return;
      const now = performance.now();
      const h = heartAt.current;
      const showing = h !== null && now - h < HEART_HOLD_MS;
      // Clicking again restarts the hold; it never stacks or replays the pop mid-way.
      heartAt.current = showing ? now - Math.min(now - h!, HEART_POP_MS) : now;
    };
    let frame = 0;
    let last: PointerEvent | null = null;
    const onMove = (e: PointerEvent) => {
      last = e;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (last) document.documentElement.classList.toggle("over-character", hitsCharacter(last));
      });
    };
    const onLeave = () => document.documentElement.classList.remove("over-character");
    // Capture phase: runs before the intro's own skip listener sees the same click.
    window.addEventListener("pointerdown", onDown, { capture: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      cancelAnimationFrame(frame);
      onLeave();
    };
  }, [camera, gl]);

  const motion = useRef({
    head: { x: 0, y: 0, vx: 0, vy: 0 } as Spring,
    eyes: { x: 0, y: 0, vx: 0, vy: 0 } as Spring,
    blinkAt: 0,
    nextBlink: 2,
    doubleBlink: false,
    time: 0,
  });
  const tmp = useMemo(() => new THREE.Vector3(), []);
  const screenMat = useRef<THREE.MeshBasicMaterial>(null!);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30);
    const m = motion.current;
    // Own running time: the scene's clock restarts at 0 whenever drawing pauses and
    // resumes (hidden tab, panel open), which would put blink times in the "future".
    m.time += dt;
    const t = m.time;
    sceneReady();

    // CRT power-on (see lib/intro.ts): a flickering line while waiting, then the screen
    // opens, flickers, and the eyes open and blink once.
    let boot: { band: number; flash: number } | undefined;
    let introOpen: number | null = null;
    const sc = introClock.screenStart;
    if (getIntroStage() === "wait" && sc === null) {
      boot = { band: 0.012, flash: 0.55 + Math.random() * 0.45 };
      introOpen = 0;
    } else if (sc !== null && sc !== -Infinity) {
      const s = (performance.now() - sc) / introScale();
      if (s < 450) {
        const p = s / 450;
        boot = { band: Math.max(0.012, 1 - Math.pow(1 - p, 3)), flash: 0.9 - 0.55 * p };
        introOpen = 0;
      } else if (s < 750) {
        boot = { band: 1, flash: Math.random() < 0.4 ? 0.18 + Math.random() * 0.22 : 0 };
        introOpen = 0;
      } else if (s < 900) introOpen = (s - 750) / 150;
      else if (s < 1150) introOpen = 1;
      else if (s < 1310) introOpen = Math.abs(1 - 2 * ((s - 1150) / 160));
      else if (s < 1400) introOpen = 1;
      if (introOpen !== null) m.nextBlink = t + 3; // regular blinking resumes afterwards
    }

    // Hearts after a click: pop, hold, then the eyes come back with one blink. Gaze keeps
    // following the cursor throughout; the hearts sit where the eyes would.
    let heart: number | undefined;
    let heartOpen: number | null = null;
    const ha = heartAt.current;
    if (ha !== null) {
      const s = (performance.now() - ha) / introScale();
      if (s < HEART_HOLD_MS) heart = reducedMotion ? 1 : heartScale(s);
      else if (s < HEART_HOLD_MS + HEART_BLINK_MS && !reducedMotion) heartOpen = (s - HEART_HOLD_MS) / HEART_BLINK_MS;
      else heartAt.current = null;
      m.nextBlink = Math.max(m.nextBlink, t + 1.5);
    }

    // Target: where the pointer is relative to the head on screen, or a slow wander.
    let tx: number;
    let ty: number;
    if (dolly.value > 0 || introOpen !== null) {
      // Face the camera squarely while it moves into the screen or powers on.
      tx = 0;
      ty = 0;
    } else if (!lookAt.el && performance.now() - pointer.lastMove > IDLE_AFTER_MS) {
      // Reduced motion: no wandering; the character simply looks ahead.
      tx = reducedMotion ? 0 : Math.sin(t * 0.31) * 0.45 + Math.sin(t * 0.13) * 0.2;
      ty = reducedMotion ? 0 : Math.sin(t * 0.23) * 0.3;
    } else {
      const rect = gl.domElement.getBoundingClientRect();
      let sx = pointer.x;
      let sy = pointer.y;
      if (lookAt.el) {
        // The start of the line being typed, where a reader's eyes would be.
        const r = lookAt.el.getBoundingClientRect();
        sx = r.left + Math.min(r.width, 160) / 2;
        sy = r.top + r.height / 2;
      }
      const px = ((sx - rect.left) / rect.width) * 2 - 1;
      const py = -(((sy - rect.top) / rect.height) * 2 - 1);
      root.current.localToWorld(tmp.copy(HEAD_CENTER)).project(camera);
      tx = THREE.MathUtils.clamp((px - tmp.x) / 0.9, -1, 1);
      ty = THREE.MathUtils.clamp((py - tmp.y) / 0.9, -1, 1);
    }

    stepSpring(m.head, tx, ty, 40, 10, dt);
    stepSpring(m.eyes, tx, ty, 140, 22, dt);
    const tc = tuning.get().character;
    head.current.rotation.y = m.head.x * THREE.MathUtils.degToRad(tc.maxYaw);
    head.current.rotation.x = -m.head.y * THREE.MathUtils.degToRad(tc.maxPitch);
    // A floating head (no neck) bobs slowly, about 5px; otherwise just a breath.
    const bob = "bob" in base ? base.bob : 0;
    head.current.position.y = reducedMotion ? 1.18 : 1.18 + (bob ? Math.sin(t * 0.9) * bob : Math.sin(t * 1.3) * 0.006);

    // Blink every few seconds, sometimes twice.
    if (t > m.nextBlink) {
      m.blinkAt = t;
      m.doubleBlink = !m.doubleBlink && Math.random() < 0.18;
      m.nextBlink = t + (m.doubleBlink ? 0.28 : 2.5 + Math.random() * 4);
    }
    const b = (t - m.blinkAt) / 0.16;
    const open = introOpen ?? heartOpen ?? (b < 1 ? Math.abs(1 - 2 * b) : 1);

    drawFace(face.ctx, {
      gazeX: m.eyes.x + (reducedMotion ? 0 : Math.sin(t * 1.7) * 0.03),
      gazeY: m.eyes.y + (reducedMotion ? 0 : Math.sin(t * 1.1) * 0.03),
      open,
      t,
      light: THREE.MathUtils.smoothstep(dolly.value, 0.35, 0.95),
      glow: tc.eyeGlow,
      boot,
      heart,
    });
    face.tex.needsUpdate = true;
    screenMat.current.color.setScalar(tc.screenBrightness - 0.3 * dolly.value);
  });

  return (
    <group ref={root} position={[offsetX, 0, 0]}>
      <base.Body gaze={motion.current.head} />

      {/* Pivot at the top of the neck so the head turns naturally. */}
      <group ref={head} position={[0, 1.18, 0]}>
        <group position={[0, 0.68, 0]}>
          <RoundedBox args={[1.62, 1.26, 0.92]} radius={0.16} smoothness={5}>
            <meshPhysicalMaterial color={CREAM} roughness={0.48} clearcoat={0.25} clearcoatRoughness={0.4} />
          </RoundedBox>
          <RoundedBox args={[1.18, 0.92, 0.7]} radius={0.2} smoothness={4} position={[0, 0.02, -0.62]}>
            <meshStandardMaterial color={CREAM_DARK} roughness={0.6} />
          </RoundedBox>
          {/* Vent slits on top. */}
          {[-0.16, -0.08, 0, 0.08, 0.16].map((z) => (
            <mesh key={z} position={[0, 0.631, z]}>
              <boxGeometry args={[0.56, 0.004, 0.026]} />
              <meshStandardMaterial color={GRAPHITE} roughness={0.9} />
            </mesh>
          ))}

          {/* Screen: dark surround, face texture, curved glass, reflection. */}
          <RoundedBox args={[1.36, 1.0, 0.06]} radius={0.05} smoothness={4} position={[0, 0.06, 0.45]}>
            <meshStandardMaterial color="#17191d" roughness={0.7} />
          </RoundedBox>
          <mesh ref={screenRef} geometry={geo.screen} position={[0, 0.06, 0.482]}>
            <meshBasicMaterial ref={screenMat} map={face.tex} transparent toneMapped={false} color={[1.25, 1.25, 1.25]} />
          </mesh>
          <mesh geometry={geo.glass} position={[0, 0.06, 0.488]}>
            <meshPhysicalMaterial
              color="#ffffff"
              transparent
              opacity={0.05}
              roughness={0.05}
              clearcoat={1}
              envMapIntensity={2}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[-0.28, 0.26, 0.536]}>
            <planeGeometry args={[0.7, 0.5]} />
            <meshBasicMaterial map={reflection} transparent opacity={0.35} depthWrite={false} />
          </mesh>

          {/* Chin details: two knobs and a power light. */}
          {[-0.62, -0.5].map((x) => (
            <mesh key={x} position={[x, -0.535, 0.47]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.035, 0.035, 0.04, 24]} />
              <meshStandardMaterial color={GRAPHITE} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0.62, -0.535, 0.462]}>
            <sphereGeometry args={[0.018, 16, 16]} />
            <meshBasicMaterial color={ACCENT} toneMapped={false} />
          </mesh>
        </group>
      </group>

      <mesh position={[0, 0.002, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={base.shadow} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
    </group>
  );
}
