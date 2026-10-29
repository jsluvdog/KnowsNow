// A small left-pointing triangle built from pixel rows, to match the terminal type.
// Every other row is dimmer, like scanlines on a phosphor screen.
const ROWS = 13;
const MID = (ROWS - 1) / 2;

export function PixelTriangle({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${MID + 1} ${ROWS}`} shapeRendering="crispEdges" aria-hidden="true" className={className}>
      {Array.from({ length: ROWS }, (_, y) => {
        const width = MID + 1 - Math.abs(y - MID);
        return (
          <rect
            key={y}
            x={MID + 1 - width}
            y={y}
            width={width}
            height={1}
            fill="currentColor"
            opacity={y % 2 ? 0.62 : 1}
          />
        );
      })}
    </svg>
  );
}
