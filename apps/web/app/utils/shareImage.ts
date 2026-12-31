import {
  DEFAULT_TIME_FORMAT,
  formatDate,
  formatTime,
  formatWeekday,
  type PrayerEntry,
  type TimeFormat,
} from '@wsb/core'
import { BASMALAH } from './basmalah'
import { patternTile, TEXT_SHARE, type BackgroundStyle, type PatternStyle } from './background'
import type { ThemeMode } from './theme'

// specs/web/spec.md — the share image: the day's prayer times drawn on a canvas,
// on the reader's chosen Home design. No server, no dependency.

export interface ShareCard {
  weekday: string
  hijri: string
  masihi: string
  rows: { name: string; time: string; strong: boolean }[]
  note: string
  address: string
}

export interface ShareCardInput {
  entries: readonly PrayerEntry[]
  date: string
  hijri: string
  locale: string
  url: string
  timeFormat?: TimeFormat
  t: (key: string) => string
}

/** Set apart in the accent colour: the times a fast turns on. */
const STRONG: readonly string[] = ['imsak', 'subuh', 'maghrib']

export function buildShareCard(input: ShareCardInput): ShareCard {
  return {
    weekday: formatWeekday(input.date, input.locale),
    hijri: input.hijri.trim(),
    masihi: formatDate(input.date, input.locale),
    rows: input.entries.map((entry) => ({
      name: input.t(`prayer.${entry.prayer}`),
      time: formatTime(entry.minutes, input.locale, input.timeFormat ?? DEFAULT_TIME_FORMAT),
      strong: STRONG.includes(entry.prayer),
    })),
    note: input.t('share.offsets'),
    address: input.url.replace(/^https?:\/\//, ''),
  }
}

export const shareImageName = (date: string) => `prayer-times-${date}.png`

/** Laid out in CSS pixels, as the app is, and drawn at twice that. */
const WIDTH = 540
const HEIGHT = 675
const SCALE = 2
const BAND_TOP = HEIGHT * TEXT_SHARE

/** The flat walls of SummaryBackdrop.vue, dark then light. */
const WALLS: Record<PatternStyle | 'mosaic', Record<ThemeMode, string[]>> = {
  lattice: { dark: ['#35463d'], light: ['#eee8dc'] },
  tenunan: { dark: ['#121012'], light: ['#f6efdd'] },
  kipas: { dark: ['#0c1a2a', '#142b40'], light: ['#ffffff', '#f5f1ea'] },
  zellij: { dark: ['#4a3029'], light: ['#f3c6a0'] },
  mosaic: { dark: ['#1d5a86'], light: ['#a9cfc8'] },
}
const MOSAIC = {
  dark: { gold: '#b98a35', marble: '#14424f', vine: '#1a4c92' },
  light: { gold: '#d9a441', marble: '#f1e8d6', vine: '#11685f' },
}
const STAR =
  'M50 0-35.4 35.4 0-50 35.4 35.4-50 0 35.4-35.4 0 50-35.4-35.4Z M-16.5 0 0-16.5 16.5 0 0 16.5Z M-11.7-11.7h23.4v23.4h-23.4Z M41.4 50 35.4 35.4 50 41.4 M-41.4 50-35.4 35.4-50 41.4 M41.4-50 35.4-35.4 50-41.4 M-41.4-50-35.4-35.4-50-41.4'

/** A missing drawing (offline, say) leaves the wall plain, never fails the share. */
function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => resolve(null)
    image.src = src
  })
}

/** The theme's own tokens, read as the colours they resolve to for this design. */
function readInk(background: BackgroundStyle) {
  const probe = document.createElement('div')
  probe.className = `on-backdrop is-${background}`
  probe.hidden = true
  document.body.append(probe)
  const read = (token: string) => {
    probe.style.color = `var(${token})`
    return getComputedStyle(probe).color
  }
  const ink = {
    fg: read('--summary-fg'),
    strong: read('--summary-strong'),
    muted: read('--summary-muted'),
    accent: read('--summary-accent'),
    primary: read('--primary'),
    bg: read('--bg'),
  }
  probe.remove()
  return ink
}

