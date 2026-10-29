import { useMemo } from "react";
import * as THREE from "three";
import { ACCENT } from "../face";
import { AMBER, Led, Matte, NECK_TOP, SEAM } from "./shared";

const RING_R = 0.655;

// Soft mint spill on the floor around the pedestal's glowing ring.
function spillTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(128, 128, 60, 128, 128, 128);
  g.addColorStop(0, "rgba(143,242,204,0)");
  g.addColorStop(0.62, "rgba(143,242,204,0.5)");
  g.addColorStop(1, "rgba(143,242,204,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

// Variant 3: a desk stand. No torso: a thin neck with a hinge under the head, standing on
// a low round pedestal whose edge carries a soft glowing ring.
export function DeskStand() {
  const pedestal = useMemo(() => {
    const pts = [
      [0, 0], [0.6, 0], [0.64, 0.018], [0.665, 0.06], [0.645, 0.1], [0.59, 0.128], [0, 0.13],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 96);
  }, []);
  const spill = useMemo(spillTexture, []);
  return (
    <>
      <mesh geometry={pedestal}>
        <Matte roughness={0.55} />
      </mesh>
      {/* Glowing ring on the edge, with a fainter wider halo and a spill on the floor */}
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RING_R, 0.011, 12, 128]} />
        <meshBasicMaterial color={new THREE.Color(ACCENT).multiplyScalar(1.4)} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[RING_R, 0.03, 12, 128]} />
        <meshBasicMaterial color={ACCENT} transparent opacity={0.18} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 1.9]} />
        <meshBasicMaterial map={spill} transparent opacity={0.55} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {/* Groove seam on the top face, and two status lights */}
      <mesh position={[0, 0.131, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.42, 0.005, 8, 96]} />
        <meshStandardMaterial color={SEAM} roughness={0.9} />
      </mesh>
      <Led position={[0.2, 0.136, 0.4]} size={0.014} />
      <Led position={[0.26, 0.136, 0.38]} color={AMBER} size={0.012} />
      {/* Collar, thin stem, and a hinge knuckle under the head */}
      <mesh position={[0, 0.16, 0]}>
        <cylinderGeometry args={[0.1, 0.11, 0.06, 32]} />
        <Matte color="#26282c" />
      </mesh>
      <mesh position={[0, 0.61, 0]}>
        <cylinderGeometry args={[0.042, 0.048, 0.86, 20]} />
        <Matte />
      </mesh>
      <mesh position={[0, 1.08, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.065, 0.065, 0.2, 24]} />
        <Matte color="#26282c" />
      </mesh>
      <mesh position={[0, (1.08 + NECK_TOP) / 2, 0]}>
        <cylinderGeometry args={[0.05, 0.05, NECK_TOP - 1.08, 20]} />
        <Matte />
      </mesh>
    </>
  );
}
