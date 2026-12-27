import { Component } from 'react'
import { person } from '../data/site.js'

export default class ErrorBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.error(error)
    document.documentElement.classList.remove('intro-on')
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="container message-page">
        <h1>This page didn't load</h1>
        <p className="text-secondary">Reload to try again. If it keeps happening, email <a href={`mailto:${person.email}`}>{person.email}</a>.</p>
        <button className="btn btn--primary" type="button" onClick={() => window.location.reload()}>Reload page</button>
      </div>
    )
  }
}
