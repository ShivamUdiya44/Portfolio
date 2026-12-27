import { useEffect } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import ProjectImage from '../components/ProjectImage.jsx'
import { projects } from '../data/site.js'
import '../styles/projects.css'

function NewTab() {
  return <span className="visually-hidden"> (opens in a new tab)</span>
}

function Block({ id, title, children }) {
  return (
    <section className="project__block" aria-labelledby={id}>
      <h2 id={id} className="project__heading">{title}</h2>
      <div className="project__content">{children}</div>
    </section>
  )
}

export default function ProjectPage() {
  const { slug } = useParams()
  const index = projects.findIndex((item) => item.slug === slug)
  const project = projects[index]

  useEffect(() => {
    if (!project) return undefined
    const previous = document.title
    document.title = `${project.name} | Shivam Udiya`
    return () => { document.title = previous }
  }, [project])

  if (!project) return <Navigate to="/404" replace />

  const next = projects[(index + 1) % projects.length]

  return (
    <article className="project container" key={project.slug}>
      <Link className="text-link project__back" to="/#work">
        <span aria-hidden="true">←</span>Back to work
      </Link>

      <header className="project__header">
        <h1>{project.name}</h1>
        <p className="project__summary">{project.summary}</p>
        <p className="text-secondary text-small">{project.date}</p>
        <div className="cluster project__actions">
          <a className="btn btn--primary" href={project.live} target="_blank" rel="noreferrer">
            Live site<NewTab />
          </a>
          {project.source ? (
            <a className="btn btn--secondary" href={project.source} target="_blank" rel="noreferrer">
              Source code<NewTab />
            </a>
          ) : (
            <span className="text-secondary">Private repository</span>
          )}
        </div>
        {project.slowStart && (
          <p className="text-secondary text-small">Hosted on a free server, so the first load can take up to a minute.</p>
        )}
      </header>

      <figure className="project__shot">
        <ProjectImage project={project} eager sizes="(min-width: 1264px) 1200px, 100vw" />
        {project.imageNote && <figcaption className="text-secondary text-small">{project.imageNote}</figcaption>}
      </figure>

      <Block id="overview" title="Overview">
        <p>{project.overview}</p>
      </Block>

      <Block id="built" title="What I built">
        <dl className="project__built">
          {project.built.map((item) => (
            <div key={item.title}>
              <dt>{item.title}</dt>
              <dd>{item.text}</dd>
            </div>
          ))}
        </dl>
      </Block>

      <Block id="results" title="Results">
        <ul className="project__results">
          {project.results.map((result) => (
            <li key={result.label}>
              <span className="project__value">{result.value}</span>
              <span className="text-secondary">{result.label}</span>
            </li>
          ))}
        </ul>
        {project.resultsNote && <p className="text-secondary text-small project__note">{project.resultsNote}</p>}
      </Block>

      <Block id="stack" title="Stack">
        <ul className="tags">
          {project.stack.map((item) => <li className="tag" key={item}>{item}</li>)}
        </ul>
      </Block>

      <nav className="project__next" aria-label="Next project">
        <Link to={`/work/${next.slug}`}>
          <span className="text-secondary text-small">Next project</span>
          <span className="project__next-name">{next.name} <span aria-hidden="true">→</span></span>
        </Link>
      </nav>
    </article>
  )
}
