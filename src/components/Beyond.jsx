import { useRef } from 'react'
import useScrollFrame, { calm } from '../hooks/useScrollFrame.js'
import { beyond } from '../data/site.js'
import Reveal from './Reveal.jsx'

export default function Beyond() {
  const list = useRef(null)
  // Titles slide in from alternating sides as they climb the screen.
  useScrollFrame(list, () => {
    if (calm()) return
    for (const [i, row] of [...list.current.children].entries()) {
      const r = row.getBoundingClientRect()
      const k = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight * 0.45)))
      row.style.setProperty('--shift', `${((1 - k) ** 2 * (i % 2 ? 90 : -90)).toFixed(1)}px`)
    }
  })

  return (
    <section className="section" aria-labelledby="beyond-title" data-world="dim">
      <div className="container">
        <Reveal><h2 id="beyond-title" data-world-shade>Beyond code</h2></Reveal>
        <ul className="beyond" ref={list}>
          {beyond.map((b) => (
            <li className="beyond__row" key={b.title} data-world-shade>
              <h3 className="beyond__title">{b.title}</h3>
              <p>
                {b.text}
                {b.link && <> <a href={b.link.href} target="_blank" rel="noreferrer">{b.link.label}<span className="visually-hidden"> (opens in a new tab)</span></a></>}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
