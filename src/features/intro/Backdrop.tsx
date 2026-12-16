import { motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { useEffect, useMemo } from 'react'
import { FaHeart } from 'react-icons/fa6'
import { buildSprig, type Sprig } from './sprig'

const HEARTS = [
  { left: '9%', delay: 0.0, size: 13, dur: 9.5 },
  { left: '24%', delay: 2.6, size: 9, dur: 11 },
  { left: '41%', delay: 1.1, size: 11, dur: 10 },
  { left: '58%', delay: 3.4, size: 15, dur: 12 },
  { left: '73%', delay: 0.7, size: 10, dur: 10.5 },
  { left: '88%', delay: 4.1, size: 12, dur: 11.5 },
]

/** Ramo desenhado em traço: o traço "se escreve" na entrada. */
export function SprigArt({ sprig, delay = 0, className, stroke = 'var(--sage)', duration = 2.4 }: { sprig: Sprig; delay?: number; className?: string; stroke?: string; duration?: number }) {
  return (
    <svg className={className} viewBox="0 0 200 400" fill="none" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {sprig.paths.map((d, i) => (
        <motion.path
          key={i}
          d={d}
          stroke={stroke}
          strokeWidth={i === 0 ? 1.3 : 0.9}
          strokeLinecap="round"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ delay: delay + (i / sprig.paths.length) * duration * 0.6, duration: duration * (i === 0 ? 0.7 : 0.5), ease: [0.45, 0, 0.2, 1] }}
        />
      ))}
      {sprig.blooms.map((b, i) => (
        <motion.circle
          key={i}
          cx={b.x}
          cy={b.y}
          r={b.r}
          fill="rgba(255,255,255,0.75)"
          stroke={stroke}
          strokeWidth={0.8}
          style={{ transformBox: 'fill-box', transformOrigin: 'center' }}
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: delay + duration * 0.55 + (i / sprig.blooms.length) * duration * 0.5, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </svg>
  )
}

/** Fundo da abertura: linho, ramos secos com parallax que segue o ponteiro e corações subindo devagar. */
export function Backdrop({ reduced }: { reduced: boolean }) {
  const sprigs = useMemo(() => [buildSprig(7, 12), buildSprig(23, 10), buildSprig(61, 9)], [])
  const px = useMotionValue(0)
  const py = useMotionValue(0)
  const sx = useSpring(px, { stiffness: 45, damping: 18, mass: 1.2 })
  const sy = useSpring(py, { stiffness: 45, damping: 18, mass: 1.2 })

  useEffect(() => {
    if (reduced) return
    const move = (e: PointerEvent) => {
      px.set((e.clientX / window.innerWidth - 0.5) * 2)
      py.set((e.clientY / window.innerHeight - 0.5) * 2)
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [px, py, reduced])

  // Cada camada anda uma distância diferente: profundidade.
  const l1x = useTransform(sx, (v) => v * -22)
  const l1y = useTransform(sy, (v) => v * -14)
  const l2x = useTransform(sx, (v) => v * 14)
  const l2y = useTransform(sy, (v) => v * 9)
  const l3x = useTransform(sx, (v) => v * -9)
  const l3y = useTransform(sy, (v) => v * -6)

  return (
    <div className="backdrop" aria-hidden="true">
      <div className="backdrop-light" />
      <motion.div className="sprig sprig-a" style={{ x: l1x, y: l1y }}>
        <SprigArt sprig={sprigs[0]} delay={0.4} />
      </motion.div>
      <motion.div className="sprig sprig-b" style={{ x: l2x, y: l2y }}>
        <SprigArt sprig={sprigs[1]} delay={0.9} />
      </motion.div>
      <motion.div className="sprig sprig-c" style={{ x: l3x, y: l3y }}>
        <SprigArt sprig={sprigs[2]} delay={1.3} />
      </motion.div>
      {!reduced && (
        <div className="hearts">
          {HEARTS.map((h, i) => (
            <FaHeart key={i} style={{ left: h.left, fontSize: h.size, animationDelay: `${h.delay}s`, animationDuration: `${h.dur}s` }} />
          ))}
        </div>
      )}
    </div>
  )
}
