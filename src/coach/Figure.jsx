import { exercises } from './domain.js'

// Side-view joints: hip, knee, ankle, shoulder, elbow, hand. Both phases are
// visible without animation, including when the user prefers reduced motion.
const upright = [48, 64, 48, 85, 48, 105, 48, 38, 49, 53, 50, 65]
const poses = {
  march: [
    [48, 64, 57, 82, 49, 97, 48, 38, 57, 49, 62, 44],
    [48, 64, 65, 72, 64, 92, 48, 38, 40, 50, 48, 54],
  ],
  walk: [
    [48, 64, 56, 82, 67, 103, 48, 38, 38, 54, 32, 62],
    [48, 64, 57, 80, 54, 100, 48, 38, 57, 49, 62, 56],
  ],
  chair: [[43, 78, 64, 78, 64, 105, 51, 50, 61, 62, 68, 65], upright],
  bend: [upright, [43, 68, 56, 84, 48, 105, 47, 42, 60, 46, 74, 46]],
  wall: [
    [46, 66, 40, 85, 34, 105, 53, 39, 67, 40, 80, 40],
    [53, 65, 43, 84, 34, 105, 66, 39, 63, 53, 80, 40],
  ],
  curl: [upright, [48, 64, 48, 85, 48, 105, 48, 38, 49, 54, 56, 39]],
  shoulders: [upright, [48, 64, 48, 85, 48, 105, 46, 34, 47, 51, 49, 63]],
}
export function Figure({ kind }) {
  if (!poses[kind])
    return (
      <div className="coach-rest" aria-label="Descanso">
        ○
      </div>
    )
  return (
    <svg
      className="coach-figure"
      viewBox="0 0 240 128"
      role="img"
      aria-label={'Dos posiciones de ' + exercises[kind][0]}
    >
      {poses[kind].map(([hx, hy, kx, ky, ax, ay, sx, sy, ex, ey, wx, wy], i) => (
        <g key={i} transform={'translate(' + (i * 122 + 3) + ' 0)'}>
          <path d="M12 108H103" stroke="#53645c" />
          {kind === 'wall' && <path d="M82 20V107" stroke="#91a59b" strokeWidth="3" />}
          {kind === 'chair' && (
            <path d="M24 51V82H53M26 82V106M52 82V106" fill="none" stroke="#91a59b" strokeWidth="3" />
          )}
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="5">
            <path
              d={
                'M' +
                hx +
                ' ' +
                hy +
                ' L' +
                (kind === 'walk' ? 39 : kx - 4) +
                ' ' +
                (kind === 'walk' ? 83 : 85) +
                ' L' +
                (kind === 'walk' ? 28 : 45) +
                ' 105h7'
              }
              stroke="#718c7f"
            />
            <path
              d={
                'M' +
                ax +
                ' ' +
                ay +
                'h7 M' +
                ax +
                ' ' +
                ay +
                ' L' +
                kx +
                ' ' +
                ky +
                ' L' +
                hx +
                ' ' +
                hy +
                ' L' +
                sx +
                ' ' +
                sy +
                ' L' +
                ex +
                ' ' +
                ey +
                ' L' +
                wx +
                ' ' +
                wy
              }
              stroke="#c1dfcc"
            />
          </g>
          <circle cx={sx + 1} cy={sy - 9} r="6.5" fill="#c1dfcc" />
          {kind === 'curl' && <rect x={wx - 5} y={wy - 2} width="10" height="5" rx="2" fill="#e9cc9c" />}
        </g>
      ))}
      <path d="M104 61h17m-5-5 5 5-5 5" fill="none" stroke="#819e8b" />
    </svg>
  )
}
