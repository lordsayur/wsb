<template>
  <div ref="rootEl" class="scene" role="img" :aria-label="label" :data-ready="ready || undefined">
    <canvas ref="canvasEl" />
    <span v-for="tag in tags" :key="tag.id" class="tag" :style="tag.style" aria-hidden="true">{{ tag.text }}</span>
  </div>
</template>

<script setup lang="ts">
// specs/eclipses/spec.md — organism: the sun, the Earth and the moon with their shadows,
// in 3D. Plain three.js: everything moves from outside, so a frame is drawn only when
// something changed. Client-only, and loaded only when the page asks for it.
import { onBeforeUnmount, onMounted, ref, watch, type CSSProperties } from 'vue'
import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Line,
  LineBasicMaterial,
  LineLoop,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Texture,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { BRUNEI_PLACE, MOON_RADIUS, type EclipseBody, type Pass, type Shadow } from '@wsb/core/eclipse'
import {
  LEAST_SPOT,
  MOON_X,
  SUN_BALL,
  moonPlace,
  shadowTube,
  type EclipseView,
} from '~/utils/eclipse'

const props = defineProps<{
  body: EclipseBody
  shadow: Shadow
  view: EclipseView
  /** The full or new moons of a year, to see how most of them miss. */
  passes?: Pass[]
  /** The one the shadow is of. */
  pass?: Pass
  /** The picture in words. */
  label: string
  names: { sun: string; earth: string; moon: string; brunei: string }
}>()

const rootEl = ref<HTMLElement | null>(null)
const canvasEl = ref<HTMLCanvasElement | null>(null)
const ready = ref(false)
const tags = ref<{ id: string; text: string; style: CSSProperties }[]>([])

// slop-ok: a picture of space, the same in both themes
const COLOURS = { space: '#16203a', sun: '#ffdf8f', umbra: '#000000', penumbra: '#8fa3c4', line: '#c9d6ee', brunei: '#ffd23f', hit: '#e2683c' } // slop-ok

// --- Balls: sunlight from the left, and the shadow that falls on them ---

const VERTEX = `
varying vec2 vUv; varying vec3 vPlace; varying vec3 vNormalW;
void main() {
  vUv = uv;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  vNormalW = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * place;
}`
const FRAGMENT = `
uniform sampler2D map; uniform vec2 axis; uniform float umbra; uniform float penumbra;
uniform vec3 glow; uniform vec3 lift; uniform float night; uniform float rest;
varying vec2 vUv; varying vec3 vPlace; varying vec3 vNormalW;
void main() {
  vec3 ground = texture2D(map, vUv).rgb + lift;
  float day = smoothstep(-0.08, 0.3, -vNormalW.x);
  float off = distance(vPlace.yz, axis);
  float light = max(rest, smoothstep(umbra, penumbra, off));
  float dark = 1.0 - smoothstep(umbra * 0.94, umbra * 1.04, off);
  gl_FragColor = vec4(ground * (night + day * light * 1.25) + ground * glow * dark * day, 1.0);
  #include <colorspace_fragment>
}`

const ball = (lift: [number, number, number], night: number) =>
  new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      map: { value: null },
      axis: { value: new Vector2(99, 99) },
      umbra: { value: 1 },
      penumbra: { value: 1 },
      glow: { value: new Vector3() },
      lift: { value: new Vector3(...lift) },
      night: { value: night },
      rest: { value: 0 },
    },
  })

/** So much of the daylight is left in the middle of a ring eclipse. */
const RING_LIGHT = 0.12

let renderer: WebGLRenderer | null = null
let controls: OrbitControls | null = null
let observer: ResizeObserver | null = null
let gone = false
let aimed = false

const scene = new Scene()
/** Half of what the camera takes in across, as a slope: 40° in all. */
const MOST_ACROSS = Math.tan(Math.PI / 9)
const camera = new PerspectiveCamera(40, 1, 0.05, 120)

const earth = new Mesh(new SphereGeometry(1, 64, 48), ball([0.012, 0.03, 0.06], 0.1))
const moon = new Mesh(new SphereGeometry(MOON_RADIUS, 48, 32), ball([0, 0, 0], 0.05))
const sun = new Group()
const sunBall = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ color: COLOURS.sun, transparent: true }))
// Over its own shine.
sunBall.renderOrder = 1
sun.add(sunBall)

