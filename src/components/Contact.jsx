import { useEffect, useRef, useState } from 'react'
import { person } from '../data/site.js'
import Reveal from './Reveal.jsx'

export default function Contact() {
  const [status, setStatus] = useState('')
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])

  const subject = name.trim() ? `Portfolio enquiry from ${name.trim()}` : 'Portfolio enquiry'
  const mail = `mailto:${person.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`
  const gmail = `https://mail.google.com/mail/?view=cm&fs=1&to=${person.email}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(person.email)
      setStatus('Copied')
    } catch {
      setStatus('Select the address to copy it')
    }
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus(''), 2500)
  }

  return (
    <section className="contact" id="contact" aria-labelledby="contact-title" data-world="bright">
      <div className="container contact__grid">
        <Reveal className="contact__lead">
          <h2 className="contact__title" id="contact-title" data-world-shade>Let's build something.</h2>
          <p className="contact__text" data-world-shade>Open to roles, internships and projects. Write here, or email me directly.</p>
          <div className="contact__email panel" data-world-shade>
            <a href={`mailto:${person.email}`}>{person.email}</a>
            <button className="btn btn--secondary" type="button" onClick={copy}>{status === 'Copied' ? 'Copied' : 'Copy'}</button>
          </div>
          <div className="cluster">
            <a className="btn btn--secondary" href={person.github} target="_blank" rel="noreferrer">GitHub<span className="visually-hidden"> (opens in a new tab)</span></a>
            <a className="btn btn--secondary" href={person.resume} download>Download résumé</a>
          </div>
          <p className={status && status !== 'Copied' ? 'text-small' : 'visually-hidden'} role="status">{status}</p>
        </Reveal>

        <Reveal as="form" className="composer panel" data-world-shade onSubmit={(e) => { e.preventDefault(); window.location.href = mail }}>
          <label className="field">
            <span>Your name</span>
            <input type="text" name="name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Message</span>
            <textarea name="message" rows={6} maxLength={1500} required value={message} onChange={(e) => setMessage(e.target.value)} />
          </label>
          <div className="cluster">
            <button className="btn btn--primary" type="submit">Open in email app</button>
            <a className="btn btn--secondary" href={gmail} target="_blank" rel="noreferrer">Open in Gmail<span className="visually-hidden"> (opens in a new tab)</span></a>
          </div>
          <p className="text-small text-secondary">Nothing is sent from this page. Your message opens ready to send from your own email.</p>
        </Reveal>
      </div>
    </section>
  )
}
