// Latest pointer position in client pixels, shared by the scene. Plain module state:
// it changes every frame and nothing in React needs to re-render for it.
export const pointer = { x: 0, y: 0, lastMove: -Infinity };

let attached = false;

export function attachPointer() {
  if (attached) return;
  attached = true;
  const set = (x: number, y: number) => {
    pointer.x = x;
    pointer.y = y;
    pointer.lastMove = performance.now();
  };
  window.addEventListener("pointermove", (e) => set(e.clientX, e.clientY), { passive: true });
  window.addEventListener("pointerdown", (e) => set(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    "touchmove",
    (e) => e.touches[0] && set(e.touches[0].clientX, e.touches[0].clientY),
    { passive: true },
  );
}

// While set (the search input has focus), the character looks at this element instead
// of the pointer, and does not wander off on its own.
export const lookAt: { el: HTMLElement | null } = { el: null };

// Seconds without pointer input before the character starts wandering on its own.
export const IDLE_AFTER_MS = 4000;