const pin = new Mesh(new SphereGeometry(0.028, 16, 12), new MeshBasicMaterial({ color: COLOURS.brunei }))
{
  const lat = (BRUNEI_PLACE.latitude * Math.PI) / 180
  const lon = (BRUNEI_PLACE.longitude * Math.PI) / 180
  // As the picture is wrapped: Greenwich to +x, 90° east to −z.
  pin.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon))
  earth.add(pin)
}

const veil = (color: string, opacity: number) =>
  new MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: DoubleSide })
const umbraMesh = new Mesh(new BufferGeometry(), veil(COLOURS.umbra, 0.55))
const penumbraMesh = new Mesh(new BufferGeometry(), veil(COLOURS.penumbra, 0.16))
penumbraMesh.renderOrder = 1
umbraMesh.renderOrder = 2

/** The Earth's shadow cut across where the moon goes through it. */
const cut = new Group()
const ring = (color: string) => {
  const points = Array.from({ length: 96 }, (_, i) => {
    const turn = (i / 96) * Math.PI * 2
    return new Vector3(0, Math.cos(turn), Math.sin(turn))
  })
  return new LineLoop(new BufferGeometry().setFromPoints(points), new LineBasicMaterial({ color, transparent: true, opacity: 0.8 }))
}
const umbraRing = ring(COLOURS.hit)
const penumbraRing = ring(COLOURS.line)
const disc = new CircleGeometry(1, 96).rotateY(-Math.PI / 2)
const umbraDisc = new Mesh(disc, veil(COLOURS.hit, 0.16))
const penumbraDisc = new Mesh(disc, veil(COLOURS.penumbra, 0.14))
cut.add(umbraRing, penumbraRing, umbraDisc, penumbraDisc)

const year = new Group()
const orbit = new LineLoop(new BufferGeometry(), new LineBasicMaterial({ color: COLOURS.line, transparent: true, opacity: 0.55 }))
scene.add(earth, moon, sun, penumbraMesh, umbraMesh, cut, year, orbit)

function halo(): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!
  const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0.3, 'rgb(255 214 130 / 0.75)')
  fade.addColorStop(0.55, 'rgb(255 190 100 / 0.2)')
  fade.addColorStop(1, 'rgb(255 180 90 / 0)')
  pen.fillStyle = fade
  pen.fillRect(0, 0, 128, 128)
  return new CanvasTexture(canvas)
}

// --- Placing ---

function tube(mesh: Mesh, which: 'umbra' | 'penumbra') {
  mesh.geometry.dispose()
  const { up, side } = props.shadow
  mesh.geometry = new LatheGeometry(
    shadowTube(props.body, props.shadow, which).map(([x, radius]) => new Vector2(radius, x)),
    64,
  )
    // Lathes stand up along y; sunlight runs along x.
    .rotateZ(-Math.PI / 2)
    .translate(0, props.body === 'sun' ? up : 0, props.body === 'sun' ? side : 0)
}

/** The moon's tilted way round the Earth, through this month's full or new moon. */
function placeYear() {
  for (const dot of year.children as Mesh[]) (dot.material as MeshBasicMaterial).dispose()
  year.clear()
  const { passes, pass, body } = props
  year.visible = orbit.visible = Boolean(pass)
  if (!passes || !pass) return
  for (const item of passes) {
    if (item === pass) continue
    const dot = new Mesh(
      moon.geometry,
      new MeshBasicMaterial({ color: item.eclipse ? COLOURS.hit : COLOURS.line, transparent: true, opacity: 0.45 }),
    )
    dot.position.set(MOON_X[body], item.up, 0)
    year.add(dot)
  }
  // 5.1° at the moon's true distance, in Earth radii.
  const height = Math.max(5.4, Math.abs(pass.up))
  const phase = Math.asin(pass.up / height)
  const start = pass.rising ? phase : Math.PI - phase
  const reach = Math.abs(MOON_X[body])
  // Eastward: seen from the north, against the clock.
  const face = body === 'moon' ? 0 : Math.PI
  orbit.geometry.dispose()
  orbit.geometry = new BufferGeometry().setFromPoints(
    Array.from({ length: 128 }, (_, i) => {
      const turn = (i / 128) * Math.PI * 2
      return new Vector3(
        Math.cos(face + turn) * reach,
        Math.sin(start + turn) * height,
        -Math.sin(face + turn) * reach,
      )
    }),
  )
}

