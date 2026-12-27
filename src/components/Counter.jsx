import { useEffect, useRef } from 'react'
import { calm } from '../hooks/useScrollFrame.js'

const format = new Intl.NumberFormat('en-IN')

export default function Counter({ value, prefix = '', suffix = '' }) {
  const ref = useRef(null)
  const final = `${prefix}${format.format(value)}${suffix}`
  useEffect(() => {
    const el = ref.current
    if (calm() || el.getBoundingClientRect().top < innerHeight) return
    let raf = 0
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      io.disconnect()
      const t0 = performance.now()
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 1400)
        el.textContent = `${prefix}${format.format(Math.round(value * (1 - (1 - k) ** 4)))}${suffix}`
        if (k < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }, { threshold: 0.6 })
    io.observe(el)
    return () => { io.disconnect(); cancelAnimationFrame(raf); el.textContent = final }
  }, [value, prefix, suffix, final])
  return (
    <span className="counter">
      <span className="visually-hidden">{final}</span>
      <span aria-hidden="true" className="counter__size">{final}</span>
      <span aria-hidden="true" ref={ref} className="counter__run">{final}</span>
    </span>
  )
}
