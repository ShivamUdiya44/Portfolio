import { person } from '../data/site.js'

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__bar">
        <p>{person.name}, {person.college}</p>
        <a href={person.github} target="_blank" rel="noreferrer">GitHub<span className="visually-hidden"> (opens in a new tab)</span></a>
      </div>
    </footer>
  )
}
