/**
 * Q Bench 3D scene for the course page scroll tour.
 *
 * This module (and three.js) is loaded with a dynamic import, so it never blocks the first paint.
 *
 * TEMPORARY MODEL: the workstation is built from simple shapes to match the brochure render.
 * When the CAD-based GLB arrives, replace buildProceduralBench() with a GLTFLoader + DRACOLoader
 * load, keep the same ANCHORS (part positions), and retune cam/target values in tourStages.ts.
 */
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { readProgress, TOUR_STAGES } from '../../../data/tourStages'
import { CHIP_H, CHIP_W, CUT_ORDER, FEED_X0, FEED_X1, FEED_Y, FEEDLINE, PADS, RESONATORS } from './chipGeometry'

/**
 * @typedef {{ x: number, y: number, visible: boolean }} Callout  screen position of the active part
 * @typedef {{ id: string, x: number, y: number, visible: boolean }} IntroLabel
 * @typedef {object} MountOptions
 * @property {HTMLCanvasElement} canvas
 * @property {HTMLElement} container   sticky element the canvas fills
 * @property {HTMLElement} section     tall scroll section that drives the tour
 * @property {import('../../../data/tourStages').TourStage[]} stages
 * @property {boolean} reducedMotion
 * @property {boolean} [standalone]  standalone tour page: bench centred in the intro shot, sharper render,
 *   and the simulation monitor beside the bench (anchor id "screen")
 * @property {(p: import('../../../data/tourStages').TourProgress, callout: Callout|null, size: {w: number, h: number, narrow: boolean}, introLabels: IntroLabel[]) => void} onFrame
 *   called every frame with scroll progress, the projected callout point, and intro anchor positions
 * @property {() => void} onReady
 * @property {() => number} [getZoom]  visitor zoom: camera distance multiplier (1 = as scripted, < 1 = closer)
 * @property {() => {bottom: number, right: number}} [getHeroBox]  intro headline box in px, relative to the container
 */

/* Dimensions of the bench (scene units ≈ 10 cm). */
const W = 5.8,
  D = 3.2,
  Y0 = 0.74,
  H = 2.9,
  YT = Y0 + H
const BED_X = -1.5,
  BED_Y = 0.87
const FIX_X = 1.35

/**
 * Starts the scene and returns a cleanup function.
 * @param {MountOptions} o
 */
