import { useEffect, useRef } from 'react'

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

// Calls fn(progress) at most once per frame while the element is near the viewport.
// progress: 0 when its top reaches the bottom of the screen, 1 when its bottom reaches the top.
export default function useScrollFrame(ref, fn) {
  const latest = useRef(fn)
  latest.current = fn
  useEffect(() => {
    const el = ref.current
    let raf = 0
    let near = false
    const read = () => {
      raf = 0
      const r = el.getBoundingClientRect()
      latest.current(Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height))), r)
    }
    const queue = () => { if (near) raf ||= requestAnimationFrame(read) }
    const io = new IntersectionObserver(([e]) => { near = e.isIntersecting; raf ||= requestAnimationFrame(read) }, { rootMargin: '20%' })
    io.observe(el)
    addEventListener('scroll', queue, { passive: true })
    addEventListener('resize', queue)
    return () => { io.disconnect(); cancelAnimationFrame(raf); removeEventListener('scroll', queue); removeEventListener('resize', queue) }
  }, [ref])
}
