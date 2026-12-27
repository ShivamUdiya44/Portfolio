import { useEffect, useRef, useState } from 'react'
import useScrollFrame, { calm } from '../hooks/useScrollFrame.js'
import { leadership } from '../data/site.js'
import Counter from './Counter.jsx'
import Reveal from './Reveal.jsx'

export default function Leadership() {
  const field = useRef(null)
  const path = useRef(null)
  const trail = useRef(null)
  const rocket = useRef(null)
 
  const [size, setSize] = useState([1200, 900])

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setSize([Math.round(e.contentRect.width), Math.round(e.contentRect.height)]))
    ro.observe(field.current)
    return () => ro.disconnect()
  }, [])

  const [w, h] = size
  const narrow = w < 768
  const d = narrow
    ? `M12 ${h} C 12 ${h * 0.7}, 12 ${h * 0.3}, 12 0`
    : `M${w * 0.02} ${h} C ${w * 0.4} ${h * 0.95}, ${w * 0.62} ${h * 0.78}, ${w * 0.5} ${h * 0.52} S ${w * 0.62} ${h * 0.1}, ${w * 0.96} ${h * 0.02}`

  // Scrolling launches the rocket: it climbs the path from the bottom of the section to the top.
  const fly = (p) => {
    const line = path.current
    if (!line) return
    const total = line.getTotalLength()
    const k = calm() ? 0.62 : Math.min(1, Math.max(0, (p - 0.18) / 0.62))
    const at = line.getPointAtLength(total * k)
    const ahead = line.getPointAtLength(Math.min(total, total * k + 2))
    const back = line.getPointAtLength(Math.max(0, total * k - 2))
    const angle = (Math.atan2(ahead.y - back.y, ahead.x - back.x) * 180) / Math.PI + 90
    rocket.current.setAttribute('transform', `translate(${at.x} ${at.y}) rotate(${angle}) scale(${narrow ? 0.62 : 1})`)
    trail.current.style.strokeDasharray = total
    trail.current.style.strokeDashoffset = total * (1 - k)
  }
  useScrollFrame(field, fly)
  useEffect(() => {
    const r = field.current.getBoundingClientRect()
    fly(Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height))))
  })

  return (
    <section className="section" id="leadership" aria-labelledby="leadership-title" data-world="mid">
      <div className="container">
        <Reveal><h2 id="leadership-title" data-world-shade>Leading in space tech</h2></Reveal>
        <div className="flight" ref={field}>
          <svg className="flight__sky" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
            <path ref={path} className="flight__path" d={d} />
            <path ref={trail} className="flight__trail" d={d} />
            <g ref={rocket} className="rocket">
              <path className="rocket__flame" d="M-6 26 Q0 58 6 26 Z" />
              <path className="rocket__fin" d="M-9 10 L-20 28 L-8 24 Z M9 10 L20 28 L8 24 Z" />
              <path className="rocket__body" d="M0 -36 C 11 -22 11 6 8 26 L-8 26 C -11 6 -11 -22 0 -36 Z" />
              <circle className="rocket__window" cx="0" cy="-8" r="4.5" />
            </g>
          </svg>
          {leadership.map((r, i) => (
            <Reveal as="article" className={`flight__card panel flight__card--${i}`} key={r.org} data-world-shade>
              <h3>{r.role}</h3>
              <p>{r.org}</p>
              <p className="text-secondary text-small">{r.place}</p>
              <dl className="stats">
                {r.stats.map((s) => (
                  <div className="stats__item" key={s.label}>
                    <dt>{s.label}</dt>
                    <dd><Counter {...s} /></dd>
                  </div>
                ))}
              </dl>
              {r.note && <p className="text-secondary">{r.note}</p>}
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}