export function mountBenchTour(o) {
  const { canvas, container, section, stages, reducedMotion } = o

  /* Renderer */
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  })
  // Standalone: render at least 1.5x so edges and text stay crisp even on 1x screens.
  renderer.setPixelRatio(
    o.standalone ? Math.min(Math.max(window.devicePixelRatio, 1.5), 2) : Math.min(window.devicePixelRatio, 1.75)
  )
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100)

  /* Lights (physically based units) */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c2d6, 1.4))
  const sun = new THREE.DirectionalLight(0xffffff, 4.6)
  sun.position.set(5, 9, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(o.standalone ? 2048 : 1024, o.standalone ? 2048 : 1024)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 25 })
  sun.shadow.bias = -0.0006
  scene.add(sun)

  const bench = buildProceduralBench(scene, renderer, o.standalone)

  /* Sizing */
  let w = 1,
    h = 1
  const resize = () => {
    w = container.clientWidth
    h = container.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w / h < 0.8 ? 58 : w / h < 1.2 ? 46 : 36
    camera.updateProjectionMatrix()
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(container)

  /* Pause rendering when the tour is off screen */
  let visible = true
  let raf = 0
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !raf) raf = requestAnimationFrame(loop)
  })
  io.observe(container)

  /* Subtle pointer parallax */
  let mx = 0,
    my = 0
  const onPointer = (e) => {
    mx = e.clientX / window.innerWidth - 0.5
    my = e.clientY / window.innerHeight - 0.5
  }
  if (!reducedMotion) window.addEventListener('pointermove', onPointer, { passive: true })

  const camPos = new THREE.Vector3(...stages[0].cam)
  const camTarget = new THREE.Vector3(...stages[0].target)
  const wantPos = new THREE.Vector3(),
    wantTarget = new THREE.Vector3(),
    A = new THREE.Vector3(),
    B = new THREE.Vector3()
  let offX = 0,
    offY = 0,
    last = performance.now(),
    cutT = 0,
    first = true,
    readySent = false

  function loop(now) {
    raf = 0
    if (!visible) return
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)) // RAF time can be earlier than mount time
    last = now
    const p = readProgress(section, stages.length)
    const a = stages[p.i],
      b = stages[p.i + 1]
    const narrow = w / h < 0.8

    /* Camera: interpolate between the two stages of the current segment, then damp. */
    wantPos.copy(A.set(...a.cam)).lerp(B.set(...b.cam), p.e)
    wantTarget.copy(A.set(...a.target)).lerp(B.set(...b.target), p.e)
    if (narrow) {
      const z = (a.mobileZoom ?? 1) + ((b.mobileZoom ?? 1) - (a.mobileZoom ?? 1)) * p.e
      wantPos.sub(wantTarget).multiplyScalar(z).add(wantTarget)
    }
    const intro = p.i === 0 ? 1 - p.e : 0

    /*
     * Portrait screens (phones, tablets): the headline sits above the model, so the intro shot
     * must fit the model into the space between the bottom of the headline and the bottom of the screen.
     */
    const stacked = w / h < 1
    let introOffX = 0,
      introOffY = 0
    if (intro > 0 && !o.standalone) {
      const hero = o.getHeroBox?.() ?? { bottom: 0, right: 0 }
      let fit = 1
      if (stacked) {
        // Portrait: free space is below the headline.
        const safeTop = Math.min(h * 0.72, Math.max(0, hero.bottom))
        const avail = Math.max(140, h - safeTop - 20)
        fit = Math.min(3.2, Math.max(1, (h * 0.62) / avail))
        introOffY = -(safeTop + avail / 2 - h / 2)
      } else {
        // Landscape: free space is to the right of the headline.
        const safeLeft = Math.min(w * 0.6, Math.max(0, hero.right))
        const avail = Math.max(200, w - safeLeft - 40)
        fit = Math.min(2.6, Math.max(1, (w * 0.74) / avail))
        introOffX = -(safeLeft + avail / 2 - w / 2)
      }
      // Pull the camera back until the model fits, and move its centre into the free space.
      wantPos
        .sub(wantTarget)
        .multiplyScalar(1 + (fit - 1) * intro)
        .add(wantTarget)
      introOffX *= intro
      introOffY *= intro
    }
    // Visitor zoom: move the camera along its line of sight (the damping below smooths the change).
    wantPos.sub(wantTarget).multiplyScalar(o.getZoom?.() ?? 1).add(wantTarget)
    if (intro > 0 && !reducedMotion) {
      const ang = Math.sin(now / 4000) * 0.22 * intro
      const dx = wantPos.x - wantTarget.x,
        dz = wantPos.z - wantTarget.z
      wantPos.x = wantTarget.x + dx * Math.cos(ang) - dz * Math.sin(ang)
      wantPos.z = wantTarget.z + dx * Math.sin(ang) + dz * Math.cos(ang)
    }
    wantPos.x += mx * 0.35
    wantPos.y -= my * 0.2
    const k = first ? 1 : 1 - Math.exp(-dt * 5)
    first = false
    camPos.lerp(wantPos, k)
    camTarget.lerp(wantTarget, k)
    camera.position.copy(camPos)
    camera.lookAt(camTarget)
    /* Intro shot: shift the model right of the headline (landscape) or below it (portrait). */
    offX += (introOffX - offX) * k
    offY += (introOffY - offY) * k
    camera.setViewOffset(w, h, offX, offY, w, h)

    /* Laser cutting animation */
    cutT = (cutT + dt * (reducedMotion ? 0.03 : 0.06)) % 1.15
    if (o.standalone) {
      // Between the cutting-bed stop and the fixture stop, the cut board travels across with the camera.
      const bedAt = stages.findIndex((s) => s.part?.anchor === 'bed')
      const fixAt = stages.findIndex((s) => s.part?.anchor === 'fixture')
      bench.moveBoard(Math.max(0, Math.min(1, (p.i + p.e - bedAt) / (fixAt - bedAt))))
    }
    bench.updateLaser(cutT)
    // The monitor grows in only while the camera is heading to, or resting at, the screen stop.
    bench.showScreen(stages[p.i].part?.anchor === 'screen' || stages[p.i + 1].part?.anchor === 'screen', dt, !reducedMotion)

    renderer.render(scene, camera)

    /* Callout position for the active part */
    let callout = null
    const part = stages[p.active].part
    if (part && p.hold) {
      const v = bench.anchor(part.anchor).project(camera)
      callout = { x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h, visible: v.z < 1 }
    }
    const introLabels = []
    if (window.innerWidth >= 1024 && p.i === 0 && p.e < 0.3) {
      for (const id of ['laser', 'bed', 'sma']) {
        const v = bench.anchor(id).project(camera)
        const x = (v.x * 0.5 + 0.5) * w
        const y = (-v.y * 0.5 + 0.5) * h
        introLabels.push({
          id,
          x,
          y,
          visible: v.z > -1 && v.z < 1 && x > 0 && x < w && y > 0 && y < h,
        })
      }
    }
    o.onFrame(p, callout, { w, h, narrow }, introLabels)
    if (!readySent) {
      readySent = true
      o.onReady()
    }

    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    window.removeEventListener('pointermove', onPointer)
    scene.traverse((obj) => {
      const mesh = obj
      mesh.geometry?.dispose()
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      mats.forEach((m) => {
        m.map?.dispose()
        m.dispose()
      })
    })
    scene.environment?.dispose()
    renderer.dispose()
  }
}

