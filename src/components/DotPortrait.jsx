import { useEffect, useRef, useState } from 'react'
import mono360 from '../assets/portrait-mono-360.webp'
import mono720 from '../assets/portrait-mono-720.webp'
import mono1208 from '../assets/portrait-mono-1208.webp'
import { calm } from '../hooks/useScrollFrame.js'

const VERT = `
attribute vec2 aUv; attribute float aLum; attribute vec4 aRand;
uniform vec2 uRes; uniform vec4 uRect, uFrom;
uniform float uDot, uGather, uTrailer, uFade, uTime, uDpr;
varying float vLum, vAlpha;
void main() {
  vec2 home = uRect.xy + aUv * uRect.zw;
  // Without the trailer, dots start anywhere on screen. With it, they start as the trailer's photo and burst first.
  vec2 dust = aRand.xy * uRes;
  float late = aRand.z * 0.38;
  float g = smoothstep(late, late + 0.62, uGather);
  vec2 shot = uFrom.xy + aUv * uFrom.zw;
  float burst = smoothstep(0.0, 0.3 + aRand.w * 0.12, uGather);
  vec2 start = mix(dust, mix(shot, mix(shot, dust, 0.75), burst), uTrailer);
  vec2 swirl = vec2(sin(aRand.x * 40.0 + uTime * 0.7), cos(aRand.y * 40.0 + uTime * 0.6)) * 14.0;
  vec2 p = mix(start + swirl * (1.0 - uTrailer * (1.0 - burst)), home, g);
  p += vec2(sin(uTime * 1.3 + aUv.y * 9.0 + aRand.x * 6.0), cos(uTime * 1.1 + aUv.x * 9.0 + aRand.y * 6.0)) * 0.55;
  vLum = aLum;
  float loose = mix(0.55, 1.0, max(g, uTrailer * (1.0 - burst)));
  vAlpha = loose * uFade;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  float grow = mix(1.0, uFrom.w / uRect.w, uTrailer * (1.0 - burst));
  gl_PointSize = max(1.0, uDot * uDpr * grow * mix(0.62, 1.0, g) * (0.72 + aLum * 0.42));
}`
const FRAG = `
precision mediump float; varying float vLum, vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5);
  float a = (1.0 - smoothstep(0.38, 0.5, r)) * vAlpha;
  gl_FragColor = vec4(vec3(vLum) * a, a);
}`

const GATHER_MS = 2600
const REVEAL_MS = 900