const matrix = new Matrix4()
function place() {
  const { body, shadow, view } = props
  const lunar = body === 'moon'
  const where = moonPlace(body, shadow)
  moon.position.set(...where)
  // Its known face looks at the Earth.
  moon.rotation.y = lunar ? Math.PI : 0

  const pole = new Vector3(...shadow.pole)
  const greenwich = new Vector3(...shadow.greenwich)
  matrix.makeBasis(greenwich, pole, new Vector3().crossVectors(greenwich, pole))
  earth.quaternion.setFromRotationMatrix(matrix)

  sun.position.set(SUN_BALL[body].x, 0, 0)
  sun.scale.setScalar(SUN_BALL[body].radius)

  const onMoon = moon.material.uniforms
  onMoon.axis!.value.set(...(lunar ? [0, 0] : [99, 99]))
  onMoon.umbra!.value = shadow.umbra
  onMoon.penumbra!.value = shadow.penumbra
  onMoon.glow!.value.set(0.95, 0.27, 0.12)
  const onEarth = earth.material.uniforms
  onEarth.axis!.value.set(...(lunar ? [99, 99] : [shadow.up, shadow.side]))
  onEarth.umbra!.value = Math.max(LEAST_SPOT, Math.abs(shadow.umbra))
  onEarth.penumbra!.value = shadow.penumbra
  onEarth.rest!.value = shadow.umbra < 0 ? RING_LIGHT : 0

  tube(umbraMesh, 'umbra')
  tube(penumbraMesh, 'penumbra')
  // Looking along them, they would only stand in the way.
  umbraMesh.visible = penumbraMesh.visible = view !== 'along'
  // What the shadow falls on has to show through it.
  umbraMesh.material.opacity = lunar && view === 'side' ? 0.55 : 0.35
  cut.visible = lunar
  cut.position.x = MOON_X.moon
  umbraRing.scale.setScalar(shadow.umbra)
  umbraDisc.scale.setScalar(shadow.umbra)
  penumbraRing.scale.setScalar(shadow.penumbra)
  penumbraDisc.scale.setScalar(shadow.penumbra)
  placeYear()
  draw()
}

// --- Looking ---

interface Look {
  target: readonly [number, number, number]
  from: readonly [number, number, number]
  /** What has to fit, across and up. */
  width: number
  height: number
}
function lookFor(): Look {
  const lunar = props.body === 'moon'
  if (props.view === 'along')
    return lunar
      ? { target: [MOON_X.moon, 0, 0], from: [-1, 0, 0], width: 3.3, height: 3.3 }
      : { target: [0, 0, 0], from: [-1, 0.06, 0.12], width: 2.4, height: 2.4 }
  if (props.view === 'close')
    return lunar
      ? { target: [MOON_X.moon, 0, 0], from: [-0.75, 0.3, 0.8], width: 3, height: 3 }
      : { target: [0, 0, 0], from: [-1, props.shadow.up < 0 ? -0.35 : 0.35, 0.5], width: 2.6, height: 2.6 }
  const height = props.pass ? 14.5 : 3
  return lunar
    ? { target: [-0.4, 0, 0], from: [0.12, 0.3, 1], width: 14.5, height }
    : { target: [props.pass ? -2.5 : -4, 0, 0], from: [0.05, 0.3, 1], width: 12.5, height }
}

/** From the chosen view; `keep` only fits it again, from where the reader turned it to. */
function aim(keep = false) {
  if (!controls) return
  const { target, from, width, height } = lookFor()
  const half = Math.tan((camera.fov * Math.PI) / 360)
  const away = Math.max(height / 2 / half, width / 2 / half / camera.aspect)
  const sight = keep ? camera.position.clone().sub(controls.target) : camera.position.clone().set(...from)
  controls.target.set(...target)
  camera.position.copy(sight).normalize().multiplyScalar(away).add(controls.target)
  controls.update()
  draw()
}

