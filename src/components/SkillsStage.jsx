import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { skills, projects } from '../data/site.js'
import { logos } from '../data/logos.js'
import { snippets } from '../data/snippets.js'
import '../styles/skills-stage.css'

const MOBILE = '(max-width: 767px)'
const REDUCED = '(prefers-reduced-motion: reduce)'
const PROMPT = "Select a skill to see where I've used it. Drag to spin the orbit."
const STATIC_PROMPT = "Select a skill to see where I've used it."
const TAU = Math.PI * 2

const list = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`

// Flat list in the order of `skills`: this is also the DOM and tab order.
const ALL = skills.flatMap(({ group, items }) => items.map((name) => ({ name, group })))

// Three orbits. Skills are dealt round them so each ring mixes the groups.
const RINGS = [
  { y: -0.305, rx: 0.8, ry: 0.07, roll: -0.05, speed: 0.11, phase: 0.2 },
  { y: 0.015, rx: 1, ry: 0.15, roll: 0.045, speed: -0.085, phase: 0.6 },
  { y: 0.31, rx: 0.87, ry: 0.07, roll: -0.03, speed: 0.1, phase: 1.1 },
]
const SEATS = ALL.map((_, i) => ({ ring: i % 3, slot: Math.floor(i / 3), of: Math.ceil((ALL.length - (i % 3)) / 3) }))

// Brand marks that would disappear on a dark background, lightened.
const LIGHTENED = {
  'C++': '#4F9FE0',
  Python: '#62A6D8',
  CSS: '#B084E0',
  'Express.js': '#E9EBEF',
  'Socket.IO': '#FFFFFF',
  Mongoose: '#E5645C',
  GitHub: '#F0F3F6',
  Cloudinary: '#7F90F5',
  JWT: '#E58BD6',
}

// Neutral line glyphs for the three skills without a brand mark.
const GLYPHS = {
  'REST APIs': 'M8 4C5.5 4 6 7 6 9s-1 3-3 3c2 0 3 1 3 3s-.5 5 2 5M16 4c2.5 0 2 3 2 5s1 3 3 3c-2 0-3 1-3 3s.5 5-2 5M9.5 12h.01M12 12h.01M14.5 12h.01',
  'OAuth 2.0': 'M12 3 4.5 6v5.500C4.500 16 7.500 19.500 12 21c4.500-1.500 7.500-5 7.500-9.500V6L12 3ZM12 13.500a2.250 2.250 0 1 0 0-4.500 2.250 2.250 0 0 0 0 4.500ZM12 13.500V16.500',
  Nodemailer: 'M3 6h18v12H3zM3.500 6.500 12 13l8.500-6.500',
}

function Icon({ name }) {
  const logo = logos[name]
  return (
    <svg className="skills-stage__icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {logo ? (
        <path d={logo.path} fill="currentColor" />
      ) : (
        <path d={GLYPHS[name]} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  )
}

const colourOf = (name) => LIGHTENED[name] ?? logos[name]?.color ?? '#C9CED6'

// A tiny highlighter: enough for these JavaScript excerpts.
const TOKEN = /(\/\/.*$)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|`(?:\\.|[^`\\])*`|\/(?![/*\s])(?:\\.|\[(?:\\.|[^\]\\])*\]|[^/\\\n[])+\/[gimsuy]*)|\b(const|let|await|async|return|if|try|catch|function|export|import|from|new|typeof)\b|\b(\d+|true|false|null)\b|([A-Za-z_$][\w$]*)(?=\s*\()|([A-Za-z_$][\w$]*)(?=\s*:)|([{}()[\].,;:=<>!|&+\-?]+)/g
const KINDS = ['comment', 'string', 'keyword', 'number', 'call', 'key', 'punct']

function tokenise(line) {
  const out = []
  let last = 0
  for (const match of line.matchAll(TOKEN)) {
    if (match.index > last) out.push([null, line.slice(last, match.index)])
    out.push([KINDS[match.slice(1).findIndex((part) => part !== undefined)], match[0]])
    last = match.index + match[0].length
  }
  if (last < line.length) out.push([null, line.slice(last)])
  return out
}

const PANELS = snippets.map(({ file, code }) => ({
  file,
  lines: code.replace(/\n$/, '').split('\n').map((text) => ({ length: text.length, tokens: tokenise(text) })),
}))

function CodePanel({ panel, index, still }) {
  // The tape holds the file twice, so the typing cursor can wrap without a jump.
  const lines = still ? panel.lines : [...panel.lines, ...panel.lines]
  return (
    <div className={`skills-stage__panel skills-stage__panel--${index}`} aria-hidden="true">
      <div className="skills-stage__file">{panel.file}</div>
      <div className="skills-stage__view">
        <div className="skills-stage__tape">
          {lines.map((line, i) => (
            <div className="skills-stage__line" key={i}>
              <span className="skills-stage__clip">
                <span>
                  {line.tokens.map(([kind, text], j) => (
                    <span className={kind ? `tok-${kind}` : undefined} key={j}>{text}</span>
                  ))}
                </span>
              </span>
            </div>
          ))}
          {!still && <span className="skills-stage__caret" />}
        </div>
      </div>
    </div>
  )
}

function useMedia(query) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query)
      media.addEventListener('change', notify)
      return () => media.removeEventListener('change', notify)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

// Everything that moves is driven from one animation frame loop, outside React.
function startStage(root, state) {
  const stage = root.querySelector('.skills-stage__scene')
  const tiles = [...stage.querySelectorAll('.skills-stage__tile')]
  const panels = [...stage.querySelectorAll('.skills-stage__panel')]
  const orbits = [...stage.querySelectorAll('.skills-stage__orbits ellipse')]
  const svg = stage.querySelector('.skills-stage__orbits')

  const size = { w: 0, h: 0, tw: 0, th: 0, mobile: false }
  const tileState = tiles.map(() => ({ front: 0, fx: 0, fy: 0, fs: 1, lift: 0, dim: 0 }))
  const angles = RINGS.map((ring) => ring.phase)
  let speed = 1
  let spin = 0 // drag angle
  let velocity = 0 // drag inertia
  let pointer = { x: 0, y: 0 }
  const parallax = { x: 0, y: 0 }
  let drag = null
  let swallowClick = false

  const tapes = panels.map((panel, i) => {
    const rows = [...panel.querySelectorAll('.skills-stage__line')]
    const count = rows.length / 2
    const tape = {
      el: panel.querySelector('.skills-stage__tape'),
      view: panel.querySelector('.skills-stage__view'),
      caret: panel.querySelector('.skills-stage__caret'),
      rows: rows.map((row) => [row, row.firstElementChild, row.firstElementChild.firstElementChild]),
      lengths: PANELS[i].lines.map((line) => line.length),
      count,
      row: count + [5, 9, 7][i],
      chars: 0,
      rate: [26, 17, 21][i],
      scroll: null,
      tops: [],
      lh: 0,
      visible: 0,
    }
    tape.rows.forEach(([row], n) => { row.style.opacity = n < tape.row ? 1 : 0 })
    return tape
  })

  const setTyped = ([, clip, text], length, typed) => {
    const hidden = Math.max(0, length - typed)
    clip.style.transform = hidden ? `translateX(${-hidden}ch)` : ''
    text.style.transform = hidden ? `translateX(${hidden}ch)` : ''
  }

  function measure() {
    size.w = stage.clientWidth
    size.h = stage.clientHeight
    size.tw = tiles[0].offsetWidth
    size.th = tiles[0].offsetHeight
    size.mobile = window.matchMedia(MOBILE).matches
    svg.setAttribute('viewBox', `${-size.w / 2} ${-size.h / 2} ${size.w} ${size.h}`)
    orbits.forEach((orbit, i) => {
      const { rx, ry, y } = geometry(i)
      orbit.setAttribute('cx', 0)
      orbit.setAttribute('cy', y)
      orbit.setAttribute('rx', rx)
      orbit.setAttribute('ry', ry)
      orbit.setAttribute('transform', `rotate(${(Math.atan(RINGS[i].roll) * 180) / Math.PI} 0 ${y})`)
    })
    tapes.forEach((tape) => {
      tape.lh = tape.rows[0][0].offsetHeight
      tape.tops = tape.rows.map(([row]) => row.offsetTop)
      tape.visible = Math.floor(tape.view.clientHeight / (tape.lh || 1))
      tape.scroll = null
    })
  }

  function geometry(i) {
    const ring = RINGS[i]
    const max = size.w / 2 - size.tw / 2 - (size.mobile ? 5 : 26)
    return { rx: max * ring.rx, ry: size.h * ring.ry, y: size.h * ring.y }
  }

  function typeCode(dt) {
    for (const tape of tapes) {
      if (!tape.visible) continue // hidden on this screen size
      const at = tape.row % tape.count
      const length = tape.lengths[at]
      tape.chars += dt * tape.rate
      const typed = Math.min(length, Math.floor(tape.chars))
      const current = tape.rows[tape.row]
      current[0].style.opacity = 1
      setTyped(current, length, typed)

      const target = tape.tops[Math.max(0, tape.row - tape.visible + 2)]
      tape.scroll = tape.scroll === null ? target : tape.scroll + (target - tape.scroll) * Math.min(1, dt * 9)
      tape.el.style.transform = `translate3d(0, ${-tape.scroll}px, 0)`
      tape.caret.style.transform = `translate3d(${typed}ch, ${tape.tops[tape.row]}px, 0)`

      // A short rest at the end of each line.
      if (tape.chars > length + tape.rate * 0.25) {
        tape.chars = 0
        tape.row += 1
        if (tape.row >= tape.rows.length) {
          tape.row = tape.count
          tape.scroll -= tape.tops[tape.count]
          for (let n = tape.count; n < tape.rows.length; n += 1) {
            tape.rows[n][0].style.opacity = 0
            setTyped(tape.rows[n], 0, 0)
          }
        }
      }
    }
  }

  // Where the pinned tile, or a filtered group, comes to rest in front of the panels.
  function frontSeat(i) {
    const { pinned, group } = state.current
    const { w, h, tw, th, mobile } = size
    if (pinned === ALL[i].name) return { x: 0, y: h * 0.3, s: mobile ? 1.35 : 1.55 }
    if (!pinned && group === ALL[i].group) {
      const members = ALL.filter((skill) => skill.group === group)
      const n = members.indexOf(ALL[i])
      const gap = mobile ? 8 : 18
      const scale = mobile ? 1.06 : 1.2
      const perRow = Math.max(1, Math.min(members.length, Math.floor((w - 8) / (tw * scale + gap))))
      const rows = Math.ceil(members.length / perRow)
      const row = Math.floor(n / perRow)
      const inRow = row === rows - 1 ? members.length - row * perRow : perRow
      return {
        x: ((n % perRow) - (inRow - 1) / 2) * (tw * scale + gap),
        y: h * 0.27 + (row - (rows - 1) / 2) * (th * scale + gap),
        s: scale,
      }
    }
    return null
  }

  function place(dt, time) {
    const { pinned, group, hover, focus } = state.current
    const ease = 1 - Math.exp(-dt * 8)
    const targetSpeed = focus || pinned ? (focus ? 0 : 0.25) : hover ? 0.12 : 1
    speed += (targetSpeed - speed) * ease

    if (!drag) {
      spin += velocity * dt
      velocity *= Math.exp(-dt * 2.4)
    }
    RINGS.forEach((ring, i) => { angles[i] += ring.speed * speed * dt })
    parallax.x += (pointer.x - parallax.x) * ease * 0.5
    parallax.y += (pointer.y - parallax.y) * ease * 0.5

    const pinnedGroup = pinned && ALL.find((skill) => skill.name === pinned).group

    tiles.forEach((tile, i) => {
      const { name, group: own } = ALL[i]
      const seat = SEATS[i]
      const t = tileState[i]
      const { rx, ry, y } = geometry(seat.ring)
      const a = angles[seat.ring] + spin + (seat.slot / seat.of) * TAU
      const depth = Math.cos(a) // 1 is nearest, -1 furthest
      let x = Math.sin(a) * rx
      let py = y + depth * ry + x * RINGS[seat.ring].roll
      let scale = (size.mobile ? 0.91 : 1.02) + depth * (size.mobile ? 0.12 : 0.24)
      let opacity = 0.8 + depth * 0.2
      let yaw = -Math.sin(a) * 26
      let z = 500 + Math.round(depth * 400)

      const front = frontSeat(i)
      if (front) { t.fx = front.x; t.fy = front.y; t.fs = front.s }
      t.front += ((front ? 1 : 0) - t.front) * ease
      const lifted = hover === name || focus === name
      t.lift += ((lifted ? 1 : 0) - t.lift) * ease

      const active = pinned ? own === pinnedGroup : group ? own === group : true
      t.dim += ((active ? 0 : 1) - t.dim) * ease
      if (pinned && own === pinnedGroup) opacity = Math.max(opacity, 0.92)
      opacity *= 1 - t.dim * 0.66

      const m = t.front
      x += parallax.x * (6 + depth * 14)
      py += parallax.y * (4 + depth * 9)
      x += (t.fx - x) * m
      py += (t.fy - py) * m
      scale += (t.fs - scale) * m
      opacity += (1 - opacity) * m
      yaw *= 1 - m

      scale += t.lift * 0.14
      py -= t.lift * 8
      opacity += (1 - opacity) * t.lift
      yaw *= 1 - t.lift

      // Related skills come round in front of the panels, so their highlight is seen.
      if (pinned && own === pinnedGroup) z = Math.max(z, 600)
      if (m > 0.5) z = pinned === name ? 1400 : 1200 + i
      if (hover === name) z = 1500
      if (focus === name) z = 1600

      // Keep every tile inside the stage, whatever its scale or lift.
      const limitX = Math.max(0, size.w / 2 - (size.tw * scale) / 2 - 2)
      const limitY = Math.max(0, size.h / 2 - (size.th * scale) / 2 - 2)
      x = Math.min(limitX, Math.max(-limitX, x))
      py = Math.min(limitY, Math.max(-limitY, py))

      tile.style.transform = `translate3d(${x.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(${scale.toFixed(3)}) perspective(500px) rotateY(${yaw.toFixed(2)}deg)`
      tile.style.opacity = opacity.toFixed(3)
      if (tile.style.zIndex !== String(z)) tile.style.zIndex = z
    })

    panels.forEach((panel, i) => {
      const bob = Math.sin(time * 0.55 + i * 2.1) * (size.mobile ? 4 : 7)
      const sway = Math.sin(time * 0.31 + i * 1.7) * 2.2
      const k = [18, 8, 13][i]
      panel.style.transform = `translate(-50%, -50%) translate3d(${(parallax.x * k).toFixed(2)}px, ${(bob + parallax.y * k * 0.6).toFixed(2)}px, 0) perspective(1100px) rotateY(${(-27 + sway + parallax.x * 4).toFixed(2)}deg) rotateX(${(4 - parallax.y * 3).toFixed(2)}deg)`
    })
  }

  let frame = 0
  let last = 0
  let time = 0
  let inView = false
  const tick = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60
    last = now
    time += dt
    place(dt, time)
    typeCode(dt)
    frame = requestAnimationFrame(tick)
  }
  const sync = () => {
    const run = inView && !document.hidden
    root.classList.toggle('is-running', run)
    if (run && !frame) {
      last = 0
      frame = requestAnimationFrame(tick)
    } else if (!run && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }

  const resize = new ResizeObserver(() => {
    measure()
    place(0, time)
    typeCode(0)
  })
  resize.observe(stage)
  const seen = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting
    sync()
  })
  seen.observe(stage)
  document.addEventListener('visibilitychange', sync)

  const down = (event) => {
    swallowClick = false
    if (event.button !== 0) return
    velocity = 0
    drag = { id: event.pointerId, x: event.clientX, from: event.clientX, at: event.timeStamp, moved: false }
  }
  const move = (event) => {
    if (event.pointerType === 'mouse') {
      const box = stage.getBoundingClientRect()
      pointer = { x: (event.clientX - box.left) / box.width - 0.5, y: (event.clientY - box.top) / box.height - 0.5 }
    }
    if (!drag || event.pointerId !== drag.id) return
    if (!drag.moved) {
      if (Math.abs(event.clientX - drag.from) < 7) return
      drag.moved = true
      stage.setPointerCapture(event.pointerId)
      stage.classList.add('is-dragging')
    }
    const turn = (event.clientX - drag.x) / Math.max(160, size.w * 0.42)
    const dt = Math.max(0.008, (event.timeStamp - drag.at) / 1000)
    spin += turn
    velocity = Math.max(-4, Math.min(4, velocity * 0.4 + (turn / dt) * 0.6))
    drag.x = event.clientX
    drag.at = event.timeStamp
  }
  const up = (event) => {
    if (!drag || event.pointerId !== drag.id) return
    swallowClick = drag.moved
    if (event.timeStamp - drag.at > 80) velocity = 0
    drag = null
    stage.classList.remove('is-dragging')
  }
  const click = (event) => {
    if (!swallowClick) return
    swallowClick = false
    event.stopPropagation()
    event.preventDefault()
  }
  const leave = () => { pointer = { x: 0, y: 0 } }

  stage.addEventListener('pointerdown', down)
  stage.addEventListener('pointermove', move)
  stage.addEventListener('pointerup', up)
  stage.addEventListener('pointercancel', up)
  stage.addEventListener('pointerleave', leave)
  stage.addEventListener('click', click, true)

  measure()
  place(0, 0)
  typeCode(0)

  return () => {
    cancelAnimationFrame(frame)
    resize.disconnect()
    seen.disconnect()
    document.removeEventListener('visibilitychange', sync)
    stage.removeEventListener('pointerdown', down)
    stage.removeEventListener('pointermove', move)
    stage.removeEventListener('pointerup', up)
    stage.removeEventListener('pointercancel', up)
    stage.removeEventListener('pointerleave', leave)
    stage.removeEventListener('click', click, true)
    root.classList.remove('is-running')
  }
}

function Readout({ pinned, group, still }) {
  let text = still ? STATIC_PROMPT : PROMPT
  let used = []
  if (pinned) {
    used = projects.filter((p) => p.stack.includes(pinned))
    text = used.length
      ? `${pinned} is used in ${list(used.map((p) => p.name))}.`
      : `${pinned} is part of my wider toolkit.`
  } else if (group) {
    const items = skills.find((entry) => entry.group === group).items
    used = projects.filter((p) => items.some((item) => p.stack.includes(item)))
    text = `${group}: ${list(items)}.`
  }
  return (
    <div className="skills-stage__readout" data-world-shade="">
      <p aria-live="polite" aria-atomic="true">{text}</p>
      <ul className="skills-stage__shots">
        {used.map((project) => (
          <li key={project.slug}>
            <Link to={`/work/${project.slug}`}>
              <img src={project.image} alt="" decoding="async" />
              <span>{project.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function SkillsStage() {
  const still = useMedia(REDUCED)
  const [pinned, setPinned] = useState(null)
  const [group, setGroup] = useState(null)
  const rootRef = useRef(null)
  const state = useRef({ pinned: null, group: null, hover: null, focus: null })

  useLayoutEffect(() => {
    state.current.pinned = pinned
    state.current.group = group
  }, [pinned, group])

  useLayoutEffect(() => {
    state.current.hover = null
    state.current.focus = null
    if (still) return undefined
    // Measuring the stage is costly, so it waits until the section is close instead of slowing the first screen.
    let stop
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      near.disconnect()
      stop = startStage(rootRef.current, state)
    }, { rootMargin: '800px 0px' })
    near.observe(rootRef.current)
    return () => { near.disconnect(); stop?.() }
  }, [still])

  useEffect(() => {
    if (!pinned && !group) return undefined
    const onKey = (event) => {
      if (event.key !== 'Escape') return
      setPinned(null)
      setGroup(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [pinned, group])

  const pinnedGroup = pinned && ALL.find((skill) => skill.name === pinned).group
  const litGroup = pinnedGroup || group

  const tile = ({ name, group: own }) => (
    <button
      type="button"
      key={name}
      className={[
        'skills-stage__tile',
        litGroup === own && 'is-lit',
        litGroup && litGroup !== own && 'is-dim',
        pinned === name && 'is-pinned',
      ].filter(Boolean).join(' ')}
      style={{ '--brand': colourOf(name) }}
      aria-pressed={pinned === name}
      onClick={() => {
        // Releasing also forgets hover, so the tile goes straight back to its orbit.
        if (pinned === name) state.current.hover = null
        setPinned(pinned === name ? null : name)
        setGroup(null)
      }}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') state.current.hover = name }}
      onPointerLeave={() => { if (state.current.hover === name) state.current.hover = null }}
      onFocus={(event) => { if (event.target.matches(':focus-visible')) state.current.focus = name }}
      onBlur={() => { if (state.current.focus === name) state.current.focus = null }}
    >
      <Icon name={name} />
      <span className="skills-stage__name">{name}</span>
    </button>
  )

  return (
    <div className={`skills-stage${still ? ' skills-stage--still' : ''}`} ref={rootRef}>
      <div className="skills-stage__filters" role="group" aria-label="Bring a group of skills forward">
        {skills.map((entry) => (
          <button
            type="button"
            key={entry.group}
            aria-pressed={group === entry.group}
            onClick={() => {
              setPinned(null)
              setGroup(group === entry.group ? null : entry.group)
            }}
          >
            {entry.group}
          </button>
        ))}
      </div>

      {still ? (
        <div className="skills-stage__scene" key="still">
          <div className="skills-stage__groups">
            {skills.map((entry) => (
              <div role="group" aria-label={entry.group} className="skills-stage__group" key={entry.group}>
                <h3>{entry.group}</h3>
                <div>{ALL.filter((skill) => skill.group === entry.group).map(tile)}</div>
              </div>
            ))}
          </div>
          <CodePanel panel={PANELS[0]} index={0} still />
        </div>
      ) : (
        <div className="skills-stage__scene" key="moving">
          <div className="skills-stage__floor" aria-hidden="true">
            <i /><i /><i />
          </div>
          <svg className="skills-stage__orbits" aria-hidden="true" focusable="false">
            {RINGS.map((ring, i) => <ellipse key={i} />)}
          </svg>
          <div className="skills-stage__sparks" aria-hidden="true">
            {Array.from({ length: 16 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: `${(i * 61 + 7) % 97}%`,
                  top: `${(i * 37 + 11) % 89}%`,
                  animationDelay: `${-i * 0.9}s`,
                  animationDuration: `${7 + (i % 5) * 1.7}s`,
                }}
              />
            ))}
          </div>
          {PANELS.map((panel, i) => <CodePanel panel={panel} index={i} key={panel.file} />)}
          <div role="group" aria-label="Skills">{ALL.map(tile)}</div>
        </div>
      )}

      <Readout pinned={pinned} group={group} still={still} />
    </div>
  )
}