function fill(ctx: CanvasRenderingContext2D, colors: string[], top = 0, height = HEIGHT) {
  const gradient = ctx.createLinearGradient(0, top, 0, top + height)
  colors.forEach((color, i) => gradient.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, color))
  ctx.fillStyle = gradient
  ctx.fillRect(0, top, WIDTH, height)
}

/** Repeats an image across from the centre, as `background: 50% y repeat-x`. */
function tile(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number, y: number) {
  let x = (WIDTH - width) / 2
  x -= Math.ceil(x / width) * width
  for (; x < WIDTH; x += width) ctx.drawImage(image, x, y, width, height)
}

async function drawPattern(ctx: CanvasRenderingContext2D, style: PatternStyle, theme: ThemeMode) {
  const path = (name: string) => `/patterns/${name}-${theme}.webp`
  fill(ctx, WALLS[style][theme])

  if (style === 'zellij') {
    const plaster = await loadImage(path('plaster'))
    if (plaster) {
      const scale = Math.max(WIDTH / plaster.width, HEIGHT / plaster.height)
      ctx.drawImage(plaster, (WIDTH - plaster.width * scale) / 2, 0, plaster.width * scale, plaster.height * scale)
    }
  }

  if (style === 'kipas') {
    const dome = await loadImage('/patterns/dome.svg')
    if (dome) {
      const layer = document.createElement('canvas')
      layer.width = WIDTH
      layer.height = BAND_TOP
      const ribs = layer.getContext('2d')!
      ribs.drawImage(dome, (WIDTH - 1600) / 2, -30, 1600, 1600)
      ribs.globalCompositeOperation = 'source-in'
      ribs.fillStyle = theme === 'dark' ? '#a0c8e6' : '#96783f'
      ribs.fillRect(0, 0, WIDTH, BAND_TOP)
      ctx.globalAlpha = 0.12
      ctx.drawImage(layer, 0, 0)
      ctx.globalAlpha = 1
    }
  }

  // The light behind the screen, and the wood behind it by day.
  if (style === 'lattice') {
    if (theme === 'dark') {
      const lamp = ctx.createRadialGradient(WIDTH / 2, BAND_TOP + 130, 0, WIDTH / 2, BAND_TOP + 130, 340)
      lamp.addColorStop(0, '#ffe2a0')
      lamp.addColorStop(0.38, '#eba33f')
      lamp.addColorStop(0.8, '#a3611f')
      lamp.addColorStop(1, '#7a4417')
      ctx.fillStyle = lamp
      ctx.fillRect(0, BAND_TOP, WIDTH, HEIGHT - BAND_TOP)
    } else {
      fill(ctx, ['#9c9080', '#b5a996'], BAND_TOP, HEIGHT - BAND_TOP)
    }
  }

  const drawing = await loadImage(path(style))
  if (!drawing) return
  const size = patternTile(style, HEIGHT - BAND_TOP)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, BAND_TOP, WIDTH, HEIGHT - BAND_TOP)
  ctx.clip()
  tile(ctx, drawing, size.width, size.height, BAND_TOP)
  ctx.restore()
}

function drawMosaic(ctx: CanvasRenderingContext2D, theme: ThemeMode) {
  const { gold, marble, vine } = MOSAIC[theme]
  const star = 164
  const frieze = 50
  const rail = 8
  fill(ctx, WALLS.mosaic[theme])

  ctx.strokeStyle = gold
  ctx.lineWidth = 2
  const shape = new Path2D(STAR)
  for (let y = BAND_TOP + frieze + star / 4; y < HEIGHT + star; y += star) {
    for (let x = (WIDTH % star) / 2 - star / 2; x < WIDTH + star; x += star) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(star / 100, star / 100)
      ctx.lineWidth = 2
      ctx.stroke(shape)
      ctx.restore()
    }
  }

  ctx.fillStyle = vine
  ctx.fillRect(0, BAND_TOP, WIDTH, frieze)
  ctx.fillStyle = gold
  ctx.fillRect(0, BAND_TOP - rail / 2, WIDTH, rail)
  ctx.fillRect(0, BAND_TOP + frieze - rail * 1.5, WIDTH, rail)

  // The mihrab: straight sides up to a low arch, behind the words.
  const side = 10
  const apex = 8
  const rise = 40
  ctx.beginPath()
  ctx.moveTo(side, BAND_TOP)
  ctx.lineTo(side, apex + rise)
  ctx.ellipse(WIDTH / 2, apex + rise, WIDTH / 2 - side, rise, 0, Math.PI, 0)
  ctx.lineTo(WIDTH - side, BAND_TOP)
  ctx.fillStyle = marble
  ctx.fill()
  ctx.lineWidth = rail
  ctx.strokeStyle = gold
  ctx.stroke()
}

