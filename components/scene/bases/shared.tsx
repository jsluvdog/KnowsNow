// Pieces shared by the body variants. Everything here sits below the head's pivot
// (y = 1.18, see Character.tsx); the head itself never changes between variants.

import { ACCENT } from "../face";

export const GRAPHITE = "#303238";
export const GRAPHITE_LIGHT = "#3b3e45"; // panels, one step lighter than the body
export const SEAM = "#18191c";
export const AMBER = "#ffb454";

// Same plastic as the TV bezel, for bodies that match the head.
export const CREAM = "#e7e1d3";
export const CREAM_DARK = "#d4ccbb";

export const NECK_TOP = 1.2; // the head pivots at 1.18; necks overlap it slightly

/** Matte graphite, the body material for every variant. */
export function Matte({ color = GRAPHITE, roughness = 0.82 }: { color?: string; roughness?: number }) {
  return <meshStandardMaterial color={color} roughness={roughness} metalness={0.05} />;
}

/** The bezel's cream plastic: soft satin with a light clearcoat. */
export function Cream({ color = CREAM }: { color?: string }) {
  return <meshPhysicalMaterial color={color} roughness={0.48} clearcoat={0.25} clearcoatRoughness={0.4} />;
}

/** The gaze spring the head follows (x: -1 left .. 1 right, y: -1 down .. 1 up). */
export type Gaze = { x: number; y: number };

/** A thin recessed line on a surface (a box this thin reads as a panel seam). */
export function Seam({ position, size }: { position: [number, number, number]; size: [number, number, number] }) {
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={SEAM} roughness={0.9} />
    </mesh>
  );
}

/** A small indicator light. It is unlit by the scene, so it reads as glowing. */
export function Led({ position, color = ACCENT, size = 0.016 }: { position: [number, number, number]; color?: string; size?: number }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[size, 16, 16]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}
