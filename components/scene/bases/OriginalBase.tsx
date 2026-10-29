import { useMemo } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { Matte } from "./shared";

// The body before the redesign: a wide soft rounded block and a short neck.
export function OriginalBase() {
  const bust = useMemo(() => {
    const g = new RoundedBoxGeometry(1.7, 0.9, 0.8, 10, 0.32);
    g.translate(0, 0.45, 0);
    return g;
  }, []);
  return (
    <>
      <mesh geometry={bust}>
        <Matte roughness={0.85} />
      </mesh>
      <mesh position={[0, 1.04, 0]}>
        <cylinderGeometry args={[0.15, 0.17, 0.36, 32]} />
        <Matte roughness={0.85} />
      </mesh>
    </>
  );
}