export default function DotPortrait({ alt }) {
  const box = useRef(null)
  const canvas = useRef(null)
  const photo = useRef(null)
  const [live, setLive] = useState(false)

  useEffect(() => {
    if (calm()) return
    const cv = canvas.current
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' })
    if (!gl) return
    const hero = cv.parentElement.closest('.hero')
    let raf = 0, dead = false, visible = true, count = 0, done = false
    let W = 0, H = 0, dpr = 1, rect = [0, 0, 1, 1], from = [0, 0, 1, 1], trailer = 0, t0 = 0

    const shader = (type, src) => {
      const s = gl.createShader(type)
      gl.shaderSource(s, src)
      gl.compileShader(s)
      return s
    }
    const prog = gl.createProgram()
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT))
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG))
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return
    gl.useProgram(prog)
    const U = Object.fromEntries(['uRes', 'uRect', 'uFrom', 'uDot', 'uGather', 'uTrailer', 'uFade', 'uTime', 'uDpr'].map((n) => [n, gl.getUniformLocation(prog, n)]))
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    const buffer = gl.createBuffer()
    let cols = 0

    const measure = () => {
      const h = hero.getBoundingClientRect()
      const b = box.current.getBoundingClientRect()
      dpr = Math.min(devicePixelRatio || 1, 2)
      W = h.width
      H = h.height
      // The canvas covers the whole hero although it lives inside the portrait column.
      const p = cv.offsetParent.getBoundingClientRect()
      cv.style.cssText = `left:${h.left - p.left}px;top:${h.top - p.top}px;width:${W}px;height:${H}px`
      cv.width = Math.round(W * dpr)
      cv.height = Math.round(H * dpr)
      gl.viewport(0, 0, cv.width, cv.height)
      rect = [b.left - h.left, b.top - h.top, b.width, b.height]
    }

    const build = (img) => {
      // One dot per ~2.3 px of portrait keeps the face readable; phones get fewer.
      cols = Math.min(230, Math.round(rect[2] / 2.2))
      const rows = Math.round(cols * 1.25)
      const c = document.createElement('canvas')
      c.width = cols
      c.height = rows
      const x = c.getContext('2d', { willReadFrequently: true })
      x.imageSmoothingQuality = 'high'
      x.drawImage(img, 0, 0, cols, rows)
      const px = x.getImageData(0, 0, cols, rows).data
      const data = []
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = (j * cols + i) * 4
        // Alpha thins the dots out towards the bottom edge.
        if (px[k + 3] / 255 < 0.08 + Math.random() * 0.85) continue
        data.push((i + 0.5) / cols, (j + 0.5) / rows, px[k] / 255, Math.random(), Math.random(), Math.random(), Math.random())
      }
      count = data.length / 7
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
      for (const [n, size, off] of [['aUv', 2, 0], ['aLum', 1, 8], ['aRand', 4, 12]]) {
        const loc = gl.getAttribLocation(prog, n)
        gl.enableVertexAttribArray(loc)
        gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, off)
      }
    }

    // From here on it is an ordinary photo: no dots, no drawing, nothing tied to scroll or pointer.
    const finish = () => {
      done = true
      photo.current.style.opacity = photo.current.style.filter = ''
      gl.clear(gl.COLOR_BUFFER_BIT)
      cv.hidden = true
      setLive(false)
    }

    const draw = (now) => {
      raf = 0
      if (dead || !visible || document.hidden) return
      const covered = document.documentElement.classList.contains('intro-on') && !document.documentElement.classList.contains('intro-leaving')
      if (covered) t0 = now
      const gatherMs = trailer ? GATHER_MS + 500 : GATHER_MS
      const g = Math.min(1, Math.max(0, (now - t0) / gatherMs))
      gl.uniform2f(U.uRes, W, H)
      gl.uniform4f(U.uRect, ...rect)
      gl.uniform4f(U.uFrom, ...from)
      gl.uniform1f(U.uDot, (rect[2] / cols) * 1.5)
      gl.uniform1f(U.uGather, g)
      gl.uniform1f(U.uTrailer, trailer)
      // Once the dots have gathered, the real photo develops underneath them and they fade away.
      const v = Math.min(1, Math.max(0, (now - t0 - gatherMs - 150) / REVEAL_MS))
      if (v === 1) return finish()
      gl.uniform1f(U.uFade, 1 - Math.max(0, (v - 0.35) / 0.65))
      // Until then a dark silhouette behind the dots keeps the corridor's lights from shining through the face.
      photo.current.style.opacity = Math.max(0, Math.min(1, (g - 0.55) * 3))
      photo.current.style.filter = `brightness(${Math.min(1, v / 0.6)})`
      gl.uniform1f(U.uTime, now / 1000)
      gl.uniform1f(U.uDpr, dpr)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, count)
      raf = requestAnimationFrame(draw)
    }
    const start = () => { if (!raf && count && !dead && !done) raf = requestAnimationFrame(draw) }

    const onHandoff = ({ detail }) => {
      trailer = detail.shot ? 1 : 0
      if (done) { // the trailer was replayed
        done = false
        cv.hidden = false
        measure()
        setLive(true)
      }
      if (detail.shot) {
        const h = hero.getBoundingClientRect()
        const s = detail.shot
        from = [s.x - h.left, s.y - h.top, s.w, s.h]
      }
      // The trailer photo holds for a beat before it bursts.
      t0 = performance.now() + (trailer ? 420 : 0)
      start()
    }
    const onLost = (e) => { e.preventDefault(); dead = true; photo.current.style.opacity = photo.current.style.filter = ''; setLive(false) }
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; start() })
    const ro = new ResizeObserver(() => { if (!done) { measure(); start() } })

    const img = new Image()
    img.src = innerWidth < 768 ? mono360 : mono720
    img.decode().then(() => {
      if (dead) return
      measure()
      build(img)
      t0 = performance.now() + 150
      setLive(true)
      io.observe(hero)
      ro.observe(hero)
      ro.observe(box.current)
      start()
    }).catch(() => {})

    addEventListener('hero:handoff', onHandoff)
    document.addEventListener('visibilitychange', start)
    cv.addEventListener('webglcontextlost', onLost)
    return () => {
      dead = true
      cancelAnimationFrame(raf)
      io.disconnect()
      ro.disconnect()
      removeEventListener('hero:handoff', onHandoff)
      document.removeEventListener('visibilitychange', start)
      cv.removeEventListener('webglcontextlost', onLost)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(prog)
    }
  }, [])

  return (
    <>
      <canvas ref={canvas} className="dots" aria-hidden="true" />
      <div ref={box} className="dots__box" data-world-shade>
        <img ref={photo} className={live ? 'is-dots' : ''} src={mono720} srcSet={`${mono360} 360w, ${mono720} 720w, ${mono1208} 1208w`} sizes="(min-width: 768px) 520px, 78vw" width="720" height="900" alt={alt} fetchPriority="high" />
      </div>
    </>
  )
}
