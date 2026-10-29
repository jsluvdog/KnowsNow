import { RoundedBox } from "@react-three/drei";
import { ACCENT } from "../face";
import { AMBER, GRAPHITE_LIGHT, Led, Matte, NECK_TOP, Seam } from "./shared";

// Variant 1: a slim shoulders bust, about 60% of the head's width, on a low plinth.
// A clear shoulder line, a tapered chest and a small chest panel with three lights.
export function SlimBust() {
  return (
    <>
      {/* Plinth */}
      <mesh position={[0, 0.025, 0]}>
        <cylinderGeometry args={[0.44, 0.46, 0.05, 48]} />
        <Matte color="#26282c" />
      </mesh>
      {/* Chest */}
      <RoundedBox args={[0.78, 0.6, 0.44]} radius={0.14} smoothness={5} position={[0, 0.35, 0]}>
        <Matte />
      </RoundedBox>
      {/* Shoulders: wider than the chest so the shoulder line reads */}
      <RoundedBox args={[0.98, 0.26, 0.5]} radius={0.12} smoothness={5} position={[0, 0.68, 0]}>
        <Matte />
      </RoundedBox>
      <Seam position={[0, 0.62, 0.251]} size={[0.62, 0.008, 0.006]} />
      <Seam position={[0, 0.2, 0.222]} size={[0.008, 0.24, 0.01]} />
      {/* Chest panel */}
      <RoundedBox args={[0.3, 0.15, 0.02]} radius={0.02} smoothness={3} position={[0.12, 0.44, 0.222]}>
        <Matte color={GRAPHITE_LIGHT} roughness={0.6} />
      </RoundedBox>
      <Led position={[0.04, 0.44, 0.236]} />
      <Led position={[0.09, 0.44, 0.236]} color="#4f8f78" />
      <Led position={[0.14, 0.44, 0.236]} color={AMBER} size={0.013} />
      <Seam position={[0.21, 0.44, 0.234]} size={[0.06, 0.008, 0.006]} />
      {/* Neck with a collar */}
      <mesh position={[0, 1.0, 0]}>
        <cylinderGeometry args={[0.1, 0.12, NECK_TOP - 0.8, 32]} />
        <Matte />
      </mesh>
      <mesh position={[0, 0.82, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.13, 0.022, 12, 40]} />
        <Matte color="#26282c" />
      </mesh>
      <Led position={[-0.3, 0.72, 0.25]} color={ACCENT} size={0.012} />
    </>
  );
}
