import { useEffect, useRef } from 'react'
import avif1280 from '../assets/corridor-1280.avif'
import avif1920 from '../assets/corridor-1920.avif'
import webp1280 from '../assets/corridor-1280.webp'
import webp1920 from '../assets/corridor-1920.webp'
import '../styles/world.css'

// The living backdrop behind the whole homepage. A CSS tunnel is always there;
// capable devices swap it for the WebGL corridor once that is ready.
//   data-world="bright" | "mid" | "dim" on a section sets the light level.
//   data-world-shade on an element keeps the lights quiet behind it.

const LEVELS = { bright: 1, mid: 0.5, dim: 0.14 }
const UNITS_PER_SCREEN = 14
const EVERY_MS = 100
const QUERIES = ['(min-width: 768px)', '(prefers-reduced-motion: no-preference)']

let webgl2 // cached probe result
let gaveUp = false // too slow or context lost: stay on the CSS tunnel

function hasWebGL2() {
  if (webgl2 === undefined) {
    try {
      const gl = document
        .createElement('canvas')
        .getContext('webgl2', { failIfMajorPerformanceCaveat: true })
      webgl2 = Boolean(gl)
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
    } catch {
      webgl2 = false
    }
  }
  return webgl2
}

const eligible = () =>
  !gaveUp &&
  QUERIES.every((q) => window.matchMedia(q).matches) &&
  !navigator.connection?.saveData &&
  hasWebGL2()

// The level of whichever marked section crosses the middle of the viewport.
function readLevel() {
  const middle = window.innerHeight / 2
  let name = 'mid'
  for (const node of document.querySelectorAll('[data-world]')) {
    const rect = node.getBoundingClientRect()
    if (rect.top <= middle && rect.bottom > middle) name = node.dataset.world
  }
  return LEVELS[name] ?? LEVELS.mid
}

// The largest visible shaded rectangles first.
function readShades() {
  const rects = []
  for (const node of document.querySelectorAll('[data-world-shade]')) {
    const r = node.getBoundingClientRect()
    const width = Math.min(r.right, window.innerWidth) - Math.max(r.left, 0)
    const height = Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0)
    if (width > 0 && height > 0) rects.push({ rect: r, area: width * height })
  }
  return rects.sort((a, b) => b.area - a.area).map((entry) => entry.rect)
}

const distance = () => (window.scrollY / (window.innerHeight || 1)) * UNITS_PER_SCREEN

export default function World() {
  const ref = useRef(null)

  useEffect(() => {
    const root = ref.current
    let corridor = null
    let teardown = null

    // ---- shared by both versions: light level and shaded rectangles ----------
    let level = -1
    let timer = 0
    let measured = 0
    const measure = () => {
      timer = 0
      measured = performance.now()
      const next = readLevel()
      if (next !== level) {
        level = next
        root.style.setProperty('--world-level', next)
        corridor?.setLevel(next)
      }
      if (corridor) {
        corridor.setShades(readShades())
        // Don't spend the GPU (or judge its speed) behind the opaque intro film.
        corridor.setActive(!document.querySelector('.intro:not(.is-leaving)'))
      }
    }
    const schedule = () => {
      if (!timer) timer = setTimeout(measure, Math.max(0, EVERY_MS - (performance.now() - measured)))
    }
    const onScroll = () => {
      corridor?.setScroll(distance())
      schedule()
    }
    const onPointer = (event) =>
      corridor?.setPointer(
        (event.clientX / window.innerWidth) * 2 - 1,
        1 - (event.clientY / window.innerHeight) * 2,
      )
    const onLeave = () => corridor?.setPointer(null)

    // ---- WebGL corridor -------------------------------------------------------
    function start() {
      let cancelled = false
      let canvas = null
      let own = null
      let idle = 0
      let sized = null

      const stop = () => {
        cancelled = true
        if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
        else clearTimeout(idle)
        sized?.disconnect()
        own?.dispose()
        if (corridor === own) corridor = null
        own = null
        canvas?.remove()
        root.classList.remove('world--live')
      }

      const fail = () => {
        gaveUp = true
        stop()
      }

      const load = async () => {
        try {
          const { createCorridor } = await import('../three/corridor.js')
          if (cancelled) return
          canvas = document.createElement('canvas')
          canvas.className = 'world__canvas'
          root.append(canvas)
          own = createCorridor(canvas, {
            onReady: () => root.classList.add('world--live'),
            onSlow: fail,
            onLost: fail,
          })
          corridor = own
          level = -1
          corridor.setScroll(distance(), true)
          corridor.setLevel(readLevel(), true)
          measure()
          sized = new ResizeObserver(() => {
            own?.resize()
            schedule()
          })
          sized.observe(canvas)
        } catch (error) {
          console.warn('World: WebGL backdrop disabled:', error)
          fail()
        }
      }

      idle = window.requestIdleCallback
        ? window.requestIdleCallback(load, { timeout: 2000 })
        : setTimeout(load, 200)

      return stop
    }

    const sync = () => {
      const want = eligible()
      if (want && !teardown) teardown = start()
      else if (!want && teardown) {
        teardown()
        teardown = null
      }
    }

    const sources = QUERIES.map((q) => window.matchMedia(q))
    if (navigator.connection?.addEventListener) sources.push(navigator.connection)
    sources.forEach((s) => s.addEventListener('change', sync))

    const passive = { passive: true }
    window.addEventListener('scroll', onScroll, passive)
    window.addEventListener('resize', schedule, passive)
    window.addEventListener('pointermove', onPointer, passive)
    document.documentElement.addEventListener('pointerleave', onLeave, passive)
    // Catches sections that appear or move without a scroll (lazy content, transitions).
    const poll = setInterval(schedule, 400)

    measure()
    sync()

    return () => {
      sources.forEach((s) => s.removeEventListener('change', sync))
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', schedule)
      window.removeEventListener('pointermove', onPointer)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      clearInterval(poll)
      clearTimeout(timer)
      teardown?.()
    }
  }, [])

  return (
    <div ref={ref} className="world" aria-hidden="true">
      <div className="world__css">
        <picture>
          <source type="image/avif" srcSet={`${avif1280} 1280w, ${avif1920} 1920w`} sizes="100vw" />
          <source type="image/webp" srcSet={`${webp1280} 1280w, ${webp1920} 1920w`} sizes="100vw" />
          <img className="world__still" src={webp1280} alt="" decoding="async" />
        </picture>
        <div className="world__tunnel">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className="world__frame" style={{ '--i': i }} />
          ))}
        </div>
      </div>
    </div>
  )
}
