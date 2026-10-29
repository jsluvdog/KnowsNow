import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ACCENT } from "../face";
import { CREAM_DARK, Cream, type Gaze } from "./shared";

// Variant 4: a small friendly bell/egg body in the bezel's cream plastic, on two stubby
// legs, with the head floating above it (no neck). Narrow at the top (about 45% of the
// head's width), wide at the bottom (about 80%), a softly flattened chest, one seam, one
// mint dot, and a faint mint light in the gap under the head.

const BODY_BOTTOM = 0.14;
const SEAM_Y = 0.3;
const GAP_Y = 1.1; // centre of the gap between the body top (0.97) and the head (1.23)

// Smooth minimum, so the flattened chest blends into the curve without a crease.
const smin = (a: number, b: number, k: number) => -k * Math.log(Math.exp(-a / k) + Math.exp(-b / k));

function bellGeometry() {
  const curve = new THREE.SplineCurve(
    [
      [0.001, BODY_BOTTOM], [0.475, BODY_BOTTOM + 0.011], [0.59, 0.207], [0.622, 0.293],
      [0.58, 0.445], [0.485, 0.617], [0.39, 0.77], [0.295, 0.884], [0.152, 0.956], [0.001, 0.97],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
  );
  const g = new THREE.LatheGeometry(curve.getPoints(64), 128);
  // Press the front gently flat around chest height.
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const w = THREE.MathUtils.smoothstep(y, 0.34, 0.52) * (1 - THREE.MathUtils.smoothstep(y, 0.64, 0.82));
    const z = p.getZ(i);
    if (w > 0 && z > 0) p.setZ(i, THREE.MathUtils.lerp(z, smin(z, 0.48, 0.06), w * 0.55));
  }
  g.computeVertexNormals();
  return g;
}

// Faint mint light for the gap under the head: brightest in a soft ring.
function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, "rgba(143,242,204,0.0)");
  g.addColorStop(0.45, "rgba(143,242,204,0.55)");
  g.addColorStop(1, "rgba(143,242,204,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function Leg({ legRef, x }: { legRef: React.RefObject<THREE.Group | null>; x: number }) {
  return (
    <group ref={legRef} position={[x, 0, 0]}>
      <mesh position={[0, 0.15, 0]}>
        <capsuleGeometry args={[0.095, 0.06, 8, 20]} />
        <Cream color={CREAM_DARK} />
      </mesh>
      <mesh position={[0, 0.075, 0.1]} scale={[1, 0.56, 1.28]}>
        <sphereGeometry args={[0.15, 32, 24]} />
        <Cream />
      </mesh>
    </group>
  );
}

export function BellBot({ gaze }: { gaze?: Gaze }) {
  const body = useRef<THREE.Group>(null!);
  const left = useRef<THREE.Group>(null);
  const right = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null!);
  const bell = useMemo(bellGeometry, []);
  const haloTex = useMemo(haloTexture, []);
  const still = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  const shift = useRef(0);

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime;
    // Weight swap: every ~3.5s the body eases onto the other foot.
    const target = still ? 0 : Math.sign(Math.sin((t * Math.PI) / 3.5)) || 1;
    shift.current += (target - shift.current) * Math.min(1, delta * 2.2);
    const w = shift.current; // -1 on the left foot .. 1 on the right
    // Counter-lean toward the cursor, plus the small sway from the weight shift.
    const gx = gaze?.x ?? 0;
    const gy = gaze?.y ?? 0;
    body.current.rotation.z = -gx * 0.05 - w * 0.018;
    body.current.rotation.x = -gy * 0.03;
    body.current.position.x = w * 0.012;
    if (left.current && right.current) {
      left.current.position.y = Math.max(0, w) * 0.014; // the unweighted foot lifts a touch
      right.current.position.y = Math.max(0, -w) * 0.014;
    }
    const mat = halo.current.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.5 + Math.sin(t * 0.9) * 0.08;
  });

  return (
    <>
      <Leg legRef={left} x={-0.27} />
      <Leg legRef={right} x={0.27} />
      {/* Body pivots near its base so leaning reads as weight, not a wobble. */}
      <group ref={body} position={[0, BODY_BOTTOM, 0]}>
        <group position={[0, -BODY_BOTTOM, 0]}>
          <mesh geometry={bell}>
            <Cream />
          </mesh>
          <mesh position={[0, SEAM_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.624, 0.0045, 8, 128]} />
            <meshStandardMaterial color="#b9b09d" roughness={0.7} />
          </mesh>
          <mesh position={[0.1, 0.6, 0.5]}>
            <sphereGeometry args={[0.017, 16, 16]} />
            <meshBasicMaterial color={ACCENT} toneMapped={false} />
          </mesh>
        </group>
      </group>
      {/* Faint mint light in the gap between body and floating head */}
      <mesh position={[0, GAP_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.2, 0.008, 10, 64]} />
        <meshBasicMaterial color={new THREE.Color(ACCENT).multiplyScalar(1.3)} toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={[0, GAP_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.75, 0.75]} />
        <meshBasicMaterial map={haloTex} transparent opacity={0.5} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}
