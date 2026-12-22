/** Fixed page backdrop: cyber grid, soft glows and a twinkling constellation network. */

// Deterministic pseudo-random points so the network looks the same on every render.
function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const W = 1440
const H = 900
const rand = mulberry32(20261222)
const POINTS = Array.from({ length: 54 }, () => ({ x: rand() * W, y: rand() * H, r: 1 + rand() * 1.6, delay: rand() * 4 }))
const LINKS: Array<[number, number]> = []
for (let i = 0; i < POINTS.length; i++) {
  for (let j = i + 1; j < POINTS.length; j++) {
    if (Math.hypot(POINTS[i].x - POINTS[j].x, POINTS[i].y - POINTS[j].y) < 165) LINKS.push([i, j])
  }
}

export function Backdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-b from-indigo-50/80 via-mist-50 to-mist-50 dark:from-navy-950 dark:via-navy-900 dark:to-navy-800" />
      <div className="bg-grid absolute inset-0 [mask-image:radial-gradient(ellipse_80%_60%_at_50%_0%,black,transparent)]" />
      <div className="absolute -top-48 left-1/2 h-[560px] w-[980px] -translate-x-1/2 rounded-full bg-emerald-300/25 blur-3xl dark:bg-emerald-500/15" />
      <div className="absolute -right-40 top-1/3 h-[420px] w-[420px] rounded-full bg-indigo-300/25 blur-3xl dark:bg-cyan-500/[0.07]" />
      <div className="absolute -left-40 bottom-0 h-[380px] w-[380px] rounded-full bg-emerald-200/30 blur-3xl dark:bg-emerald-600/10" />
      <svg
        className="absolute inset-0 h-full w-full text-indigo-400/50 dark:text-emerald-400/60"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
      >
        <g stroke="currentColor" strokeWidth="0.6" opacity="0.35">
          {LINKS.map(([a, b]) => (
            <line key={`${a}-${b}`} x1={POINTS[a].x} y1={POINTS[a].y} x2={POINTS[b].x} y2={POINTS[b].y} />
          ))}
        </g>
        <g fill="currentColor">
          {POINTS.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={p.r} className="animate-twinkle" style={{ animationDelay: `${p.delay}s` }} />
          ))}
        </g>
      </svg>
    </div>
  )
}
