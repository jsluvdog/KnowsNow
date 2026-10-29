// Where the character sits on screen, shared by the 3D scene and the DOM around it.
// The camera's vertical field of view is fixed, so one world unit is a fixed fraction of
// the hero's height; these numbers were measured from renders with the head turned fully.

export const DESK_MIN = 861;
export const CHAR_OFFSET_X = 0.1; // world units the character sits right of centre on desktop
export const VIEW_HEIGHT_UNITS = 3.59; // world height visible at the character's depth
export const BODY_HALF_WIDTH = 0.85; // the bust, either side of centre
export const HEAD_REACH = 1.0; // the head including its bezel, turned the full 30°

/** Pixels per world unit for a hero of the given height. */
export const unitPx = (heroHeight: number) => heroHeight / VIEW_HEIGHT_UNITS;
