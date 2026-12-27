import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ProjectCard from './ProjectCard.jsx'
import { projects } from '../data/site.js'
import '../styles/project-stack.css'

const MAX_TAGS = 5
const PER = 3 // screens per project
const COUNT = projects.length * PER
const BEHIND = 1.6 // how far a plane travels past the front before it rejoins the back
const AUTO_MS = 4200

const planes = projects.flatMap((project, p) =>
  project.screens.slice(0, PER).map((src, n) => ({ src, p, n, key: `${project.slug}-${n}` })),
)

const mod = (a, n) => ((a % n) + n) % n
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const lerp = (a, b, t) => a + (b - a) * t
const smooth = (t) => t * t * (3 - 2 * t)

function useMedia(query) {
  const subscribe = useCallback((notify) => {
    const list = window.matchMedia(query)
    list.addEventListener('change', notify)
    return () => list.removeEventListener('change', notify)
  }, [query])
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false)
}

// Scroll progress (0 to 1) to procession position. Each project rests at the front for a moment.
function positionFromProgress(t) {
  const steps = projects.length - 1
  const x = clamp(t) * steps
  const i = Math.min(Math.floor(x), steps - 1)
  return (i + smooth(clamp((x - i - 0.14) / 0.72))) * PER
}

// Where the plane `s` places behind the front sits, for a stage of w by h.
function place(s, { w, h, aw, narrow }) {
  const upright = !narrow && h > w // portrait tablet
  const fx = w * (narrow ? 0.47 : upright ? 0.4 : 0.31)
  const fy = h * (narrow ? 0.7 : upright ? 0.39 : 0.585)
  const rise = upright ? w * 0.8 : h // height of one step up the diagonal
  const focus = clamp(1 - Math.abs(s))
  let x, y, scale, shade, opacity

  if (s >= 0) {
    const near = smooth(clamp(s))
    const far = s / (1 + 0.055 * s)
    x = fx + far * w * (narrow ? 0.085 : 0.092) + near * aw * 0.13
    y = fy - far * rise * (narrow ? 0.108 : 0.098) - near * rise * 0.04
    scale = s < 1 ? lerp(1, 0.72, near) : 0.72 / (1 + 0.115 * (s - 1))
    shade = s < 1 ? near * 0.24 : Math.min(0.24 + (s - 1) * 0.095, 0.74)
    opacity = clamp((COUNT - BEHIND - s) / 1.1)
  } else {
    const t = -s
    x = fx - t * aw * (narrow ? 0.84 : 0.76)
    y = fy + t * h * (narrow ? 0.27 : 0.42)
    scale = 1 + t * 0.04
    shade = clamp(t * 0.84, 0, 0.88)
    opacity = clamp((BEHIND - t) / 0.55) * (1 - clamp(t) * (narrow ? 0.4 : 0))
  }

  return { x, y, scale, shade, opacity, focus }
}

export default function ProjectStack() {
  const reduced = useMedia('(prefers-reduced-motion: reduce)')

  if (reduced) {
    return (
      <div className="pstack-list container" data-world-shade>
        {projects.map((p) => <ProjectCard key={p.slug} project={p} featured />)}
      </div>
    )
  }
  return <Procession />
}

