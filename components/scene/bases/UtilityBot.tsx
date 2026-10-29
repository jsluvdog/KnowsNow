import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { ACCENT } from "../face";
import { AMBER, GRAPHITE_LIGHT, Led, Matte, NECK_TOP, Seam } from "./shared";

const TREAD = "#1b1c1f";
const HUB = "#4a4d55";

// One slim jointed arm hanging from a shoulder; it sways slowly forward and back.
function Arm({ side, phase }: { side: 1 | -1; phase: number }) {
  const upper = useRef<THREE.Group>(null!);
  const fore = useRef<THREE.Group>(null!);
  const still = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );
  useFrame(({ clock }) => {
    if (still) return;
    const t = clock.elapsedTime * 0.8 + phase;
    upper.current.rotation.x = Math.sin(t) * 0.12;
    fore.current.rotation.x = -0.28 + Math.sin(t - 0.6) * 0.1;
  });
  return (
    <group position={[side * 0.53, 0.82, 0]}>
      <mesh>
        <sphereGeometry args={[0.075, 24, 24]} />
        <Matte color={GRAPHITE_LIGHT} roughness={0.6} />
      </mesh>
      <group ref={upper} rotation={[0, 0, side * 0.12]}>
        <mesh position={[0, -0.13, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.26, 16]} />
          <Matte />
        </mesh>
        <group ref={fore} position={[0, -0.27, 0]} rotation={[-0.28, 0, 0]}>
          <mesh>
            <sphereGeometry args={[0.052, 20, 20]} />
            <Matte color={GRAPHITE_LIGHT} roughness={0.6} />
          </mesh>
          <mesh position={[0, -0.12, 0]}>
            <cylinderGeometry args={[0.034, 0.04, 0.22, 16]} />
            <Matte />
          </mesh>
          {/* Two-finger grip */}
          {[-1, 1].map((f) => (
            <mesh key={f} position={[f * 0.022, -0.26, 0.01]} rotation={[0, 0, f * 0.18]}>
              <boxGeometry args={[0.018, 0.07, 0.03]} />
              <Matte color={GRAPHITE_LIGHT} roughness={0.6} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

// One tracked wheel unit: a rubber loop with three hubs showing on its outer face.
function Track({ side }: { side: 1 | -1 }) {
  return (
    <group position={[side * 0.33, 0.13, 0]}>
      <RoundedBox args={[0.22, 0.26, 0.86]} radius={0.11} smoothness={6}>
        <Matte color={TREAD} roughness={0.95} />
      </RoundedBox>
      {[-0.28, 0, 0.28].map((z) => (
        <mesh key={z} position={[side * 0.112, 0, z]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.085, 0.085, 0.012, 32]} />
          <Matte color={HUB} roughness={0.5} />
        </mesh>
      ))}
      <Seam position={[0, 0.131, 0]} size={[0.16, 0.004, 0.62]} />
    </group>
  );
}

// Variant 2: a compact utility robot. A boxy rounded torso narrower than the head, a
// tracked base, and two slim jointed arms.
export function UtilityBot() {
  return (
    <>
      <Track side={-1} />
      <Track side={1} />
      {/* Chassis between the tracks */}
      <RoundedBox args={[0.48, 0.14, 0.62]} radius={0.05} smoothness={4} position={[0, 0.24, 0]}>
        <Matte color="#26282c" />
      </RoundedBox>
      {/* Torso */}
      <RoundedBox args={[0.98, 0.62, 0.62]} radius={0.14} smoothness={5} position={[0, 0.61, 0]}>
        <Matte />
      </RoundedBox>
      <Seam position={[0, 0.4, 0.312]} size={[0.8, 0.006, 0.008]} />
      {/* Front panel: speaker slits on the left, indicator row on the right */}
      <RoundedBox args={[0.6, 0.26, 0.02]} radius={0.035} smoothness={3} position={[0, 0.66, 0.312]}>
        <Matte color={GRAPHITE_LIGHT} roughness={0.6} />
      </RoundedBox>
      {[0.71, 0.66, 0.61].map((y) => (
        <Seam key={y} position={[-0.14, y, 0.324]} size={[0.18, 0.012, 0.006]} />
      ))}
      <Led position={[0.1, 0.66, 0.326]} />
      <Led position={[0.15, 0.66, 0.326]} color="#4f8f78" />
      <Led position={[0.2, 0.66, 0.326]} color={AMBER} size={0.013} />
      {/* Neck with a collar */}
      <mesh position={[0, 1.06, 0]}>
        <cylinderGeometry args={[0.09, 0.1, NECK_TOP - 0.92, 24]} />
        <Matte />
      </mesh>
      <mesh position={[0, 0.93, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.12, 0.02, 12, 40]} />
        <Matte color="#26282c" />
      </mesh>
      <Arm side={-1} phase={0} />
      <Arm side={1} phase={1.7} />
      <Led position={[-0.34, 0.85, 0.312]} color={ACCENT} size={0.012} />
    </>
  );
}