/**
 * Static hero preview: slow auto-orbit + drag to rotate. No scroll tour.
 * @param {{ canvas: HTMLCanvasElement, container: HTMLElement, reducedMotion: boolean, onReady?: () => void }} o
 */
export function mountBenchPreview(o) {
  const { canvas, container, reducedMotion } = o
  const intro = TOUR_STAGES[0]
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.92
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()

  const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c2d6, 1.4))
  const sun = new THREE.DirectionalLight(0xffffff, 4.6)
  sun.position.set(5, 9, 6)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  scene.add(sun)

  const bench = buildProceduralBench(scene, renderer, false)
  const target = new THREE.Vector3(...intro.target)
  const basePos = new THREE.Vector3(...intro.cam)
  const offset = basePos.clone().sub(target)
  let azimuth = Math.atan2(offset.x, offset.z)
  let polar = Math.acos(Math.max(-1, Math.min(1, offset.y / offset.length())))
  const radius = offset.length()
  let drag = false
  let lastX = 0
  let lastY = 0
  let auto = !reducedMotion

  const onPointerDown = (e) => {
    drag = true
    lastX = e.clientX
    lastY = e.clientY
    auto = false
  }
  const onPointerUp = () => {
    drag = false
  }
  const onPointerMove = (e) => {
    if (!drag) return
    azimuth -= (e.clientX - lastX) * 0.005
    polar = Math.max(0.25, Math.min(1.35, polar + (e.clientY - lastY) * 0.005))
    lastX = e.clientX
    lastY = e.clientY
  }
  container.addEventListener('pointerdown', onPointerDown)
  window.addEventListener('pointerup', onPointerUp)
  window.addEventListener('pointermove', onPointerMove)

  let w = 1
  let h = 1
  const resize = () => {
    w = container.clientWidth
    h = container.clientHeight
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = w / h < 0.8 ? 58 : w / h < 1.2 ? 46 : 36
    camera.updateProjectionMatrix()
  }
  resize()
  const ro = new ResizeObserver(resize)
  ro.observe(container)

  let visible = true
  let raf = 0
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible && !raf) raf = requestAnimationFrame(loop)
  })
  io.observe(container)

  let last = performance.now()
  let cutT = 0
  let ready = false

  function loop(now) {
    raf = 0
    if (!visible) return
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000))
    last = now
    if (auto && !reducedMotion) azimuth += dt * 0.12
    const sinP = Math.sin(polar)
    const pos = new THREE.Vector3(
      target.x + radius * sinP * Math.sin(azimuth),
      target.y + radius * Math.cos(polar),
      target.z + radius * sinP * Math.cos(azimuth),
    )
    camera.position.copy(pos)
    camera.lookAt(target)
    cutT = (cutT + dt * 0.05) % 1.15
    bench.updateLaser(cutT)
    bench.showScreen(false, dt, false)
    renderer.render(scene, camera)
    if (!ready) {
      ready = true
      o.onReady?.()
    }
    raf = requestAnimationFrame(loop)
  }
  raf = requestAnimationFrame(loop)

  return () => {
    cancelAnimationFrame(raf)
    ro.disconnect()
    io.disconnect()
    container.removeEventListener('pointerdown', onPointerDown)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointermove', onPointerMove)
    scene.traverse((obj) => {
      const mesh = obj
      mesh.geometry?.dispose()
      const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      mats.forEach((m) => {
        m.map?.dispose()
        m.dispose()
      })
    })
    scene.environment?.dispose()
    renderer.dispose()
  }
}

