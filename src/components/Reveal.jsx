import { useEffect, useRef } from 'react'

// Content is visible by default; it only animates in if it starts below the fold.
export default function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null)
  useEffect(() => {
    const el = ref.current
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < innerHeight * 0.95) return
    el.classList.add('will-reveal')
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return
      el.classList.add('is-revealed')
      io.disconnect()
    }, { rootMargin: '0px 0px -10% 0px' })
    io.observe(el)
    return () => { io.disconnect(); el.classList.remove('will-reveal', 'is-revealed') }
  }, [])
  return <Tag ref={ref} className={className} {...rest}>{children}</Tag>
}