function Procession() {
  const narrow = useMedia('(max-width: 767.98px)')
  const navigate = useNavigate()
  const [active, setActive] = useState(0)

  const track = useRef(null)
  const view = useRef(null)
  const stack = useRef(null)
  const nodes = useRef([])
  const tabs = useRef([])
  // Values the animation loop reads and writes without re-rendering.
  const motion = useRef({ pos: null, goal: 0, tiltX: 0, tiltY: 0, aimX: 0, aimY: 0, drag: null, dragged: false, touched: false })

  const scrollRange = useCallback(() => {
    const el = track.current
    const navHeight = parseFloat(getComputedStyle(el).getPropertyValue('--pstack-nav')) || 0
    const stage = el.firstElementChild
    const start = el.getBoundingClientRect().top + window.scrollY - navHeight
    return { start, length: Math.max(1, el.offsetHeight - stage.offsetHeight) }
  }, [])

  const go = useCallback((index) => {
    const m = motion.current
    m.touched = true
    if (narrow) {
      // The procession is a loop, so take the shorter way round.
      const at = Math.round(m.goal / PER)
      let step = mod(index - at, projects.length)
      if (step > projects.length / 2) step -= projects.length
      m.goal = (at + step) * PER
    } else {
      const { start, length } = scrollRange()
      window.scrollTo({ top: start + (index / (projects.length - 1)) * length, behavior: 'smooth' })
    }
  }, [narrow, scrollRange])

  useEffect(() => {
    const m = motion.current
    const root = track.current
    const box = view.current
    const size = { w: 0, h: 0, aw: 0, narrow }
    let frame = 0
    let last = 0
    let visible = false
    let shown = -1
    let autoAt = 0
    m.pos = null
    m.goal = 0

    function measure() {
      size.w = box.clientWidth
      size.h = box.clientHeight
      size.aw = Math.round(narrow
        ? Math.min(size.w * 0.86, size.h * 0.95)
        : Math.min(size.w * (size.h > size.w ? 0.62 : 0.46), size.h * 0.82, 760))
      box.style.setProperty('--pstack-plane', `${size.aw}px`)
    }

    function draw(now) {
      frame = 0
      // Refs are detached a moment before the effect is cleaned up on navigation.
      if (!track.current) return
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0.016
      last = now

      if (!narrow) {
        const { start, length } = scrollRange()
        m.goal = positionFromProgress((window.scrollY - start) / length)
      } else if (!m.touched) {
        if (!autoAt) autoAt = now + AUTO_MS
        else if (now >= autoAt) {
          m.goal += PER
          autoAt = now + AUTO_MS
        }
      }

      const follow = 1 - Math.exp(-dt * (m.drag?.moving ? 22 : 8))
      m.pos = m.pos === null ? m.goal : m.pos + (m.goal - m.pos) * follow
      m.tiltX += (m.aimX - m.tiltX) * (1 - Math.exp(-dt * 5))
      m.tiltY += (m.aimY - m.tiltY) * (1 - Math.exp(-dt * 5))
      stack.current.style.transform =
        `perspective(1800px) rotateX(${m.tiltX.toFixed(3)}deg) rotateY(${m.tiltY.toFixed(3)}deg)`

      for (let k = 0; k < COUNT; k++) {
        const el = nodes.current[k]
        const s = mod(k - m.pos + BEHIND, COUNT) - BEHIND
        const at = place(s, size)
        const bob = Math.sin(now / 1100 + k * 0.85) * (narrow ? 3.5 : 6)
        const turn = lerp(narrow ? -24 : -29, -11, smooth(at.focus))
        const skew = lerp(6, 1.5, smooth(at.focus))
        el.style.transform =
          `translate3d(${at.x.toFixed(2)}px, ${(at.y + bob).toFixed(2)}px, 0) translate(-50%, -50%) ` +
          `perspective(1400px) rotateY(${turn.toFixed(2)}deg) skewY(${skew.toFixed(2)}deg) scale(${at.scale.toFixed(4)})`
        el.style.opacity = at.opacity.toFixed(3)
        el.style.visibility = at.opacity < 0.02 ? 'hidden' : 'visible'
        el.style.zIndex = String(Math.round((COUNT - s) * 10))
        el.firstElementChild.lastElementChild.style.opacity = at.shade.toFixed(3)
      }

      const next = mod(Math.round(m.pos / PER), projects.length)
      if (next !== shown) {
        shown = next
        setActive(next)
      }
      if (visible) frame = requestAnimationFrame(draw)
    }

    measure()
    draw(performance.now())

    const resize = new ResizeObserver(() => {
      measure()
      if (!frame) draw(performance.now())
    })
    resize.observe(box)

    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !frame) {
        last = 0
        autoAt = 0
        frame = requestAnimationFrame(draw)
      }
    })
    seen.observe(root)

    return () => {
      cancelAnimationFrame(frame)
      resize.disconnect()
      seen.disconnect()
    }
  }, [narrow, scrollRange])

  function down(event) {
    const m = motion.current
    m.dragged = false
    if (event.button !== 0) return
    m.touched = true
    m.drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      goal: m.goal,
      scroll: window.scrollY,
      range: narrow ? null : scrollRange(),
      moving: false,
    }
  }

  function move(event) {
    const m = motion.current
    if (event.pointerType !== 'touch') {
      const r = event.currentTarget.getBoundingClientRect()
      m.aimY = ((event.clientX - r.left) / r.width - 0.5) * 6
      m.aimX = -((event.clientY - r.top) / r.height - 0.5) * 4
    }
    const d = m.drag
    if (!d || d.id !== event.pointerId) return
    const dx = event.clientX - d.x
    const dy = event.clientY - d.y
    if (!d.moving) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return
      d.moving = true
      m.dragged = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.classList.add('is-dragging')
    }
    d.dx = dx
    if (narrow) {
      m.goal = d.goal - (dx / (event.currentTarget.clientWidth * 0.75)) * PER
    } else {
      const { start, length } = d.range
      // Never pull a page that sits outside the track back into it.
      const lo = Math.min(start, d.scroll)
      const hi = Math.max(start + length, d.scroll)
      window.scrollTo({ top: clamp(d.scroll - dx * 1.8, lo, hi), behavior: 'instant' })
    }
  }

  function up(event) {
    const m = motion.current
    const d = m.drag
    if (!d || d.id !== event.pointerId) return
    m.drag = null
    event.currentTarget.classList.remove('is-dragging')
    if (!d.moving || !narrow) return
    // Snap: a short flick is enough to move one project.
    const from = Math.round(d.goal / PER)
    let to = Math.round(m.goal / PER)
    if (to === from && Math.abs(d.dx) > 40) to = from - Math.sign(d.dx)
    m.goal = clamp(to, from - 1, from + 1) * PER
  }

  function leave() {
    motion.current.aimX = 0
    motion.current.aimY = 0
  }

  function open(plane) {
    const m = motion.current
    if (m.dragged) {
      m.dragged = false
      return
    }
    if (plane.p === active) navigate(`/work/${projects[plane.p].slug}`)
    else go(plane.p)
  }

  function keys(event) {
    const last = projects.length - 1
    const to = {
      ArrowRight: mod(active + 1, projects.length),
      ArrowDown: mod(active + 1, projects.length),
      ArrowLeft: mod(active - 1, projects.length),
      ArrowUp: mod(active - 1, projects.length),
      Home: 0,
      End: last,
    }[event.key]
    if (to === undefined) return
    event.preventDefault()
    tabs.current[to].focus({ preventScroll: true })
    go(to)
  }

  return (
    <div className="pstack" ref={track}>
      <div className="pstack__stage">
        <div
          className="pstack__view"
          ref={view}
          aria-hidden="true"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onPointerLeave={leave}
        >
          <div className="pstack__stack" ref={stack}>
            {planes.map((plane, k) => (
              <div
                key={plane.key}
                ref={(el) => { nodes.current[k] = el }}
                className="pstack__plane"
                onClick={() => open(plane)}
              >
                <div className="pstack__face">
                  <img
                    src={plane.src}
                    alt=""
                    width="1600"
                    height="1000"
                    loading={k === 0 ? 'eager' : 'lazy'}
                    decoding="async"
                    draggable="false"
                  />
                  <span className="pstack__shade" />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="pstack__tabs" role="group" aria-label="Choose a project" data-world-shade onKeyDown={keys}>
          {projects.map((p, i) => (
            <button
              key={p.slug}
              ref={(el) => { tabs.current[i] = el }}
              type="button"
              className="pstack__tab"
              aria-pressed={i === active}
              onClick={() => go(i)}
            >
              {p.name}
            </button>
          ))}
          <span className="pstack__indicator" aria-hidden="true" style={{ transform: `translateX(${active * 100}%)` }} />
        </div>

        <div className="pstack__details" data-world-shade>
          {projects.map((p, i) => (
            <div key={p.slug} className={`pstack__detail${i === active ? ' is-active' : ''}`}>
              <h3 className="pstack__name">{p.name}</h3>
              <p className="pstack__summary">{p.summary}</p>
              <ul className="tags" aria-label="Stack">
                {p.stack.slice(0, MAX_TAGS).map((item) => <li className="tag" key={item}>{item}</li>)}
              </ul>
              <div className="pstack__links">
                <Link className="btn btn--primary" to={`/work/${p.slug}`}>
                  Case study<span className="visually-hidden"> for {p.name}</span>
                </Link>
                <a className="text-link" href={p.live} target="_blank" rel="noreferrer">
                  Live site<span className="visually-hidden"> for {p.name} (opens in a new tab)</span>
                </a>
                {p.source && (
                  <a className="text-link" href={p.source} target="_blank" rel="noreferrer">
                    Source code<span className="visually-hidden"> for {p.name} (opens in a new tab)</span>
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
