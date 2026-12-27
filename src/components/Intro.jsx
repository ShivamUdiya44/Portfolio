import { useCallback, useEffect, useRef, useState } from 'react'

const START_LIMIT = 4000 // ms to begin playing before giving up
const STALL_LIMIT = 2500 // ms a started video may freeze
const TOTAL_LIMIT = 10000 // visible ms for a 7 s video, in case a slow device plays it in slow motion

const APPLE = /^Apple/.test(navigator.vendor) // Safari is unreliable with WebM, so it gets the MP4

export default function Intro({ onDone }) {
  const video = useRef(null)
  const root = useRef(null)
  const finished = useRef(false)
  const [leaving, setLeaving] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(true)
  const [portrait] = useState(() => matchMedia('(max-aspect-ratio: 4/5)').matches)
  const name = portrait ? 'intro-mobile' : 'intro'

  // `natural` is true when the trailer reached its last shot, so the hero can pick the photo up from there.
  const finish = useCallback((natural = false) => {
    if (finished.current) return
    finished.current = true
    const v = video.current
    if (natural) v.pause()
    window.dispatchEvent(new CustomEvent('intro:leave', { detail: { natural, portrait } }))
    try { sessionStorage.setItem('intro-seen', '1') } catch { /* private mode */ }
    document.documentElement.classList.remove('intro-on')
    document.documentElement.classList.add('intro-leaving')
    setLeaving(true)
    setTimeout(() => {
      document.documentElement.classList.remove('intro-leaving')
      onDone()
    }, 700)
  }, [onDone, portrait])

  useEffect(() => {
    const v = video.current
    document.documentElement.classList.add('intro-on')
    root.current.focus({ preventScroll: true }) // Tab then reaches the controls
    v.muted = true
    v.play().catch((e) => { if (e.name === 'NotAllowedError') finish() })

    // The site must never wait on the video: leave if it is slow to start or freezes.
    let last = -1
    let since = performance.now()
    let shown = 0
    const watch = setInterval(() => {
      if (document.hidden) { since = performance.now(); return }
      shown += 250
      if (shown > TOTAL_LIMIT) return finish()
      if (v.currentTime !== last) { last = v.currentTime; since = performance.now(); return }
      if (performance.now() - since > (last > 0 ? STALL_LIMIT : START_LIMIT)) finish()
    }, 250)
    const onKey = (e) => { if (e.key === 'Escape') finish() }
    addEventListener('keydown', onKey)
    return () => { clearInterval(watch); removeEventListener('keydown', onKey) }
  }, [finish])

  const toggleSound = () => {
    const v = video.current
    v.muted = !v.muted
    setMuted(v.muted)
  }

  return (
    <div ref={root} tabIndex={-1} className={`intro${leaving ? ' is-leaving' : ''}`} role="region" aria-label="Intro video">
      <video
        ref={video} className={`intro__video${playing ? ' is-playing' : ''}`} muted playsInline preload="auto" disablePictureInPicture
        width={portrait ? 720 : 1920} height={portrait ? 1280 : 1080}
        aria-label="Shivam Udiya, Full Stack Developer, IIT Kharagpur. A camera moves through a dark corridor past CampusKart, Teachers Consultancy and ChatRoom, and ends on Shivam's photo surrounded by the names of the skills used."
        onPlaying={() => setPlaying(true)}
        onTimeUpdate={(e) => { if (e.currentTarget.currentTime > 6.7) finish(true) }}
        onEnded={() => finish(true)} onError={() => finish()}
      >
        {!APPLE && <source src={`/video/${name}.webm`} type="video/webm" />}
        <source src={`/video/${name}.mp4`} type="video/mp4" onError={() => finish()} />
      </video>
      <div className="intro__controls">
        <button className="btn btn--secondary" type="button" aria-pressed={!muted} onClick={toggleSound}>{muted ? 'Sound on' : 'Sound off'}</button>
        <button className="btn btn--secondary" type="button" onClick={() => finish()}>Skip intro</button>
      </div>
    </div>
  )
}