/* ------------------------------------------------------------------ */
/* Procedural model                                                     */
/* ------------------------------------------------------------------ */

function buildProceduralBench(scene, renderer, standalone = false) {
  const G = new THREE.Group()
  scene.add(G)

  const std = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0, ...opts })

  const box = (w, h, d, m, x, y, z, r = 0, parent = G) => {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 3, r) : new THREE.BoxGeometry(w, h, d)
    const mesh = new THREE.Mesh(geo, m)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  const cyl = (r, h, m, x, y, z, axis = 'y', seg = 32, parent = G) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m)
    mesh.position.set(x, y, z)
    if (axis === 'x') mesh.rotation.z = Math.PI / 2
    if (axis === 'z') mesh.rotation.x = Math.PI / 2
    mesh.castShadow = true
    parent.add(mesh)
    return mesh
  }
  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
    return t
  }
  const texPlane = (w, d, map, x, y, z, parent = G) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, roughness: 0.55 }))
    mesh.rotation.x = -Math.PI / 2
    mesh.position.set(x, y, z)
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  /* Materials */
  const body = std(0x0d0e12, { roughness: 0.38, metalness: 0.2, envMapIntensity: 0.35 })
  const deck = std(0x23262c, { roughness: 0.9, envMapIntensity: 0.3 })
  const frame = std(0x0a0b0d, { roughness: 0.4, metalness: 0.4, envMapIntensity: 0.35 })
  const red = new THREE.MeshBasicMaterial({ color: 0xe3160b, toneMapped: false })
  const gold = std(0xd4a94f, { metalness: 1, roughness: 0.28 })
  const steel = std(0xb9bec7, { metalness: 0.85, roughness: 0.32 })
  const knob = std(0x1a1c21, { metalness: 0.5, roughness: 0.3, envMapIntensity: 0.4 })
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xd3f0ec,
    transparent: true,
    opacity: 0.07,
    roughness: 0.03,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 0.8,
  })

  /* Base, red strip, deck */
  box(6.2, 0.7, 3.5, body, 0, 0.35, 0, 0.08)
  box(6.26, 0.06, 0.02, red, 0, 0.56, 1.76)
  box(0.02, 0.06, 3.56, red, 3.12, 0.56, 0)
  box(0.02, 0.06, 3.56, red, -3.12, 0.56, 0)
  box(6.0, 0.04, 3.3, deck, 0, 0.72, 0)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: 0.16 }))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const glowTexture = canvasTex(512, 512, (g, w, h) => {
    const gradient = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    gradient.addColorStop(0, 'rgba(255,255,255,0.9)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gradient
    g.fillRect(0, 0, w, h)
  })
  const groundGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, depthWrite: false, toneMapped: false })
  )
  groundGlow.rotation.x = -Math.PI / 2
  groundGlow.position.y = 0.002
  scene.add(groundGlow)

  for (const [inner, outer, y] of [
    [4.6, 4.62, 0.003],
    [5.6, 5.615, 0.004],
  ]) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(inner, outer, 128),
      new THREE.MeshBasicMaterial({
        color: 0x0f1a8c,
        opacity: 0.12,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      })
    )
    ring.rotation.x = -Math.PI / 2
    ring.position.y = y
    scene.add(ring)
  }

  /* Front label plate and buttons */
  const label = canvasTex(1024, 216, (g, w, h) => {
    g.fillStyle = '#1d3784'
    g.fillRect(0, 0, w, h)
    g.fillStyle = '#fff'
    g.font = '800 92px "Inter Tight Variable", Arial, sans-serif'
    g.fillText('Q Bench', 44, 112)
    g.globalAlpha = 0.85
    g.font = '600 34px "Inter Variable", Arial, sans-serif'
    g.fillText('RESONATOR WORKSTATION', 48, 168)
    g.globalAlpha = 1
    g.fillStyle = '#e3160b'
    g.fillRect(640, 70, 330, 16)
    g.fillStyle = '#fff'
    g.fillRect(640, 104, 240, 10)
  })
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.42),
    new THREE.MeshStandardMaterial({ map: label, roughness: 0.35, metalness: 0.1 })
  )
  plate.position.set(-1.7, 0.3, 1.752)
  G.add(plate)
  for (let i = 0; i < 3; i++) {
    cyl(0.1, 0.07, knob, 1.62 + i * 0.42, 0.32, 1.785, 'z')
    cyl(0.12, 0.02, frame, 1.62 + i * 0.42, 0.32, 1.755, 'z')
  }

  /* Glass enclosure and frame */
  const glassPanel = (w, h, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass)
    m.position.set(x, y, z)
    m.rotation.set(rx, ry, 0)
    m.renderOrder = 2
    G.add(m)
  }
  glassPanel(W, H, 0, Y0 + H / 2, D / 2)
  glassPanel(W, H, 0, Y0 + H / 2, -D / 2)
  glassPanel(D, H, W / 2, Y0 + H / 2, 0, 0, Math.PI / 2)
  glassPanel(D, H, -W / 2, Y0 + H / 2, 0, 0, Math.PI / 2)
  glassPanel(W, D, 0, YT, 0, -Math.PI / 2)
  const t = 0.07
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, H, t, frame, (sx * W) / 2, Y0 + H / 2, (sz * D) / 2)
  for (const y of [Y0 + t / 2, YT]) {
    for (const sz of [-1, 1]) box(W + t, t, t, frame, 0, y, (sz * D) / 2)
    for (const sx of [-1, 1]) box(t, t, D + t, frame, (sx * W) / 2, y, 0)
  }

  /* Laser gantry: carriage moves in X, head moves in Z */
  const carriage = new THREE.Group()
  G.add(carriage)
  box(0.14, 0.09, D - 0.1, frame, 0, YT - 0.09, 0, 0, carriage)
  const head = new THREE.Group()
  head.position.y = 3.0
  carriage.add(head)
  box(0.18, 0.3, 0.18, frame, 0, 0.55, 0, 0, head)
  box(0.62, 0.12, 0.62, red, 0, 0.5, 0, 0.03, head)
  box(0.5, 0.9, 0.5, body, 0, 0, 0, 0.05, head)
  box(0.3, 0.04, 0.02, red, 0, 0.25, 0.252, 0, head)
  cyl(0.075, 0.3, steel, 0, -0.6, 0, 'y', 32, head)
  cyl(0.035, 0.08, frame, 0, -0.79, 0, 'y', 24, head)

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 1, 8),
    new THREE.MeshBasicMaterial({
      color: 0xff2a14,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  const glow = new THREE.Mesh(
    new THREE.CylinderGeometry(0.026, 0.014, 1, 16),
    new THREE.MeshBasicMaterial({
      color: 0xff3a20,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  )
  G.add(beam, glow)

  /* Chip layout helpers: layout units (900 × 720, y down) → texture pixels or world units */
  const drawChip = (
    g,
    ox,
    oy,
    k,
    o // { trace: colour, pad: colour, width: px, dashed?: boolean }
  ) => {
    const P = ([x, y]) => [ox + x * k, oy + y * k]
    // Hatched launch pads
    for (const pad of PADS) {
      const pts = pad.map(P)
      g.save()
      g.beginPath()
      pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.closePath()
      g.strokeStyle = o.pad
      g.lineWidth = Math.max(1, o.width * 0.5)
      g.stroke()
      g.clip()
      g.globalAlpha = 0.6
      for (let d = -400; d < 400; d += 7) {
        g.beginPath()
        g.moveTo(pts[0][0] + d, pts[0][1] - 200)
        g.lineTo(pts[0][0] + d + 200, pts[0][1])
        g.stroke()
      }
      g.restore()
    }
    g.strokeStyle = o.trace
    g.lineWidth = o.width
    g.lineCap = 'round'
    g.lineJoin = 'round'
    if (o.dashed) g.setLineDash([o.width * 3, o.width * 2.5])
    for (const tr of [FEEDLINE, ...RESONATORS]) {
      g.beginPath()
      tr.map(P).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
      g.stroke()
    }
    g.setLineDash([])
  }

  /* Cutting bed: the laser cuts the chip layout, trace by trace */
  const BED_K = 1.2 / CHIP_W
  const bedWorld = ([x, y]) => [BED_X + (x - CHIP_W / 2) * BED_K, (y - CHIP_H / 2) * BED_K]
  box(1.75, 0.1, 1.45, steel, BED_X, 0.79, 0, 0.02)
  const bedTex = canvasTex(1024, 788, (g, w, h) => {
    g.fillStyle = '#d8ccae'
    g.fillRect(0, 0, w, h)
    const k = (w * (1.2 / 1.3)) / CHIP_W
    drawChip(g, (w - CHIP_W * k) / 2, (h - CHIP_H * k) / 2, k, {
      trace: 'rgba(227,22,11,.30)',
      pad: 'rgba(227,22,11,.30)',
      width: 2.5,
      dashed: true,
    })
    g.strokeStyle = 'rgba(15,26,140,.35)'
    g.lineWidth = 2
    for (const [x, y] of [
      [20, 20],
      [w - 20, 20],
      [20, h - 20],
      [w - 20, h - 20],
    ]) {
      g.beginPath()
      g.moveTo(x - 12, y)
      g.lineTo(x + 12, y)
      g.moveTo(x, y - 12)
      g.lineTo(x, y + 12)
      g.stroke()
    }
  })
  // The board and its cut lines are one group, so the standalone tour can carry it to the fixture.
  const board = new THREE.Group()
  G.add(board)
  let boardT = 0 // 0 = on the cutting bed, 1 = on the measurement fixture
  box(1.3, 0.03, 1.0, std(0xd8ccae, { roughness: 0.7 }), BED_X, 0.855, 0, 0, board)
  texPlane(1.3, 1.0, bedTex, BED_X, BED_Y + 0.0005, 0, board)

  // Cut timeline: every trace resampled by length; the beam switches off while travelling between traces.
  /** @type {{ x: number, z: number, trace: number, cut: boolean }[]} */
  const timeline = []
  const cutLines = [] // { geo, first, count } per trace
  CUT_ORDER.forEach((trace, ti) => {
    const world = trace.map(bedWorld)
    const len = world.slice(1).reduce((acc, p, i) => acc + Math.hypot(p[0] - world[i][0], p[1] - world[i][1]), 0)
    const pts = resample(world, Math.max(12, Math.round(len * 220)))
    const prev = timeline[timeline.length - 1]
    if (prev)
      for (let j = 1; j <= 10; j++) {
        const t = j / 11
        timeline.push({
          x: prev.x + (pts[0][0] - prev.x) * t,
          z: prev.z + (pts[0][1] - prev.z) * t,
          trace: ti,
          cut: false,
        })
      }
    const first = timeline.length
    pts.forEach(([x, z]) => timeline.push({ x, z, trace: ti, cut: true }))
    const geo = new THREE.BufferGeometry().setFromPoints(pts.map(([x, z]) => new THREE.Vector3(x, BED_Y + 0.002, z)))
    board.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x6b2a12 })))
    cutLines.push({ geo, first, count: pts.length })
  })
  const spot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd9b0 }))
  const spark = new THREE.PointLight(0xff4a22, 4, 1.4, 2)
  G.add(spot, spark)

  /* Measurement fixture holding the finished chip, fed by the two SMA ports */
  box(2.5, 0.12, 1.35, std(0xe4e1da, { roughness: 0.6 }), FIX_X, 0.8, 0, 0.02)
  const FIX_K = (1.05 * 0.9) / CHIP_H // world units per layout unit on the fixture
  const fixTex = canvasTex(1100, 525, (g, w, h) => {
    g.fillStyle = '#ebe6da'
    g.fillRect(0, 0, w, h)
    const k = (h * 0.9) / CHIP_H
    const ox = (w - CHIP_W * k) / 2,
      oy = (h - CHIP_H * k) / 2
    // Centre conductor from each SMA edge to the launcher tip
    g.strokeStyle = '#b8743a'
    g.lineWidth = 6
    const fy = oy + FEED_Y * k
    g.beginPath()
    g.moveTo(0, fy)
    g.lineTo(ox + FEED_X0 * k, fy)
    g.moveTo(ox + FEED_X1 * k, fy)
    g.lineTo(w, fy)
    g.stroke()
    // Standalone tour: the fixture starts empty and the cut board arrives from the bed.
    if (!standalone) drawChip(g, ox, oy, k, { trace: '#b8743a', pad: '#b8743a', width: 4 })
    g.fillStyle = '#2b2e35'
    for (const [a, c] of [
      [50, 50],
      [w - 50, 50],
      [50, h - 50],
      [w - 50, h - 50],
    ]) {
      g.beginPath()
      g.arc(a, c, 11, 0, Math.PI * 2)
      g.fill()
    }
  })
  box(2.2, 0.03, 1.05, std(0xebe6da, { roughness: 0.7 }), FIX_X, 0.875, 0)
  texPlane(2.2, 1.05, fixTex, FIX_X, 0.8905, 0)
  for (const sx of [-1, 1]) {
    const x = FIX_X + sx * 1.2
    box(0.16, 0.18, 0.3, steel, x, 0.95, 0, 0.02)
    cyl(0.07, 0.36, gold, x + sx * 0.2, 0.97, 0, 'x')
    cyl(0.115, 0.08, gold, x + sx * 0.08, 0.97, 0, 'x', 6)
  }
  for (const [dx, dz] of [
    [-0.95, -0.42],
    [0.95, 0.42],
  ])
    cyl(0.025, 0.12, red, FIX_X + dx, 0.95, dz)

  /* Measurement monitor: a stand-alone screen showing the measured S21 dip next to the simulation */
  let mon = null
  let monScale = 0
  let monTime = 0 // seconds the monitor has been fully shown; drives the sweep
  let lastSweep = 1
  let drawSweep = null
  if (standalone) {
    mon = new THREE.Group()
    mon.visible = false
    mon.position.set(-4.7, 0, 0.6)
    mon.rotation.y = -0.4
    scene.add(mon)
    /** Resonance dip in screen pixels: centre x0, with a little noise on the measured trace. */
    const dipY = (x, x0, noisy) => 210 + 220 / (1 + ((x - x0) / 34) ** 2) + (noisy ? ((x * 7919) % 11) * 0.2 - 1 : 0)
    const trace = (g, x0, color, dashed, noisy, xEnd) => {
      g.strokeStyle = color
      g.lineWidth = 5
      g.setLineDash(dashed ? [14, 10] : [])
      g.beginPath()
      for (let x = 60; x <= xEnd; x += 2) {
        if (x === 60) g.moveTo(x, dipY(x, x0, noisy))
        else g.lineTo(x, dipY(x, x0, noisy))
      }
      g.stroke()
      g.setLineDash([])
    }
    /** Draws the screen. `sweep` 0..1 is how far the VNA has swept: the measured trace is drawn up to there. */
    const drawScreen = (g, w, h, sweep) => {
      g.fillStyle = '#0b1020'
      g.fillRect(0, 0, w, h)
      g.fillStyle = '#fff'
      g.font = '700 40px "Inter Variable", Arial, sans-serif'
      g.fillText('S21 · measured on the VNA', 40, 70)
      g.fillStyle = '#8fa0c8'
      g.font = '500 26px "Inter Variable", Arial, sans-serif'
      g.fillText('Fit with scikit-rf: f₀ and Q', 40, 112)
      g.strokeStyle = 'rgba(143,160,200,.3)'
      g.lineWidth = 1
      for (let i = 0; i <= 4; i++) {
        g.beginPath()
        g.moveTo(60, 190 + i * 90)
        g.lineTo(w - 40, 190 + i * 90)
        g.stroke()
      }
      trace(g, 560, '#8fa0c8', true, false, w - 40)
      const head = 60 + sweep * (w - 100)
      trace(g, 548, '#ff5a3c', false, true, head)
      if (sweep < 1) {
        g.fillStyle = '#ffd9b0'
        g.beginPath()
        g.arc(head, dipY(head, 548, true), 9, 0, Math.PI * 2)
        g.fill()
      }
      g.globalAlpha = Math.max(0, Math.min(1, (head - 600) / 120))
      g.fillStyle = '#fff'
      g.font = '600 30px "Inter Variable", Arial, sans-serif'
      g.fillText('f₀ ≈ 4.98 GHz', 620, 330)
      g.globalAlpha = 1
      g.fillStyle = '#8fa0c8'
      g.font = '500 24px "Inter Variable", Arial, sans-serif'
      g.fillText('Dashed: simulation   Solid: measurement', 40, h - 36)
    }
    const map = canvasTex(1024, 640, (g, w, h) => drawScreen(g, w, h, 1))
    const screenCtx = map.image.getContext('2d')
    drawSweep = (sweep) => {
      drawScreen(screenCtx, 1024, 640, sweep)
      map.needsUpdate = true
    }
    box(2.7, 1.7, 0.08, frame, 0, 1.6, 0, 0.03, mon)
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 1.56),
      new THREE.MeshBasicMaterial({ map, toneMapped: false })
    )
    face.position.set(0, 1.6, 0.045)
    mon.add(face)
    cyl(0.06, 0.7, steel, 0, 0.4, -0.04, 'y', 16, mon)
    box(1.0, 0.05, 0.6, frame, 0, 0.025, -0.04, 0.01, mon)
  }

  /* Part anchor points used by the callouts */
  const V = new THREE.Vector3()
  const ANCHORS = {
    screen: () => mon.localToWorld(V.set(1.25, 2.5, 0.05)),
    enclosure: () => V.set(-W / 2, YT, D / 2),
    laser: () => V.set(carriage.position.x + 0.25, 3.15, head.position.z + 0.25),
    bed: () => {
      const [x, z] = bedWorld([222, 400])
      return V.set(x, BED_Y, z)
    },
    fixture: () => V.set(FIX_X + (320 - CHIP_W / 2) * FIX_K, 0.9, (300 - CHIP_H / 2) * FIX_K),
    sma: () => V.set(FIX_X + 1.4, 0.97, 0),
    panel: () => V.set(2.04, 0.32, 1.82),
  }

  return {
    anchor: (id) => ANCHORS[id](),
    /**
     * Shows or hides the measurement monitor (it scales in and out). With `animate`, the trace is swept
     * like a live VNA reading once the monitor is fully shown: 3.5 s of sweep, a pause, then again.
     */
    showScreen(show, dt, animate) {
      if (!mon) return
      monScale += ((show ? 1 : 0) - monScale) * (1 - Math.exp(-dt * 6))
      mon.visible = monScale > 0.01
      mon.scale.setScalar(Math.max(0.001, monScale))
      if (!animate) return
      if (!show && monScale < 0.02) monTime = 0
      else if (monScale > 0.9) monTime += dt
      const sweep = Math.min(1, (monTime % 6) / 3.5)
      if (sweep !== lastSweep) {
        lastSweep = sweep
        drawSweep(sweep)
      }
    },
    /** Carries the cut board from the bed (t = 0) to the fixture (t = 1), lifting it on the way. */
    moveBoard(t) {
      boardT = t
      board.position.set(t * (FIX_X - BED_X), t * 0.0515 + Math.sin(Math.PI * t) * 0.55, 0)
    },
    /** t runs 0..1.15: cutting while < 1, then a short pause before the next cut. */
    updateLaser(t) {
      // Once the board leaves the bed, the cuts are finished and the laser stays off.
      const away = boardT > 0.001
      const q = away ? 1 : Math.min(1, t)
      const idx = Math.min(timeline.length - 1, Math.floor(q * timeline.length))
      cutLines.forEach(({ geo, first, count }) => geo.setDrawRange(0, Math.max(0, Math.min(count, idx - first + 1))))
      const cur = timeline[idx]
      const on = !away && t < 1 && cur.cut
      carriage.position.x = cur.x
      head.position.z = cur.z
      const top = 2.2,
        bot = BED_Y + 0.005,
        len = top - bot
      beam.visible = glow.visible = spot.visible = on
      spark.intensity = on ? 3.5 + Math.random() * 2 : 0
      beam.scale.y = glow.scale.y = len
      beam.position.set(cur.x, bot + len / 2, cur.z)
      glow.position.copy(beam.position)
      spot.position.set(cur.x, bot + 0.01, cur.z)
      spark.position.set(cur.x, bot + 0.08, cur.z)
    },
  }
}

/** Evenly resamples a polyline into n points. */
function resample(pts, n) {
  const len = [0]
  for (let i = 1; i < pts.length; i++)
    len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]))
  const total = len[len.length - 1]
  const out = []
  let j = 1
  for (let q = 0; q < n; q++) {
    const d = (total * q) / (n - 1)
    while (j < len.length - 1 && len[j] < d) j++
    const t = (d - len[j - 1]) / (len[j] - len[j - 1] || 1)
    out.push([pts[j - 1][0] + (pts[j][0] - pts[j - 1][0]) * t, pts[j - 1][1] + (pts[j][1] - pts[j - 1][1]) * t])
  }
  return out
}
