// Whether this visitor gets the 3D character or the flat CSS one. Decided once, on the
// client, before the 3D bundle is requested, so devices without WebGL (or with the
// browser's data saver on) never download it.

let cached: boolean | null = null;

function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") ?? c.getContext("webgl");
    if (!gl) return false;
    // Free the probe context right away; browsers cap how many can be alive at once.
    (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function saveData(): boolean {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return c?.saveData === true;
}

/** True when the 3D scene should load. `?flat=1` forces the flat character (for testing). */
export function can3D(): boolean {
  if (cached !== null) return cached;
  if (typeof window === "undefined") return false;
  const forced = new URLSearchParams(window.location.search).get("flat") === "1";
  cached = !forced && !saveData() && webglAvailable();
  return cached;
}
