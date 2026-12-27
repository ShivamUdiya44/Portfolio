import { Fragment, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { calm } from '../hooks/useScrollFrame.js'
import { person } from '../data/site.js'
import DotPortrait from './DotPortrait.jsx'

// Where the photo sits in the trailer's last frame, as fractions of that frame.
const LAST_SHOT = {
  wide: { frame: [1920, 1080], w: 0.26, x: 0.5, y: 0.4933 },
  tall: { frame: [720, 1280], w: 0.3275, x: 0.501, y: 0.4965 },
}

// Skills that drift around the photo, carrying on from the trailer's last shot. [name, x%, y%, depth]
const FLOATING = [
  ['React.js', -6, 12, 1], ['Node.js', 12, 34, 0.6], ['MongoDB', -12, 62, 1.2], ['JavaScript', 24, -4, 0.7],
  ['Socket.IO', 72, -7, 1.1], ['Python', 6, 103, 0.8], ['Tailwind CSS', 58, 104, 1],
]

export default function Hero({ onReplay }) {
  const root = useRef(null)

  // One variable for scroll, two for the pointer; CSS does the rest.
  useEffect(() => {
    if (calm()) return
    const el = root.current
    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches
    let raf = 0
    let tx = 0, ty = 0, x = 0, y = 0
    const step = () => {
      raf = 0
      x += (tx - x) * 0.09
      y += (ty - y) * 0.09
      el.style.setProperty('--p', Math.min(1, Math.max(0, scrollY / el.offsetHeight)).toFixed(3))
      el.style.setProperty('--mx', x.toFixed(3))
      el.style.setProperty('--my', y.toFixed(3))
      if (Math.abs(tx - x) + Math.abs(ty - y) > 0.004) queue()
    }
    const queue = () => { raf ||= requestAnimationFrame(step) }
    const onMove = (e) => {
      if (scrollY > innerHeight) return
      tx = (e.clientX / innerWidth) * 2 - 1
      ty = (e.clientY / innerHeight) * 2 - 1
      queue()
    }
    queue()
    addEventListener('scroll', queue, { passive: true })
    if (fine) addEventListener('pointermove', onMove, { passive: true })
    return () => { removeEventListener('scroll', queue); removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [])

  // The trailer ends on this same photo: tell the dots where it was, so they can burst from there.
  useEffect(() => {
    const onLeave = ({ detail }) => {
      const last = detail.portrait ? LAST_SHOT.tall : LAST_SHOT.wide
      const fitsWidth = matchMedia('(max-aspect-ratio: 9/16)').matches // same rule as .intro__video in site.css
      const cover = Math.max(innerWidth / last.frame[0], fitsWidth ? 0 : innerHeight / last.frame[1])
      const [vw, vh] = last.frame.map((n) => n * cover)
      const w = last.w * vw
      const h = w * 1.25
      const shot = { x: innerWidth / 2 + (last.x - 0.5) * vw - w / 2, y: innerHeight / 2 + (last.y - 0.5) * vh - h / 2, w, h }
      dispatchEvent(new CustomEvent('hero:handoff', { detail: { shot: detail.natural ? shot : null } }))
    }
    addEventListener('intro:leave', onLeave)
    return () => removeEventListener('intro:leave', onLeave)
  }, [])

  return (
    <section className="hero" ref={root} aria-labelledby="hero-title" data-world="bright">
      <div className="container hero__grid">
        <div className="hero__copy" data-world-shade>
          <h1 className="hero__name" id="hero-title">
            {person.name.split(' ').map((w, i) => <Fragment key={w}>{i > 0 && ' '}<span className="mask"><span style={{ '--i': i }}>{w}</span></span></Fragment>)}
          </h1>
          <p className="hero__role mask"><span style={{ '--i': 2 }}>{person.role}, {person.college}</span></p>
          <p className="hero__lead rise" style={{ '--i': 3 }}>I build real-time web platforms with React, Node.js and MongoDB, and test them under load.</p>
          <div className="cluster rise" style={{ '--i': 4 }}>
            <Link className="btn btn--primary" to="/#work">View work</Link>
            <a className="btn btn--secondary" href={person.resume} download>Download résumé</a>
            <button className="hero__replay" type="button" onClick={onReplay}>Replay intro</button>
          </div>
        </div>
        <div className="hero__portrait">
          <div className="hero__tilt">
            <DotPortrait alt="Black and white portrait of Shivam Udiya, smiling, in sunglasses and a double-breasted suit" />
            {FLOATING.map(([w, x, y, z], i) => (
              <span className="hero__skill" aria-hidden="true" key={w} style={{ '--x': `${x}%`, '--y': `${y}%`, '--z': z, '--i': i }}><span>{w}</span></span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
