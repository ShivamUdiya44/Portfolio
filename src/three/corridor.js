// The live corridor behind the whole homepage: an endless run of metal blocks and
// light frames. The camera stays put and the world is wrapped past it in the
// vertex shaders, so scrolling and ambient motion cost only a few uniforms.
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  Fog,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  MeshStandardMaterial,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three'

const BG = 0x0b0c0e
const HALF = 5.4 // corridor half width
const HEIGHT = 6.4
const EYE = 2.6
const FOV = 55
const NEAR_Z = 3 // things wrap round to the far end once they pass this
const CELL = 1.1
const DEPTH_CELLS = 48
const BLOCK_LOOP = DEPTH_CELLS * CELL
const FRAME_GAP = 7.5
const FRAMES = 7
const FRAME_LOOP = FRAME_GAP * FRAMES
const SLAB = 3.5
const DUST = 260
const DUST_LOOP = 36
const DRIFT = 0.35 // units per second when nobody is scrolling
const MAX_SHADES = 6
const SLOW_MS = 28
const SAMPLES = 40

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))

function seeded(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

// How deep inside any [data-world-shade] rectangle this pixel is (0..1).
// Rectangles are left, bottom, right, top in drawing-buffer pixels.
const SHADE_GLSL = `
uniform vec4 uShade[${MAX_SHADES}];
uniform float uFeather;
float shadeAt(vec2 p) {
  float s = 0.0;
  for (int i = 0; i < ${MAX_SHADES}; i++) {
    vec2 d = max(uShade[i].xy - p, p - uShade[i].zw);
    s = max(s, 1.0 - smoothstep(0.0, uFeather, length(max(d, 0.0))));
  }
  return s;
}
`

// Caps a standard material near the background colour behind shaded text.
const CAP_GLSL = (cap) => `
  gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, uBg + ${cap}), shadeAt(gl_FragCoord.xy));
  #include <dithering_fragment>`

export function createCorridor(canvas, { onReady, onSlow, onLost } = {}) {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
    stencil: false,
  })
  renderer.setClearColor(BG, 1)

  const scene = new Scene()
  scene.fog = new Fog(BG, 8, 46)
  const camera = new PerspectiveCamera(FOV, 1, 0.1, 80)

  const uniforms = {
    uBg: { value: new Vector3(0x0b / 255, 0x0c / 255, 0x0e / 255) }, // output space
    uShade: { value: Array.from({ length: MAX_SHADES }, () => new Vector4(-1e4, -1e4, -1e4, -1e4)) },
    uFeather: { value: 100 },
    uTime: { value: 0 },
    uLevel: { value: 0.5 },
    uSpeed: { value: 0 },
    uBlockTravel: { value: 0 },
    uFrameTravel: { value: 0 },
    uDustTravel: { value: 0 },
    uGlowOffset: { value: 0 },
    uHit: { value: new Vector3(0, 0, -100) },
    uPush: { value: 0 },
    uPointScale: { value: 1 },
  }

  const geometries = []
  const materials = []
  const meshes = []
  const track = (list, item) => (list.push(item), item)
  const add = (object) => {
    object.frustumCulled = false // instances are moved in the shader
    scene.add(object)
    return object
  }

  const dummy = new Object3D()
  const tint = new Color()
  const rand = seeded(7)

  // ---- walls and ceiling: one InstancedMesh ----------------------------------
  const blocks = []
  const addSurface = (axis, side, face, from, to, count) => {
    const span = (to - from) / count
    for (let i = 0; i < DEPTH_CELLS; i++) {
      for (let j = 0; j < count; j++) {
        const inset = rand() < 0.1 ? 0.75 + rand() * 0.25 : rand() * rand() * 0.9
        const along = from + span * (j + 0.5)
        const thick = 1.8
        const across = span * (0.82 + rand() * 0.24)
        const centre = face + side * (thick / 2 - inset)
        blocks.push({
          position: axis === 'x' ? [centre, along] : [along, centre],
          scale: axis === 'x' ? [thick, across] : [across, thick],
          z: -CELL * (i + 0.5) + (rand() - 0.5) * 0.5,
          deep: CELL * (0.7 + rand() * 0.42),
          inward: axis === 'x' ? [-side, 0] : [0, -side],
          room: 1.18 - inset, // never slides far enough to cut a light frame
        })
      }
    }
  }
  addSurface('x', -1, -HALF, 0, HEIGHT, 8)
  addSurface('x', 1, HALF, 0, HEIGHT, 8)
  addSurface('y', 1, HEIGHT, -HALF, HALF, 11)

  const blockGeometry = track(geometries, new BoxGeometry(1, 1, 1))
  const inward = new Float32Array(blocks.length * 4) // x, y, room, phase
  const blockMaterial = track(
    materials,
    new MeshStandardMaterial({ color: 0x3a3d42, metalness: 0.55, roughness: 0.4, dithering: true }),
  )
  blockMaterial.defines = { ...blockMaterial.defines, USE_UV: '' }
  blockMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec4 aSlide;
        uniform float uTime, uBlockTravel, uPush;
        uniform vec3 uHit;
        varying float vWorldZ;`,
      )
      .replace(
        '#include <project_vertex>',
        `vec4 wp = instanceMatrix * vec4(transformed, 1.0);
        vec3 origin = instanceMatrix[3].xyz;
        float z = mod(origin.z + uBlockTravel, ${BLOCK_LOOP.toFixed(3)}) - ${(BLOCK_LOOP - NEAR_Z).toFixed(3)};
        wp.z += z - origin.z;
        // Only a few blocks are out at any moment; the pointer pulls its neighbours.
        float slide = smoothstep(0.6, 1.0, sin(uTime * (0.3 + aSlide.w * 0.4) + aSlide.w * 40.0)) * 0.45;
        float near = max(0.0, 1.0 - distance(vec3(origin.xy, z) + vec3(aSlide.xy * 0.9, 0.0), uHit) / 2.6);
        slide += near * near * (3.0 - 2.0 * near) * 0.55 * uPush;
        wp.xy += aSlide.xy * min(slide, aSlide.z);
        vWorldZ = wp.z;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uBg;
        uniform float uLevel, uGlowOffset, uTime;
        varying float vWorldZ;
        ${SHADE_GLSL}`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec2 px = min(vUv, 1.0 - vUv) / max(fwidth(vUv), vec2(1e-5));
        float edge = 1.0 - smoothstep(0.6, 1.8, min(px.x, px.y));
        outgoingLight *= 1.0 + edge * 2.2;
        // Spill from the nearest light frame.
        float gap = mod(vWorldZ - uGlowOffset + ${(FRAME_GAP / 2).toFixed(2)}, ${FRAME_GAP.toFixed(2)}) - ${(FRAME_GAP / 2).toFixed(2)};
        outgoingLight += vec3(0.75, 0.8, 0.9) * exp(-gap * gap * 0.45) * uLevel * uLevel * (0.014 + edge * 0.04);
        #include <opaque_fragment>`,
      )
      .replace('#include <dithering_fragment>', CAP_GLSL('0.085'))
  }
  const walls = add(track(meshes, new InstancedMesh(blockGeometry, blockMaterial, blocks.length)))
  blocks.forEach((b, i) => {
    dummy.position.set(b.position[0], b.position[1], b.z)
    dummy.scale.set(b.scale[0], b.scale[1], b.deep)
    dummy.updateMatrix()
    walls.setMatrixAt(i, dummy.matrix)
    walls.setColorAt(i, tint.setScalar(0.5 + rand() * 0.65))
    inward.set([b.inward[0], b.inward[1], b.room, rand()], i * 4)
  })
  blockGeometry.setAttribute('aSlide', new InstancedBufferAttribute(inward, 4))

  // ---- light frames and their floor reflection: one InstancedMesh ------------
  const fw = 4.15
  const fh = 5.15
  const cut = 0.85
  const outline = [
    [-fw, 0],
    [-fw, fh - cut],
    [-fw + cut, fh],
    [fw - cut, fh],
    [fw, fh - cut],
    [fw, 0],
  ]
  const parts = [
    ...[0, 1, 2, 3, 4].map((s) => [s, 1]),
    ...[0, 4].map((s) => [s, -1]), // mirrored uprights only
  ]
  const frameGeometry = track(geometries, new BoxGeometry(1, 1, 1))
  const frameMaterial = track(
    materials,
    new ShaderMaterial({
      uniforms,
      vertexShader: `
        uniform float uFrameTravel, uSpeed, uTime;
        varying float vDist;
        varying float vDepth;
        varying float vBelow;
        void main() {
          vec4 wp = instanceMatrix * vec4(position.xy, position.z * (1.0 + uSpeed * 30.0), 1.0);
          vec3 origin = instanceMatrix[3].xyz;
          float z = mod(origin.z + uFrameTravel, ${FRAME_LOOP.toFixed(2)}) - ${(FRAME_LOOP - NEAR_Z).toFixed(2)};
          wp.z += z - origin.z;
          vDist = -z;
          vBelow = -wp.y;
          vec4 mv = viewMatrix * wp;
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uBg;
        uniform float uLevel, uTime;
        varying float vDist;
        varying float vDepth;
        varying float vBelow;
        ${SHADE_GLSL}
        void main() {
          // A pulse runs down the corridor every few seconds.
          float head = mod(uTime * 24.0, 100.0) - 6.0;
          float pulse = exp(-pow((vDist - head) / 3.5, 2.0));
          float strength = mix(0.24, 1.0, pow(uLevel, 1.5));
          vec3 light = vec3(0.87, 0.91, 0.96) * min(1.0, strength * (1.0 + pulse * 0.9) + pulse * 0.12);
          float fog = smoothstep(9.0, 47.0, vDepth);
          vec3 colour = mix(light, uBg, fog);
          if (vBelow > 0.02) colour = mix(uBg, colour, 0.34 * (1.0 - smoothstep(0.0, 2.6, vBelow)));
          colour = mix(colour, uBg + 0.03, shadeAt(gl_FragCoord.xy));
          gl_FragColor = vec4(colour, 1.0);
        }`,
    }),
  )
  const frames = add(track(meshes, new InstancedMesh(frameGeometry, frameMaterial, FRAMES * parts.length)))
  for (let f = 0, n = 0; f < FRAMES; f++) {
    for (const [s, mirror] of parts) {
      const [ax, ay] = outline[s]
      const [bx, by] = outline[s + 1]
      const thick = 0.06
      dummy.position.set((ax + bx) / 2, (mirror * (ay + by)) / 2, -FRAME_GAP * f)
      dummy.rotation.set(0, 0, Math.atan2(mirror * (by - ay), bx - ax))
      dummy.scale.set(Math.hypot(bx - ax, by - ay) + thick * 0.4, thick, thick)
      dummy.updateMatrix()
      frames.setMatrixAt(n++, dummy.matrix)
    }
  }
  dummy.rotation.set(0, 0, 0)

  // ---- floor: one InstancedMesh of semi-transparent slabs --------------------
  const slab = track(geometries, new PlaneGeometry(1, 1).rotateX(-Math.PI / 2))
  const floorMaterial = track(
    materials,
    new MeshStandardMaterial({
      color: 0x121316,
      metalness: 0.65,
      roughness: 0.3,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      dithering: true,
    }),
  )
  floorMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uBg;\n${SHADE_GLSL}`)
      .replace('#include <dithering_fragment>', CAP_GLSL('0.06'))
  }
  const columns = 4
  const slabW = (HALF * 2) / columns
  const rows = Math.ceil(BLOCK_LOOP / SLAB) + 1
  const floor = add(track(meshes, new InstancedMesh(slab, floorMaterial, columns * rows)))
  for (let r = 0, n = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++, n++) {
      dummy.position.set(-HALF + slabW * (c + 0.5), 0, NEAR_Z - SLAB * (r + 0.5))
      dummy.scale.set(slabW - 0.025, 1, SLAB - 0.025)
      dummy.updateMatrix()
      floor.setMatrixAt(n, dummy.matrix)
    }
  }

  // ---- dust ------------------------------------------------------------------
  const motes = new Float32Array(DUST * 3)
  for (let i = 0; i < DUST; i++) {
    motes.set([(rand() - 0.5) * 8.4, 0.2 + rand() * 5.4, -rand() * DUST_LOOP], i * 3)
  }
  const dustGeometry = track(geometries, new BufferGeometry())
  dustGeometry.setAttribute('position', new BufferAttribute(motes, 3))
  const dustMaterial = track(
    materials,
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        uniform float uTime, uDustTravel, uPointScale;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.x += sin(uTime * 0.21 + position.z * 3.0) * 0.35;
          p.y += sin(uTime * 0.17 + position.x * 5.0) * 0.3;
          p.z = mod(position.z + uDustTravel, ${DUST_LOOP.toFixed(1)}) - ${(DUST_LOOP - NEAR_Z).toFixed(1)};
          vec4 mv = viewMatrix * vec4(p, 1.0);
          float depth = -mv.z;
          vAlpha = smoothstep(0.6, 3.0, depth) * (1.0 - smoothstep(12.0, 30.0, depth));
          gl_PointSize = clamp(uPointScale * 0.022 / max(depth, 0.1), 1.0, 5.0 * uPointScale / 800.0);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform float uLevel;
        varying float vAlpha;
        ${SHADE_GLSL}
        void main() {
          float r = 1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5));
          float a = r * vAlpha * (0.12 + uLevel * 0.28) * (1.0 - shadeAt(gl_FragCoord.xy));
          gl_FragColor = vec4(0.82, 0.86, 0.93, a);
        }`,
    }),
  )
  add(new Points(dustGeometry, dustMaterial))

  // ---- lights ----------------------------------------------------------------
  const hemi = new HemisphereLight(0xaeb2b8, 0x060606, 1)
  const key = new DirectionalLight(0xd4d8de, 1)
  key.position.set(0.25, 0.45, 1)
  const fill = new PointLight(0xdfe4ec, 1, 18, 1.7)
  fill.position.set(1.6, 3.1, -9)
  const torch = new PointLight(0xe4e9f2, 0, 9, 1.8) // follows the pointer
  scene.add(hemi, key, fill, torch)

  // ---- state -----------------------------------------------------------------
  const target = { x: 0, y: 0, strength: 0, scroll: 0, level: 0.5 }
  const now = { x: 0, y: 0, strength: 0, scroll: 0, level: 0.5, speed: 0 }
  const size = new Vector2()
  const ray = new Vector3()
  const hit = uniforms.uHit.value
  let time = 0
  let drift = 0
  let active = true
  let disposed = false
  let lost = false
  let raf = 0
  let last = 0 // previous animation frame
  let drawn = 0 // previous render
  let inputAt = -1e9
  let ratioCap = 1.25
  let warmup = 5
  let sampled = 0
  let total = 0
  let shades = []

  function draw() {
    const travel = now.scroll + drift
    uniforms.uTime.value = time
    uniforms.uLevel.value = now.level
    uniforms.uSpeed.value = now.speed
    uniforms.uBlockTravel.value = travel % BLOCK_LOOP
    uniforms.uFrameTravel.value = travel % FRAME_LOOP
    uniforms.uDustTravel.value = (travel + time * 0.12) % DUST_LOOP
    uniforms.uGlowOffset.value = (travel + NEAR_Z) % FRAME_GAP
    uniforms.uPush.value = now.strength
    floor.position.z = travel % SLAB

    const light = 0.35 + now.level * 1.35
    hemi.intensity = 0.34 * light
    key.intensity = 0.55 * light
    fill.intensity = 22 * light

    camera.fov = FOV + now.speed * 9
    camera.updateProjectionMatrix()
    camera.position.set(now.x * 0.5, EYE + now.y * 0.28, 0)
    camera.lookAt(now.x * 0.12, EYE + 0.1 + now.y * 0.08, -12)
    camera.updateMatrixWorld()

    // Where the pointer's ray meets the walls or ceiling.
    ray.set(now.x, now.y, 0.5).unproject(camera).sub(camera.position).normalize()
    let t = 30
    if (ray.x) t = Math.min(t, (Math.sign(ray.x) * (HALF - 0.4) - camera.position.x) / ray.x)
    if (ray.y > 0) t = Math.min(t, (HEIGHT - 0.4 - camera.position.y) / ray.y)
    if (ray.y < 0) t = Math.min(t, camera.position.y / -ray.y)
    hit.copy(camera.position).addScaledVector(ray, t)
    torch.position.set(hit.x * 0.72, clamp(hit.y, 0.8, HEIGHT - 1.4), hit.z + 0.6)
    torch.intensity = 7 * now.strength

    renderer.render(scene, camera)
  }

  function step(dt) {
    const ease = (name, rate) => {
      const diff = target[name] - now[name]
      now[name] = Math.abs(diff) < 0.001 ? target[name] : now[name] + diff * (1 - Math.exp(-rate * dt))
    }
    const before = now.scroll
    ease('x', 5)
    ease('y', 5)
    ease('strength', 4)
    ease('level', 2.2)
    ease('scroll', 7)
    const speed = clamp((Math.abs(now.scroll - before) / dt - 8) / 40, 0, 1)
    now.speed += (speed - now.speed) * (1 - Math.exp(-6 * dt))
    time += dt
    drift = (drift + DRIFT * dt) % (BLOCK_LOOP * FRAME_LOOP)
  }

  const settled = () =>
    Math.abs(target.scroll - now.scroll) < 0.02 && now.speed < 0.02 && Math.abs(target.x - now.x) < 0.02

  const runnable = () => active && !disposed && !lost && !document.hidden

  // The first frames are timed at full rate: too slow lowers the resolution
  // once, still too slow gives up.
  function sample(delta) {
    if (warmup > 0) return void warmup--
    if (sampled >= SAMPLES) return
    total += delta
    if (++sampled < SAMPLES || total / sampled <= SLOW_MS) return
    if (ratioCap > 1 && (window.devicePixelRatio || 1) > 1) {
      ratioCap = 1
      sampled = total = 0
      warmup = 5
      resize()
    } else onSlow?.()
  }

  function tick(stamp) {
    raf = 0
    if (!runnable()) return
    raf = requestAnimationFrame(tick)
    const delta = last ? stamp - last : 0
    last = stamp
    const busy = sampled < SAMPLES || stamp - inputAt < 250 || !settled()
    // Ambient motion alone is drawn at about half rate.
    if (!busy && stamp - drawn < 29) return
    const dt = drawn ? Math.min((stamp - drawn) / 1000, 0.05) : 1 / 60
    drawn = stamp
    step(dt)
    draw()
    if (delta) sample(delta) // last: the listener may dispose us
  }

  function start() {
    if (!raf && runnable()) raf = requestAnimationFrame(tick)
  }

  function halt() {
    cancelAnimationFrame(raf)
    raf = 0
    last = drawn = 0
  }

  function placeShades() {
    const ratio = renderer.getPixelRatio()
    const height = canvas.clientHeight
    uniforms.uShade.value.forEach((v, i) => {
      const r = shades[i]
      if (r) v.set(r.left * ratio, (height - r.bottom) * ratio, r.right * ratio, (height - r.top) * ratio)
      else v.setScalar(-1e4)
    })
    uniforms.uFeather.value = 100 * ratio
  }

  function resize() {
    if (disposed || lost) return
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, ratioCap))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    uniforms.uPointScale.value = renderer.getDrawingBufferSize(size).y
    placeShades()
    draw() // resizing clears the canvas, so repaint in the same task
  }

  const onVisibility = () => (document.hidden ? halt() : start())
  const onContextLost = (event) => {
    event.preventDefault()
    lost = true
    halt()
    onLost?.()
  }
  document.addEventListener('visibilitychange', onVisibility)
  canvas.addEventListener('webglcontextlost', onContextLost)

  resize()
  const readyRaf = requestAnimationFrame(() => {
    if (disposed || lost) return
    onReady?.()
    start()
  })

  return {
    // x and y run from -1 to 1 across the canvas, y up. null releases the pointer.
    setPointer(x, y) {
      if (x === null) target.strength = 0
      else {
        target.x = clamp(x, -1, 1)
        target.y = clamp(y, -1, 1)
        target.strength = 1
      }
      inputAt = performance.now()
    },
    // Camera distance along the corridor, in world units. jump skips the easing.
    setScroll(distance, jump = false) {
      target.scroll = distance
      if (jump) now.scroll = distance
      else inputAt = performance.now()
    },
    // Overall light level, 0..1.
    setLevel(level, jump = false) {
      target.level = level
      if (jump) now.level = level
    },
    // Up to six screen rectangles (CSS px, canvas-relative) to keep quiet.
    setShades(rects) {
      shades = rects.slice(0, MAX_SHADES)
      placeShades()
    },
    resize,
    setActive(on) {
      active = on
      if (on) start()
      else halt()
    },
    dispose() {
      if (disposed) return
      disposed = true
      halt()
      cancelAnimationFrame(readyRaf)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      meshes.forEach((m) => m.dispose())
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      scene.clear()
      renderer.dispose()
      if (!lost) renderer.forceContextLoss()
    },
  }
}