function drawAurora(ctx: CanvasRenderingContext2D, bg: string, primary: string) {
  fill(ctx, [bg])
  const orb = (x: number, y: number, radius: number, alpha: number) => {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
    glow.addColorStop(0, primary)
    glow.addColorStop(1, 'transparent')
    ctx.globalAlpha = alpha
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, WIDTH, HEIGHT)
    ctx.globalAlpha = 1
  }
  orb(0, 0, 400, 0.4)
  orb(WIDTH, HEIGHT, 380, 0.28)
}

function drawWords(
  ctx: CanvasRenderingContext2D,
  card: ShareCard,
  ink: ReturnType<typeof readInk>,
  family: string,
  rtl: boolean,
) {
  const centre = WIDTH / 2
  const half = 140
  const line = (
    text: string,
    x: number,
    y: number,
    color: string,
    size: number,
    weight = 400,
    align: CanvasTextAlign = 'center',
    face = family,
  ) => {
    ctx.font = `${weight} ${size}px ${face}`
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, x, y, WIDTH - 40)
  }

  ctx.direction = 'rtl'
  line(BASMALAH, centre, 46, ink.muted, 18, 400, 'center', "'Basmalah', 'Noto Naskh Arabic', serif")
  ctx.direction = rtl ? 'rtl' : 'ltr'
  line(card.weekday, centre, 90, ink.strong, 34, 700)
  if (card.hijri) line(card.hijri, centre, 118, ink.accent, 17, 600)
  line(card.masihi, centre, 140, ink.fg, 15)

  card.rows.forEach((row, i) => {
    const y = 182 + i * 32
    const color = row.strong ? ink.accent : ink.fg
    line(row.name, rtl ? centre + half : centre - half, y, color, 19, 600, 'start')
    line(row.time, rtl ? centre - half : centre + half, y, color, 19, 700, 'end')
    if (i === card.rows.length - 1) return
    ctx.globalAlpha = 0.22
    ctx.fillStyle = ink.muted
    ctx.fillRect(centre - half, y + 9, half * 2, 1)
    ctx.globalAlpha = 1
  })

  line(card.note, centre, 436, ink.muted, 12)
  ctx.direction = 'ltr'
  line(card.address, centre, 456, ink.muted, 12, 600)
}

export async function renderShareImage(
  card: ShareCard,
  background: BackgroundStyle,
  theme: ThemeMode,
): Promise<Blob> {
  const family = getComputedStyle(document.body).fontFamily
  const words = [card.weekday, card.hijri, card.note, ...card.rows.map((row) => row.name)].join(' ')
  // A canvas does not wait for web fonts; ask for them first.
  await Promise.all(
    [
      document.fonts.load("18px 'Basmalah'", BASMALAH),
      ...[400, 600, 700].map((weight) => document.fonts.load(`${weight} 19px ${family}`, words)),
    ].map((loading) => loading.catch(() => [])),
  )

  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = HEIGHT * SCALE
  const ctx = canvas.getContext('2d')!
  ctx.scale(SCALE, SCALE)

  const ink = readInk(background)
  if (background === 'aurora') drawAurora(ctx, ink.bg, ink.primary)
  else if (background === 'mosaic') drawMosaic(ctx, theme)
  else await drawPattern(ctx, background, theme)
  drawWords(ctx, card, ink, family, document.documentElement.dir === 'rtl')

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas export failed'))), 'image/png')
  })
}
