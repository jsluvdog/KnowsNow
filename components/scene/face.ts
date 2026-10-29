// Draws the character's face onto the CRT screen canvas.

export const FACE_W = 512;
export const FACE_H = 384;
export const ACCENT = "#8ff2cc";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, rr);
}

export type FaceState = {
  gazeX: number; // -1..1
  gazeY: number; // -1..1
  open: number; // 1 = open, 0 = closed
  t: number; // seconds, for flicker
  light: number; // 0 = face, 1 = screen washed to a bright, near-white glow
  glow: number; // blur radius of the glow around the eyes and mouth
  // CRT power-on: only a centred band of the screen is lit (1 = full screen), washed with
  // bright phosphor at `flash` opacity.
  boot?: { band: number; flash: number };
  // Click reaction: pixel hearts replace the eyes, drawn at this scale (1 = resting size).
  heart?: number;
};

// A pixel heart on a 9x8 grid, drawn as square cells like the rest of the face.
const HEART = [
  ".XX...XX.",
  "XXXX.XXXX",
  "XXXXXXXXX",
  "XXXXXXXXX",
  ".XXXXXXX.",
  "..XXXXX..",
  "...XXX...",
  "....X....",
];
const HEART_CELL = 11;

function drawHeart(ctx: CanvasRenderingContext2D, cx: number, cy: number, scale: number) {
  const cell = HEART_CELL * scale;
  const x0 = cx - (HEART[0].length * cell) / 2;
  const y0 = cy - (HEART.length * cell) / 2;
  ctx.beginPath();
  HEART.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "X") ctx.rect(x0 + c * cell, y0 + r * cell, cell + 0.5, cell + 0.5);
    }
  });
  ctx.fill();
}

export function drawFace(ctx: CanvasRenderingContext2D, s: FaceState) {
  const W = FACE_W;
  const H = FACE_H;
  ctx.clearRect(0, 0, W, H);

  // Screen shape with rounded corners; outside stays transparent.
  ctx.save();
  roundRect(ctx, 0, 0, W, H, 54);
  ctx.clip();

  const bg = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.62);
  bg.addColorStop(0, "#10201c");
  bg.addColorStop(1, "#040706");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Eyes: rounded-square pixels, shifted toward the gaze target.
  const ox = s.gazeX * 46;
  const oy = -s.gazeY * 30;
  const ew = 78;
  const eh = Math.max(7, 92 * s.open);
  const ey = 160 + oy;
  ctx.fillStyle = ACCENT;
  ctx.shadowColor = ACCENT;
  ctx.shadowBlur = s.glow;
  for (const cx of [W / 2 - 92 + ox, W / 2 + 92 + ox]) {
    if (s.heart !== undefined) {
      drawHeart(ctx, cx, ey, s.heart);
      continue;
    }
    roundRect(ctx, cx - ew / 2, ey - eh / 2, ew, eh, 18 * Math.min(1, s.open + 0.3));
    ctx.fill();
  }

  // Mouth: a thin line that follows the eyes a little.
  roundRect(ctx, W / 2 - 34 + ox * 0.6, 262 + oy * 0.6, 68, 6, 3);
  ctx.fill();
  ctx.shadowBlur = 0;

  // While the camera moves in, the screen brightens towards a pale glow.
  if (s.light > 0) {
    ctx.fillStyle = `rgba(232, 242, 238, ${s.light})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (s.boot) {
    const bandH = Math.max(3, s.boot.band * H);
    const top = (H - bandH) / 2;
    ctx.fillStyle = "#020303";
    ctx.fillRect(0, 0, W, top);
    ctx.fillRect(0, top + bandH, W, H - top - bandH);
    if (s.boot.flash > 0) {
      ctx.fillStyle = `rgba(225, 255, 236, ${s.boot.flash})`;
      ctx.shadowColor = "rgba(190, 255, 220, 0.9)";
      ctx.shadowBlur = bandH < 20 ? 24 : 0;
      ctx.fillRect(0, top, W, bandH);
      ctx.shadowBlur = 0;
    }
  }

  // Scanlines with a faint rolling band.
  ctx.fillStyle = `rgba(0,0,0,${0.28 * (1 - 0.75 * s.light)})`;
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  const band = ((s.t * 40) % (H + 120)) - 60;
  const g = ctx.createLinearGradient(0, band - 60, 0, band + 60);
  g.addColorStop(0, "rgba(143,242,204,0)");
  g.addColorStop(0.5, "rgba(143,242,204,0.035)");
  g.addColorStop(1, "rgba(143,242,204,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, band - 60, W, 120);

  ctx.restore();
}
