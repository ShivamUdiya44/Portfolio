import { useLayoutEffect, useRef, useState } from 'react'
import '../styles/projects.css'

// 16:10 screenshot with a reserved box, a quiet loading surface and a text fallback.
export default function ProjectImage({ project, eager = false, sizes }) {
  const ref = useRef(null)
  const src = project.image
  const [state, setState] = useState({ src, status: 'loading' })
  const status = state.src === src ? state.status : 'loading'

  // An image served from cache can finish before React attaches onLoad.
  useLayoutEffect(() => {
    const img = ref.current
    if (img?.complete) setState({ src, status: img.naturalWidth ? 'loaded' : 'error' })
  }, [src])

  return (
    <div className={`pimg is-${status}`}>
      {status === 'error' ? (
        <p className="pimg__fallback">{project.name}</p>
      ) : (
        <img
          key={src}
          ref={ref}
          className="pimg__img"
          src={src}
          alt={project.alt}
          width="1600"
          height="1000"
          sizes={sizes}
          loading={eager ? 'eager' : 'lazy'}
          fetchPriority={eager ? 'high' : undefined}
          decoding="async"
          onLoad={() => setState({ src, status: 'loaded' })}
          onError={() => setState({ src, status: 'error' })}
        />
      )}
    </div>
  )
}
