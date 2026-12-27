import { useRef } from 'react'
import useScrollFrame, { calm } from '../hooks/useScrollFrame.js'
import { about, education, fundamentals } from '../data/site.js'
import Reveal from './Reveal.jsx'

const words = about.split(' ')

export default function About() {
  const text = useRef(null)
  // Words light up one after another as the paragraph crosses the screen.
  useScrollFrame(text, (p) => {
    if (calm()) return
    const lit = ((p - 0.22) / 0.36) * words.length
    for (const [i, el] of [...text.current.children].entries()) el.style.opacity = Math.min(1, Math.max(0.42, 0.42 + (lit - i) * 0.3))
  })

  return (
    <section className="section" id="about" aria-labelledby="about-title" data-world="mid">
      <div className="container">
        <Reveal><h2 id="about-title" data-world-shade>From structures to systems</h2></Reveal>
        <p className="about__statement" data-world-shade>
          <span className="visually-hidden">{about}</span>
          <span ref={text} aria-hidden="true">{words.map((w, i) => <span key={i}>{w} </span>)}</span>
        </p>
        <Reveal className="about__school panel" data-world-shade>
          <div>
            <h3>{education.school}</h3>
            <p className="text-secondary">{education.degree}, {education.detail.toLowerCase()}</p>
          </div>
          <Truss />
        </Reveal>
      </div>
      <div className="marquee" data-world-shade>
        <h3 className="visually-hidden">Computer science fundamentals</h3>
        <ul className="visually-hidden">{fundamentals.map((f) => <li key={f}>{f}</li>)}</ul>
        <div className="marquee__track" aria-hidden="true">
          {[0, 1].map((k) => <div className="marquee__half" key={k}>{fundamentals.map((f) => <span key={f}>{f}</span>)}</div>)}
        </div>
      </div>
    </section>
  )
}

// A bridge truss whose members carry data packets: civil engineering meets the web.
function Truss() {
  const n = 7
  const x = (i) => 20 + i * 60
  const members = []
  for (let i = 0; i < n - 1; i++) {
    members.push([x(i), 90, x(i + 1), 90])
    members.push([x(i), 90, x(i) + 30, 24], [x(i) + 30, 24, x(i + 1), 90])
    if (i < n - 2) members.push([x(i) + 30, 24, x(i + 1) + 30, 24])
  }
  const route = `M${x(0)} 90 ` + Array.from({ length: n - 1 }, (_, i) => `L${x(i) + 30} 24 L${x(i + 1)} 90`).join(' ')
  return (
    <svg className="truss" viewBox="0 0 400 110" aria-hidden="true">
      {members.map((m, i) => <line key={i} x1={m[0]} y1={m[1]} x2={m[2]} y2={m[3]} />)}
      {[0, 1, 2].map((i) => <circle key={i} className="truss__packet" r="4" style={{ offsetPath: `path("${route}")`, animationDelay: `${i * -2}s` }} />)}
      {Array.from({ length: n }, (_, i) => <circle key={`n${i}`} className="truss__node" cx={x(i)} cy="90" r="3" />)}
    </svg>
  )
}
