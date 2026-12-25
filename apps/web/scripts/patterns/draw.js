// The drawings behind bake.mjs; runs in a browser page, for its canvas.
// Every tile is TILE_H tall, repeats sideways, and starts at the band's top.
{
  const PI = Math.PI
  const TILE_H = 270
  /** Tile width and texels per CSS pixel. The widths are in background.ts too. */
  const TILES = { lattice: [130, 3], tenunan: [260, 3.2], kipas: [418, 3], zellij: [336, 3] }

  let g // the canvas being drawn on
  let pass // 'light' | 'dark' | 'height' | 'orm'
  let seed
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const isColour = () => pass === 'light' || pass === 'dark'

  /** One material: what it looks like in every pass. */
  const paint = ({ light, dark, h = 0.5, rough = 0.6, metal = 0 }) =>
    pass === 'height'
      ? `rgb(${[h, h, h].map((v) => Math.round(v * 255))})`
      : pass === 'orm'
        ? `rgb(255,${Math.round(rough * 255)},${metal * 255})`
        : pass === 'dark'
          ? dark
          : light
  const shadow = (colour, blur, x, y) => {
    if (!isColour()) return
    g.shadowColor = colour
    const k = g.getTransform().a
    g.shadowBlur = blur * k
    g.shadowOffsetX = x * k
    g.shadowOffsetY = y * k
  }
  const flat = () => {
    g.shadowColor = 'transparent'
    g.shadowBlur = g.shadowOffsetX = g.shadowOffsetY = 0
  }
  /** A rounded bar across the tile: a half-round moulding in the height pass. */
  const bar = (width, y, h, material, top) => {
    for (let i = 0; i < h * 3; i++) {
      const t = (i + 0.5) / (h * 3)
      g.fillStyle = paint({ ...material, h: material.h + top * Math.sin(PI * t) })
      g.fillRect(0, y + i / 3, width, 0.4)
    }
  }

  // --- 1. the star screen: twelve-spoke stars, as on Balai Khazanah Islam ------
  const R = 130
  const ROW = (R * Math.sqrt(3)) / 2
  function screen(first) {
    const all = new Path2D()
    const at = (x, y, r, a) => [x + r * Math.cos(a), y + r * Math.sin(a)]
    for (let j = -2; j < 5; j++)
      for (let i = -2; i < 4; i++) {
        const x = R / 2 + (i + (j & 1) / 2) * R
        const y = first + j * ROW
        for (let k = 0; k < 12; k++) {
          const a = (k * PI) / 6
          for (const [from, to] of [
            [at(x, y, R / 2, a), at(x, y, R / 2, a + (4 * PI) / 6)],
            [at(x, y, 9, a), at(x, y, R / 4, a)],
          ]) {
            all.moveTo(...from)
            all.lineTo(...to)
          }
        }
        all.moveTo(x + 9, y)
        all.arc(x, y, 9, 0, 7)
        for (const s of [1, -1]) {
          const cx = x + R / 2
          const cy = y + (s * R) / 2 / Math.sqrt(3)
          for (let k = 0; k <= 3; k++) {
            const a = (k * 2 * PI) / 3 - (s * PI) / 2 + PI
            all[k ? 'lineTo' : 'moveTo'](...at(cx, cy, R * 0.0774, a))
          }
        }
      }
    return all
  }
  function straps(all) {
    const stone = { light: '#f4efe4', dark: '#4d6358', rough: 0.55, h: 0.1 }
    shadow(pass === 'dark' ? 'rgba(20,10,0,.6)' : 'rgba(50,35,15,.6)', 5, 2, 3.5)
    // Later strokes are narrower and higher, which rounds the strap.
    for (let w = 7.5; w > 0; w -= 0.5) {
      g.lineWidth = w
      g.strokeStyle = paint({
        ...stone,
        light: w > 6 ? '#e9e1d2' : '#fbf8f1',
        dark: w > 6 ? '#3b4d44' : '#5a7366',
        h: 0.1 + 0.55 * Math.sqrt(1 - (w / 8) ** 2),
      })
      g.stroke(all)
      flat()
    }
  }
  function lattice(width) {
    if (pass === 'orm') {
      g.fillStyle = paint({ rough: 0.55 })
      g.fillRect(0, 0, width, TILE_H)
    }
    straps(screen(78))
    shadow('rgba(30,20,5,.5)', 7, 0, 3)
    g.fillStyle = paint({ light: '#f3eee3', dark: '#566c61', h: 0.75, rough: 0.55 })
    g.fillRect(-9, -9, width + 18, 22)
    flat()
    bar(width, 8, 3, { light: '#d3a653', dark: '#e0ae58', h: 0.75, rough: 0.25, metal: 1 }, 0.25)
  }

  // --- 2. the cloth: kain tenunan, one stitch at a time -----------------------
  /** Air muleh: a wave whose tendrils turn back on themselves. */
  function muleh(width, y, h, wave, bold) {
    const stem = new Path2D()
    const flowers = []
    const k = (2 * PI) / wave
    const amp = h * 0.31
    const mid = y + h / 2
    const start = wave / 4
    const ribbon = (points, half) => {
      const sides = [[], []]
      points.forEach((q, i) => {
        const a = points[Math.max(0, i - 1)]
        const b = points[Math.min(points.length - 1, i + 1)]
        const t = Math.atan2(b[1] - a[1], b[0] - a[0])
        const w = half(i / (points.length - 1))
        sides[0].push([q[0] - Math.sin(t) * w, q[1] + Math.cos(t) * w])
        sides[1].push([q[0] + Math.sin(t) * w, q[1] - Math.cos(t) * w])
      })
      ;[...sides[0], ...sides[1].reverse()].forEach((q, i) => stem[i ? 'lineTo' : 'moveTo'](...q))
      stem.closePath()
    }
    const run = []
    for (let x = -wave; x <= width + wave; x++) run.push([x, mid + amp * Math.sin(k * (x - start))])
    ribbon(run, () => bold)
    for (let i = -3; i < (2 * width) / wave + 3; i++) {
      const up = i & 1 ? -1 : 1
      const cx = start + ((i + 0.5) * wave) / 2
      const cy = mid - up * h * 0.085
      const sx = cx + wave * 0.15
      const sy = mid + amp * Math.sin(k * (sx - start))
      const a0 = Math.atan2(sy - cy, sx - cx)
      const r0 = Math.hypot(sx - cx, sy - cy)
      const at = (t) => {
        const a = a0 - up * 1.3 * 2 * PI * t
        const r = h * 0.335 * (1 - 0.52 * t ** 0.9) + (r0 - h * 0.335) * Math.exp(-t * 9)
        return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
      }
      const curl = []
      for (let t = 0; t <= 1; t += 0.01) curl.push(at(t))
      ribbon(curl, (t) => bold * (1 - 0.5 * t))
      // Leaves off the back of each tendril.
      for (const [t, size] of [[0.09, 1], [0.27, 0.9], [0.4, 1], [0.58, 0.7]]) {
        const q = at(t)
        const n = at(t + 0.004)
        const a = Math.atan2(n[1] - q[1], n[0] - q[0]) + up * 0.75
        const leaf = []
        for (let s = 0; s <= 1; s += 0.1) {
          const l = h * 0.19 * size * s
          leaf.push([q[0] + Math.cos(a - up * s * 0.5) * l, q[1] + Math.sin(a - up * s * 0.5) * l])
        }
        ribbon(leaf, (s) => h * 0.05 * size * Math.sin(PI * s ** 0.7))
      }
      flowers.push([cx, cy, up])
    }
    return { stem, flowers }
  }

  const S = 2.5 // one stitch, in CSS pixels
  /** Three shades of each thread, so no two stitches quite match. */
  const THREAD = {
    g: { light: ['#c2902f', '#d9ad4d', '#a87820'], dark: ['#d9b252', '#f3d98a', '#b88a2e'], rough: 0.32, metal: 1 },
    e: { light: ['#12744a', '#1c8f5e', '#0d5a39'], dark: ['#1fa06b', '#35bd84', '#147a50'] },
    r: { light: ['#b3202c', '#cf3543', '#8e1620'], dark: ['#b3202c', '#cf3543', '#8e1620'] },
    w: { light: ['#7f93bd', '#93a6cd', '#6a7eaa'], dark: ['#cfd6ee', '#e6ebfb', '#aab3d4'] },
    k: { light: ['#f3ebd7', '#f6efdd', '#f0e7d0'], dark: ['#121012', '#171417', '#100e10'], low: true },
  }
  const FLOWER = [[-2, -1], [-2, 0], [-2, 1], [2, -1], [2, 0], [2, 1], [-1, -2], [0, -2], [1, -2], [-1, 2],
    [0, 2], [1, 2], [-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]

  function loom(nx, ny) {
    const cells = new Map()
    const wrap = (x) => ((x % nx) + nx) % nx
    const put = (x, y, thread) => {
      if (y >= 0 && y < ny) cells.set(y * nx + wrap(Math.round(x)), thread)
    }
    const flower = (x, y, thread, heart) => {
      for (const [a, b] of FLOWER) put(x + a, y + b, thread)
      for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, heart)
    }
    const weave = (ground) => {
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++) {
          const thread = cells.get(y * nx + x) ?? (ground ? 'k' : null)
          const shade = Math.floor(rnd() * 3)
          const lift = rnd() * 0.12
          if (!thread) continue
          const { light, dark, rough = 0.75, metal = 0, low } = THREAD[thread]
          const ink = { light: light[shade], dark: dark[shade], rough: rough + lift, metal }
          // A stitch is a small rounded float of thread, domed both ways.
          if (pass === 'height') {
            for (let i = 0; i < 4; i++) {
              g.fillStyle = paint({ h: (low ? 0.05 : 0.4) + (low ? 0.05 : 0.12) * i + lift })
              g.fillRect(x * S + 0.08 + i * 0.2, y * S + 0.2 + i * 0.26, S - 0.16 - i * 0.4, S - 0.4 - i * 0.52)
            }
            continue
          }
          g.fillStyle = paint(ink)
          if (pass === 'orm') g.fillRect(x * S, y * S, S, S)
          else g.fillRect(x * S + 0.08, y * S + 0.25, S - 0.12, S - 0.55)
        }
    }
    return { put, flower, weave }
  }

  function tenunan(width) {
    const nx = Math.round(width / S)
    const ny = Math.round(TILE_H / S)
    const middle = nx / 2
    const { put, flower, weave } = loom(nx, ny)
    g.fillStyle = paint({ light: '#e6dabd', dark: '#0b090b', h: 0, rough: 0.9 })
    g.fillRect(0, 0, width, TILE_H)
    const mod = (a, b) => ((a % b) + b) % b
    const row = (y, pick) => {
      for (let x = 0; x < nx; x++) {
        const thread = pick(x - middle)
        if (thread) put(x, y, thread)
      }
    }
    const line = (y) => row(y, () => 'g')
    let y = 0
    line(y++)
    row(y++, (x) => mod(x, 2) && 'g')
    line(y++)
    y++
    for (let k = 0; k < 5; k++, y++)
      row(y, (x) => {
        const t = Math.abs(mod(x, 8) - 4) + k
        return ((t >= 4 && t <= 5) || t === 1) && 'g'
      })
    y++
    line(y++)
    line(y++)
    // The kepala: tall lozenges with a flower at the heart of each.
    const tall = 52
    const wide = 26
    const top = y
    for (let k = 0; k < tall; k++)
      row(top + k, (x) => {
        const u = mod(x + wide / 2, wide) - wide / 2
        const half = (1 - Math.abs(k - tall / 2 + 0.5) / (tall / 2)) * (wide / 2 - 1.5)
        if (Math.abs(u) <= half) return half - Math.abs(u) < 1 && 'g'
        return ((mod(u + k, 4) < 2) !== (mod(u - k, 4) < 2) || mod(k, 6) === 0) && 'g'
      })
    for (let i = 0; i < nx / wide; i++) {
      const x = middle + i * wide
      const cy = top + tall / 2
      const heart = i & 1 ? 'e' : 'r'
      for (let b = -8; b <= 8; b++)
        for (let a = -8; a <= 8; a++) {
          const p = Math.abs(a)
          const q = Math.abs(b)
          if (p + q <= 5 || (Math.max(p, q) <= 4 && Math.abs(p - q) <= 1) || ((!p || !q) && p + q <= 8))
            put(x + a, cy + b, p + q <= 2 ? heart : 'g')
        }
      for (const s of [1, -1]) {
        flower(x, cy + s * 13, i & 1 ? 'w' : 'g', i & 1 ? 'r' : 'e')
        for (const [a, b] of [[0, 19], [-1, 18], [1, 18]]) put(x + a, cy + s * b, 'g')
        put(x, cy + s * 18, 'r')
      }
    }
    y = top + tall
    line(y++)
    line(y++)
    y++
    // The border: air muleh, read off a drawing one stitch at a time.
    const high = 36
    const vine = muleh(width, y * S, high * S, 130, 3.5)
    g.save()
    g.resetTransform()
    for (let b = 0; b < high; b++)
      for (let x = 0; x < nx; x++)
        if (g.isPointInPath(vine.stem, (x + 0.5) * S, (y + b + 0.5) * S)) put(x, y + b, 'g')
    g.restore()
    for (const [x, b, up] of vine.flowers) flower(Math.floor(x / S), Math.floor(b / S), up > 0 ? 'r' : 'e', 'g')
    y += high
    line(y++)
    line(y++)
    for (; y < ny; y++) row(y, (x) => mod(x + y, 4) < 2 && 'g')
    weave(true)
  }

  // --- 3. the fans: the scalloped ceilings of Jame' Asr Hassanil Bolkiah -------
  function kipas(width) {
    g.fillStyle = paint({ light: '#efe9df', dark: '#17344b', h: 0, rough: 0.5 })
    g.fillRect(0, 0, width, TILE_H)
    const gold = { light: '#c99a40', dark: '#e2b967', rough: 0.25, metal: 1 }
    const fan = (x, y, size, steps, turn, low, high) => {
      const lobes = 16
      for (let i = steps; i > 0; i--) {
        const t = i / steps
        const r = size * (0.16 + 0.84 * t ** 1.15)
        const edge = new Path2D()
        for (let k = 0; k <= 720; k++) {
          const a = (k * PI) / 360
          const e = Math.abs(Math.sin((lobes / 2) * (a + turn)))
          const q = r * (1 - 0.1 * (1 - e ** 0.6))
          edge[k ? 'lineTo' : 'moveTo'](x + q * Math.cos(a), y + q * Math.sin(a))
        }
        edge.closePath()
        const s = 1 - t
        const h = low + (high - low) * s
        shadow(pass === 'dark' ? 'rgba(2,8,16,.7)' : 'rgba(110,88,55,.42)', 7, 0, 3.2)
        g.fillStyle = paint({
          light: `rgb(${[255 - 20 * s, 253 - 24 * s, 248 - 32 * s]})`,
          dark: `rgb(${[26 + 30 * s, 62 + 40 * s, 90 + 44 * s]})`,
          h,
          rough: 0.45,
        })
        g.fill(edge)
        flat()
        const gilt = i % 4 === 0
        if (gilt || isColour()) {
          g.lineWidth = gilt ? 1.6 : 0.9
          g.strokeStyle = gilt ? paint({ ...gold, h: h + 0.05 }) : pass === 'dark' ? 'rgba(190,215,235,.14)' : '#fff'
          g.stroke(edge)
        }
      }
      const boss = size * 0.12
      for (let r = boss; r > 0; r -= 0.4) {
        g.beginPath()
        g.arc(x, y, r, 0, 7)
        g.fillStyle = paint({ ...gold, light: '#dba945', dark: '#e2b45c', h: high * (0.8 + 0.2 * Math.sqrt(1 - (r / boss) ** 2)) })
        g.fill()
      }
    }
    fan(width / 2, 84, 120, 16, 0, 0.05, 0.45)
    for (const x of [0, width]) fan(x, 196, 190, 20, 0.2, 0.5, 1)
    bar(width, 0, 4, { ...gold, light: '#d3a653', dark: '#e0b562', h: 0.6 }, 0.3)
  }

  // --- 4. the zellige: the app's first tile wall, redrawn ----------------------
  // True ten-point stars on decagons, where the photograph's were mirrored
  // askew. The rail's wood is still the photographed one.
  let photos = {}
  function zellij(width) {
    const a = 51.914 // the decagon's apothem: two repeats across, two down
    const RAIL = TILE_H - a * 8 * Math.sin(PI / 5)
    const across = a * 4 * Math.cos(PI / 5)
    const down = a * 4 * Math.sin(PI / 5)
    const deg = PI / 180
    const glaze = (light, dark, h = 0.45) => ({ light, dark, h, rough: 0.3 })
    const GLAZE = {
      clay: ['#c2512c', '#953c26'],
      sea: ['#12a3b4', '#0e8297'],
      blue: ['#1b2f9a', '#1c3088'],
      green: ['#12805f', '#0d6852'],
      sun: ['#eba528', '#d29426'],
    }
    // Every piece is fired by hand: a shade lighter or darker than the next.
    const fill = (points, name) => {
      const path = new Path2D()
      points.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](...p))
      path.closePath()
      g.fillStyle = paint(glaze(...GLAZE[name]))
      g.fill(path)
      const tone = rnd() - 0.5
      if (isColour()) {
        g.fillStyle = tone > 0 ? `rgba(255,255,255,${tone * 0.2})` : `rgba(0,0,30,${-tone * 0.3})`
        g.fill(path)
      }
    }
    g.fillStyle = paint(glaze(...GLAZE.blue))
    g.fillRect(0, 0, width, TILE_H)
    const lines = new Path2D()
    const line = (...points) => points.forEach((p, i) => lines[i ? 'lineTo' : 'moveTo'](...p))

    const polar = (x, y, r, angle) => [x + r * a * Math.cos(angle * deg), y + r * a * Math.sin(angle * deg)]
    const rosette = (x, y, petal, heart) => {
      const star = []
      for (let k = 0; k < 10; k++) {
        const at = k * 36
        const tip = polar(x, y, 1, at)
        const [left, right] = [-18, 18].map((d) => polar(x, y, 0.7265, at + d))
        const [inLeft, inRight] = [-18, 18].map((d) => polar(x, y, 0.4, at + d))
        const root = polar(x, y, 0.25, at)
        fill([tip, right, inRight, root, inLeft, left], petal)
        line(left, tip, right, inRight, root, inLeft)
        star.push(root, inRight)
      }
      fill(star, heart)
      line(...star, star[0])
    }
    /** The hourglass between four rosettes: two amber darts and a green waist. */
    const waist = (x, y) => {
      const p = (u, v) => [x + u * a, y + v * a]
      const g0 = 2 * Math.sin(PI / 5) - 0.7265
      fill([p(-0.236, 0), p(-0.309, 0.225), p(0, g0), p(0.309, 0.225), p(0.236, 0), p(0.309, -0.225), p(0, -g0), p(-0.309, -0.225)], 'green')
      for (const s of [1, -1]) {
        const dart = [p(s * 0.618, 0), p(s * 0.309, 0.225), p(s * 0.236, 0), p(s * 0.309, -0.225)]
        fill(dart, 'sun')
        line(...dart, dart[0])
      }
    }
    for (let j = -1; j < 4; j++)
      for (let i = -1; i < 4; i++) {
        const [x, y] = [i * across, RAIL + (j + 0.5) * down]
        rosette(x, y, 'clay', 'green')
        waist(x + across / 2, y)
        rosette(x + across / 2, y + down / 2, 'sea', 'sun')
        waist(x, y + down / 2)
      }
    // White straps in dark joints, a little proud of the glaze.
    g.lineJoin = 'round'
    g.lineWidth = 5
    g.strokeStyle = paint({ light: '#2c2118', dark: '#15110f', h: 0.1, rough: 0.8 })
    g.stroke(lines)
    for (const [w, h] of [[3.8, 0.55], [2.6, 0.68], [1.4, 0.75]]) {
      g.lineWidth = w
      g.strokeStyle = paint({ light: '#fbf6ea', dark: '#e3c78f', h, rough: 0.22 })
      g.stroke(lines)
    }
    // The rail: turned wood, grain along it, mirrored so the tiles meet.
    shadow('rgba(20,8,0,.75)', 9, 0, 5)
    g.fillStyle = paint({ light: '#5a3d27', dark: '#3d291b', h: 0.5, rough: 0.7 })
    g.fillRect(-20, -20, width + 40, RAIL + 20)
    flat()
    if (isColour()) {
      for (const side of [1, -1]) {
        g.save()
        g.translate(width / 2, 0)
        g.scale(side, 1)
        g.rotate(-PI / 2)
        g.drawImage(photos.wood, 0, 60, 96, 620, -RAIL, 0, RAIL, width / 2)
        g.restore()
      }
      const round = g.createLinearGradient(0, 0, 0, RAIL)
      const lit = pass === 'dark' ? 0.12 : 0.3
      round.addColorStop(0, 'rgba(0,0,0,.35)')
      round.addColorStop(0.3, `rgba(255,220,170,${lit})`)
      round.addColorStop(0.6, 'rgba(0,0,0,.05)')
      round.addColorStop(1, 'rgba(0,0,0,.6)')
      g.fillStyle = round
      g.fillRect(0, 0, width, RAIL)
    } else if (pass === 'height') {
      bar(width, 0, RAIL, { h: 0.2 }, 0.8)
    }
  }

  // --- maps --------------------------------------------------------------------
  const DRAW = { lattice, tenunan, kipas, zellij }
  /** How far a full white step stands off the wall, in texels. */
  const RELIEF = { lattice: 9, tenunan: 5, kipas: 34, zellij: 5 }

  function sheet(width, height, k, mode, draw) {
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * k)
    canvas.height = Math.round(height * k)
    g = canvas.getContext('2d')
    g.scale(canvas.width / width, canvas.height / height)
    pass = mode
    seed = 7
    draw(width)
    return canvas
  }

  /** Relief to tangent-space normals; wraps sideways, so tiles still meet. */
  function normals(canvas, relief) {
    const { width: w, height: h } = canvas
    const pixels = canvas.getContext('2d').getImageData(0, 0, w, h)
    let z = Float32Array.from({ length: w * h }, (_, i) => pixels.data[i * 4] / 255)
    const x = (v) => (v + w) % w
    const y = (v) => Math.min(h - 1, Math.max(0, v))
    for (let round = 0; round < 2; round++) {
      const soft = new Float32Array(w * h)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          let sum = 0
          for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) sum += z[y(j + b) * w + x(i + a)]
          soft[j * w + i] = sum / 9
        }
      z = soft
    }
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const dx = ((z[j * w + x(i + 1)] - z[j * w + x(i - 1)]) * relief) / 2
        const dy = ((z[y(j + 1) * w + i] - z[y(j - 1) * w + i]) * relief) / 2
        const n = Math.hypot(dx, dy, 1)
        const at = (j * w + i) * 4
        // Rows run down and V runs up, so the slope down the sheet is +G.
        pixels.data[at] = (-dx / n + 1) * 127.5
        pixels.data[at + 1] = (dy / n + 1) * 127.5
        pixels.data[at + 2] = (1 / n + 1) * 127.5
        pixels.data[at + 3] = 255
      }
    canvas.getContext('2d').putImageData(pixels, 0, 0)
    return canvas
  }

  /** A small piece of a design for the picker, [x, y, width] of its tile. */
  const THUMB = { lattice: [0, 60, 130], tenunan: [65, 28, 130], kipas: [109, 30, 200], zellij: [84, 26, 168] }
  function thumb(name, theme, source, k) {
    const [x, y, w] = THUMB[name] ?? [0, 0, source.width / 1.6]
    const canvas = Object.assign(document.createElement('canvas'), { width: 192, height: 120 })
    const small = canvas.getContext('2d')
    small.fillStyle = theme === 'dark' ? '#eba33f' : '#a89c8a' // behind the star screen
    small.fillRect(0, 0, 192, 120)
    small.imageSmoothingQuality = 'high'
    small.drawImage(source, x * k, y * k, w * k, w * k * 0.625, 0, 0, 192, 120)
    return canvas
  }

  const image = async (src) => {
    const picture = new Image()
    picture.src = src
    await picture.decode()
    return picture
  }

  globalThis.bake = async (sources) => {
    photos = Object.fromEntries(
      await Promise.all(Object.entries(sources).map(async ([name, src]) => [name, await image(src)])),
    )
    const out = {}
    const save = (name, canvas, quality) => (out[name] = canvas.toDataURL('image/webp', quality))
    for (const [name, [width, k]] of Object.entries(TILES)) {
      for (const theme of ['light', 'dark']) {
        const drawing = sheet(width, TILE_H, k, theme, DRAW[name])
        save(`${name}-${theme}`, drawing, 0.86)
        save(`thumb-${name}-${theme}`, thumb(name, theme, drawing, k), 0.8)
      }
      save(`${name}-normal`, normals(sheet(width, TILE_H, k, 'height', DRAW[name]), RELIEF[name]), 0.86)
      save(`${name}-orm`, sheet(width, TILE_H, k, 'orm', DRAW[name]), 0.8)
    }
    // The quiet walls above: the screen again, and the cloth's scattered flowers.
    for (const theme of ['light', 'dark']) {
      save(`thumb-mosaic-${theme}`, thumb('mosaic', theme, photos[`mosaic-${theme}`], 1), 0.8)
      // The photographed plaster; by dark, the same wall after sunset.
      const plaster = sheet(1400, 781, 1, theme, () => {
        g.drawImage(photos.plaster, 0, 0, 1400, 781)
        if (theme === 'light') return
        g.globalCompositeOperation = 'multiply'
        g.fillStyle = '#6e5148'
        g.fillRect(0, 0, 1400, 781)
      })
      save(`plaster-${theme}`, plaster, theme === 'dark' ? 0.85 : 0.7)
      save(`lattice-wall-${theme}`, sheet(R, ROW * 2, 2, theme, () => straps(screen(0))), 0.8)
      save(
        `tenunan-wall-${theme}`,
        sheet(130, 100, 3.2, theme, () => {
          const { put, flower, weave } = loom(52, 40)
          flower(13, 10, 'g', 'r')
          flower(26, 30, 'g', 'e')
          for (const [x, y] of [[39, 10], [0, 30]])
            for (let b = -2; b < 3; b++) for (let a = -1; a < 2; a++) if (Math.abs(a) + Math.abs(b) < 3) put(x + a, y + b, 'g')
          weave(false)
        }),
        0.8,
      )
    }
    return out
  }
}
