import { lazy, Suspense, useCallback, useState } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Nav from './components/Nav.jsx'
import Footer from './components/Footer.jsx'
import Intro from './components/Intro.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import Home from './pages/Home.jsx'
import NotFound from './pages/NotFound.jsx'
import useRouteScroll from './hooks/useRouteScroll.js'

const ProjectPage = lazy(() => import('./pages/ProjectPage.jsx'))

export default function App() {
  const { pathname } = useLocation()
  const [intro, setIntro] = useState(() => document.documentElement.classList.contains('intro-on'))
  const endIntro = useCallback(() => setIntro(false), [])
  const replay = useCallback(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
    setIntro(true)
  }, [])
  useRouteScroll()

  return (
    <>
      {intro && <Intro onDone={endIntro} />}
      <div className="site" inert={intro}>
        <a className="skip-link" href="#main">Skip to content</a>
        <Nav />
        <main id="main" tabIndex={-1}>
          <ErrorBoundary key={pathname}>
            <Suspense fallback={<div className="page-wait" role="status"><span className="visually-hidden">Loading</span></div>}>
              <Routes>
                <Route path="/" element={<Home onReplay={replay} />} />
                <Route path="/work/:slug" element={<ProjectPage />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </main>
        <Footer />
      </div>
    </>
  )
}
