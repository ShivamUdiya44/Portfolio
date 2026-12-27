import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export default function NotFound() {
  useEffect(() => { document.title = 'Page not found | Shivam Udiya' }, [])
  return (
    <div className="container message-page">
      <h1>Page not found</h1>
      <p className="text-secondary">The link may be old or mistyped.</p>
      <Link className="btn btn--primary" to="/">Go to the homepage</Link>
    </div>
  )
}