const spot = new Vector3()
const normal = new Vector3()
function drawTags(width: number, height: number) {
  const { names, view, body } = props
  const put = (id: string, text: string, below: number) => {
    spot.y -= below
    spot.project(camera)
    const x = ((spot.x + 1) / 2) * width
    const y = ((1 - spot.y) / 2) * height
    const inside = spot.z < 1 && x > 24 && x < width - 24 && y > 0 && y < height - 20
    return inside ? [{ id, text, style: { left: `${x}px`, top: `${y}px` } }] : []
  }
  const found: typeof tags.value = []
  if (view === 'side') {
    found.push(...put('sun', (spot.copy(sun.position), names.sun), SUN_BALL[body].radius + 0.2))
    found.push(...put('earth', (spot.copy(earth.position), names.earth), 1.2))
  }
  found.push(...put('moon', (spot.copy(moon.position), names.moon), MOON_RADIUS + 0.1))
  // Brunei only while it is on the side that faces us.
  pin.getWorldPosition(spot)
  normal.copy(spot).normalize()
  const facing = normal.dot(camera.position.clone().sub(spot).normalize()) > 0.12
  if (facing && body === 'sun' && view !== 'side') found.push(...put('brunei', names.brunei, 0.05))
  tags.value = found
}

function draw() {
  const root = rootEl.value
  if (!renderer || !root || gone) return
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  renderer.render(scene, camera)
  drawTags(root.clientWidth, root.clientHeight)
}

function fit() {
  const root = rootEl.value
  if (!renderer || !root?.clientWidth) return
  renderer.setSize(root.clientWidth, root.clientHeight, false)
  camera.aspect = root.clientWidth / root.clientHeight
  // A wide angle stretches balls near the edges, so a wide screen looks from further off.
  camera.fov = Math.min(40, (Math.atan(MOST_ACROSS / camera.aspect) * 360) / Math.PI)
  camera.updateProjectionMatrix()
  aim(aimed)
  aimed = true
}

onMounted(() => {
  renderer = new WebGLRenderer({ canvas: canvasEl.value!, antialias: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.setClearColor(COLOURS.space)

  const shine = new Sprite(new SpriteMaterial({ map: halo(), blending: AdditiveBlending, depthWrite: false }))
  shine.scale.setScalar(4.6)
  sun.add(shine)

  controls = new OrbitControls(camera, canvasEl.value!)
  controls.enableZoom = false
  controls.enablePan = false
  controls.addEventListener('change', draw)

  const loader = new TextureLoader()
  const load = (name: string, mesh: typeof earth) =>
    loader.loadAsync(`/eclipse/${name}.webp`).then((map: Texture) => {
      if (gone) return map.dispose()
      map.colorSpace = SRGBColorSpace
      map.anisotropy = 4
      mesh.material.uniforms.map!.value = map
      draw()
    })
  // Offline before they were kept: plain balls, and the shadows still show.
  void Promise.allSettled([load('earth', earth), load('moon', moon)]).then((done) => {
    if (gone) return
    for (const [i, mesh] of [earth, moon].entries()) {
      if (done[i]!.status === 'rejected') mesh.material.uniforms.lift!.value.set(0.2, 0.24, 0.3)
    }
    draw()
    ready.value = true
  })

  place()
  observer = new ResizeObserver(fit)
  observer.observe(rootEl.value!)
  fit()
})

watch(() => [props.body, props.shadow, props.pass] as const, place)
watch(() => [props.body, props.view, Boolean(props.pass)] as const, () => {
  place()
  aim()
})
watch(() => props.names, draw)

onBeforeUnmount(() => {
  gone = true
  observer?.disconnect()
  controls?.dispose()
  scene.traverse((item) => {
    if (!(item instanceof Mesh || item instanceof Line || item instanceof Sprite)) return
    item.geometry.dispose()
    const material = item.material as MeshBasicMaterial | ShaderMaterial
    if ('map' in material) material.map?.dispose()
    if ('uniforms' in material) material.uniforms.map?.value?.dispose()
    material.dispose()
  })
  renderer?.dispose()
})
</script>

<style scoped>
.scene,
canvas {
  inline-size: 100%;
  block-size: 100%;
}
.scene {
  position: relative;
  overflow: hidden;
}
canvas {
  display: block;
  cursor: grab;
}
canvas:active {
  cursor: grabbing;
}
.tag {
  position: absolute;
  translate: -50% 0;
  pointer-events: none;
  color: #ffffff;
  text-shadow: 0 0 3px #000000, 0 0 6px #000000;
  font-size: var(--text-sm);
  font-weight: 600;
  white-space: nowrap;
}
</style>
