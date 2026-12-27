import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import ProjectImage from './ProjectImage.jsx'
import '../styles/projects.css'

const MAX_TILT = 3 // degrees
const MAX_TAGS = 5
const TILT_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'

export default function ProjectCard({ project, featured = false }) {
  const card = useRef(null)
  const frame = useRef(0)

  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function tilt(event) {
    if (event.pointerType === 'touch' || !window.matchMedia(TILT_QUERY).matches) return
    const { clientX, clientY } = event
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const el = card.current
      if (!el) return
      const box = el.getBoundingClientRect()
      // -1 to 1 from the card centre
      const x = Math.max(-1, Math.min(1, ((clientX - box.left) / box.width) * 2 - 1))
      const y = Math.max(-1, Math.min(1, ((clientY - box.top) / box.height) * 2 - 1))
      el.style.setProperty('--tilt-x', `${(-y * MAX_TILT).toFixed(2)}deg`)
      el.style.setProperty('--tilt-y', `${(x * MAX_TILT).toFixed(2)}deg`)
    })
  }

  function flatten() {
    cancelAnimationFrame(frame.current)
    card.current?.style.removeProperty('--tilt-x')
    card.current?.style.removeProperty('--tilt-y')
  }

  const newTab = <span className="visually-hidden"> for {project.name} (opens in a new tab)</span>

  return (
    <article
      ref={card}
      className={`card pcard${featured ? ' pcard--featured' : ''}`}
      onPointerMove={tilt}
      onPointerLeave={flatten}
      onPointerCancel={flatten}
    >
      <div className="card__media">
        <ProjectImage project={project} sizes={featured ? '(min-width: 900px) 60vw, 100vw' : '(min-width: 768px) 50vw, 100vw'} />
      </div>
      <div className="card__body">
        <h3>
          <Link className="pcard__name" to={`/work/${project.slug}`}>{project.name}</Link>
        </h3>
        <p className="card__text">{project.summary}</p>
        <ul className="tags card__tags" aria-label="Stack">
          {project.stack.slice(0, MAX_TAGS).map((item) => <li className="tag" key={item}>{item}</li>)}
        </ul>
        <div className="card__links">
          <a className="text-link pcard__external" href={project.live} target="_blank" rel="noreferrer">
            Live site{newTab}
          </a>
          {project.source && (
            <a className="text-link pcard__external" href={project.source} target="_blank" rel="noreferrer">
              Source code{newTab}
            </a>
          )}
          {/* Visual cue only: the name link already covers the card. */}
          <span className="pcard__cue" aria-hidden="true">Case study →</span>
        </div>
      </div>
    </article>
  )
}
