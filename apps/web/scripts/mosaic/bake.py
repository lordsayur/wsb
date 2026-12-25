"""Bake the Home mosaic's textures (specs/web/spec.md, "Summary backdrop").

Everything is drawn from geometry, so each material's colour, normal and packed
AO/roughness/metalness maps come from the same shapes and line up exactly.
Run inside the devcontainer, from the repo root:

    uv run --no-project --with numpy --with scipy --with pillow \
        python apps/web/scripts/mosaic/bake.py

Writes apps/web/public/mosaic/*.webp. Deterministic: same script, same pixels.
"""
import math
import pathlib
import sys
from multiprocessing import Process

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

OUT = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "apps/web/public/mosaic")
SEED = 29  # one for each dome
SS = 2  # supersampling

GOLD = {"light": "#ffcf6b", "dark": "#ffcb66"}
# Colours ring by ring, from the gold strap inwards; the last one repeats.
FIELD = {
    "light": dict(heart=["#0f6f78", "#f4ecd9", "#0f6f78", "#f4ecd9"], halo=["#0c5c66"],
                  petal=["#14614f"], kite=["#f4ecd9"],
                  tip=["#128a8c", "#f4ecd9", "#2fb0a8", "#14614f", "#f4ecd9", "#1b9a9a"],
                  cross=["#14614f", "#f4ecd9", "#2fb0a8"], grout="#d8cbae"),
    "dark": dict(heart=["#1fa894", "#1c4f9c", "#36c2ad", "#efdcae"], halo=["#1f57ae"],
                 petal=["#28b09c"], kite=["#1d4a94"],
                 tip=["#2560b4", "#168a7c", "#e6d3a4", "#1a9a88", "#2560b4", "#1b4688"],
                 cross=["#1a9a88", "#e6d3a4", "#36c2ad"], grout="#1b3440"),
}
FRIEZE = {"light": ("#0d5f58", "#127a70", "#0a4a48"), "dark": ("#17468a", "#1f58a6", "#127064")}
FRIEZE_GROUT = {"light": "#0a3a38", "dark": "#12283c"}


def rgb(hex_):
    return np.array([int(hex_[i : i + 2], 16) for i in (1, 3, 5)], float) / 255


def smooth(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0), 0, 1)
    return t * t * (3 - 2 * t)


def periodic_noise(shape, beta, seed, lo=1):
    """Tileable noise with a 1/f^beta spectrum, zero mean, unit deviation."""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal(shape))
    fy = np.fft.fftfreq(shape[0])[:, None] * shape[0]
    fx = np.fft.fftfreq(shape[1])[None, :] * shape[1]
    k = np.hypot(fx, fy)
    k[0, 0] = 1
    f *= np.where(k < lo, 0, k ** -beta)
    f[0, 0] = 0
    n = np.real(np.fft.ifft2(f))
    return n / n.std()


def wrap_edt(mask, wrap_y=True):
    """Distance to the nearest False pixel, wrapping at the tile's edges."""
    pad = 160
    padded = np.pad(mask, ((pad, pad), (0, 0)), mode="wrap" if wrap_y else "edge")
    padded = np.pad(padded, ((0, 0), (pad, pad)), mode="wrap")
    return ndi.distance_transform_edt(padded)[pad:-pad, pad:-pad]


def wrap_label(mask, wrap_y=True):
    lab, n = ndi.label(mask)
    parent = np.arange(n + 1)

    def find(a):
        while parent[a] != a:
            a = parent[a]
        return a

    pairs = [(lab[:, 0], lab[:, -1])] + ([(lab[0], lab[-1])] if wrap_y else [])
    for a, b in pairs:
        for i, j in zip(a, b):
            if i and j:
                parent[find(i)] = find(j)
    roots = np.array([find(i) for i in range(n + 1)])
    _, dense = np.unique(roots, return_inverse=True)
    return dense[lab]


def normals(height, tilt_x, tilt_y, wrap_y=True):
    """Height in pixels plus a per-piece slope -> tangent-space normal (+Y up)."""
    dx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / 2
    dy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) / 2
    if not wrap_y:
        dy[0] = dy[-1] = 0
    n = np.stack([-dx + tilt_x, dy + tilt_y, np.ones_like(height)], -1)
    return n / np.linalg.norm(n, axis=-1, keepdims=True)


def save(name, data, quality=86, lossless=False):
    h, w = data.shape[:2]
    small = data.reshape(h // SS, SS, w // SS, SS, 3).mean((1, 3))
    if name.endswith("normal"):
        v = small * 2 - 1
        small = v / np.linalg.norm(v, axis=-1, keepdims=True) / 2 + 0.5
    path = OUT / f"{name}.webp"
    Image.fromarray((np.clip(small, 0, 1) * 255 + 0.5).astype("uint8")).save(
        path, quality=quality, lossless=lossless, method=6)
    print(f"{path.name:24} {small.shape[1]}x{small.shape[0]} {path.stat().st_size // 1024} KB")


def save_set(name, colours, normal, ao, rough, metal):
    for theme, colour in colours.items():
        save(f"{name}-{theme}", colour, 84)
    save(f"{name}-normal", normal / 2 + 0.5, 90)
    save(f"{name}-orm", np.stack([ao, rough, metal], -1), 80)


# --- the star field ---------------------------------------------------------

def star_segments():
    """Polygons-in-contact over the 4.8.8 tiling, one unit period."""
    segs = []
    mid = [np.array([math.cos(k * math.pi / 4), math.sin(k * math.pi / 4)]) / 2 for k in range(8)]
    for k in range(8):
        segs.append((mid[k], mid[(k + 3) % 8]))  # the {8/3} star
    # The heart: a khatam, two squares turned an eighth against each other.
    r = 0.5 * math.cos(3 * math.pi / 8) * 0.86
    for turn in (0, math.pi / 4):
        pts = [r * np.array([math.cos(turn + i * math.pi / 2), math.sin(turn + i * math.pi / 2)]) for i in range(5)]
        segs += list(zip(pts, pts[1:]))
    # The square between four stars: each strap runs straight on across the
    # edge until it meets its neighbour, leaving a four-pointed star.
    c = np.array([0.5, 0.5])
    a = math.sqrt(2) / 2 - 0.5
    for k in range(4):
        n = np.array([math.cos(math.pi / 4 + k * math.pi / 2), math.sin(math.pi / 4 + k * math.pi / 2)])
        t = np.array([-n[1], n[0]])
        m = c + n * a
        for s in (1, -1):
            d = -n * math.sin(3 * math.pi / 8) + s * t * math.cos(3 * math.pi / 8)
            # meets the diagonal n = s*t: a - L sin = L cos
            length = a / (math.sin(3 * math.pi / 8) + math.cos(3 * math.pi / 8))
            segs.append((m, m + d * length))
    return segs


def bake_field(size=1024, periods=2):
    rng = np.random.default_rng(SEED)
    n = size * SS
    p = n / periods
    scale = 2  # draw larger still, for smooth strap edges
    img = Image.new("L", (n * scale // 1, n * scale // 1), 0)
    draw = ImageDraw.Draw(img)
    strap = p * 0.021 * scale
    for a, b in star_segments():
        for i in range(-1, periods + 2):
            for j in range(-1, periods + 2):
                q = [((v[0] + i) * p * scale, (v[1] + j) * p * scale) for v in (a, b)]
                draw.line(q, fill=255, width=round(strap))
                for x, y in q:
                    draw.ellipse([x - strap / 2, y - strap / 2, x + strap / 2, y + strap / 2], fill=255)
    cover = np.asarray(img.resize((n, n), Image.BOX), float) / 255
    metal = cover > 0.5
    pieces = wrap_label(~metal)
    dist = wrap_edt(~metal)
    inside = wrap_edt(metal)

    yy, xx = np.mgrid[0:n, 0:n] / p
    ox, oy = xx - np.round(xx), yy - np.round(yy)
    r_star = np.hypot(ox, oy)
    sx, sy = xx - np.floor(xx) - 0.5, yy - np.floor(yy) - 0.5
    r_square = np.hypot(sx, sy)

    count = pieces.max() + 1
    idx = np.arange(count)
    area = ndi.sum_labels(np.ones_like(dist), pieces, idx) / p**2
    # The closest approach places a piece whatever its shape, wrapped or not.
    near = ndi.minimum(r_star, pieces, idx)
    square = ndi.minimum(r_square, pieces, idx) < 0.02

    kind = np.empty(count, object)
    for i in idx:
        if square[i]:
            kind[i] = "cross"
        elif near[i] < 0.02:
            kind[i] = "heart"
        elif near[i] < 0.165:
            kind[i] = "halo"
        elif near[i] < 0.215:
            kind[i] = "petal"
        elif area[i] < 0.05:
            kind[i] = "kite"
        else:
            kind[i] = "tip"
    if "--debug" in sys.argv:
        for i in idx[1:]:
            print(i, kind[i], round(area[i], 4), round(near[i], 3))

    # Every piece is laid in small tesserae, row on row following its outline,
    # each row cut across at about the row's own width.
    g = p * 0.0042
    row_w = p * 0.036
    row = np.floor(dist / row_w).astype(int)
    turn = 2 * np.pi * np.stack([xx, yy]) / periods
    # Circular means, so a piece that wraps round the tile keeps its centre.
    centre_x, centre_y = (
        np.arctan2(ndi.mean(np.sin(t), pieces, idx), ndi.mean(np.cos(t), pieces, idx)) / (2 * np.pi) * periods
        for t in turn)
    rx = (xx - centre_x[pieces] + periods / 2) % periods - periods / 2
    ry = (yy - centre_y[pieces] + periods / 2) % periods - periods / 2
    rad = np.hypot(rx, ry)
    ang = np.arctan2(ry, rx) / (2 * np.pi) + 0.5
    rows = row.max() + 1
    rid = pieces * rows + row
    ridx = np.arange(rid.max() + 1)
    with np.errstate(invalid="ignore", divide="ignore"):  # rows a piece never reaches
        mean_r = np.nan_to_num(ndi.mean(rad, rid, ridx))
    cuts = np.maximum(1, np.round(2 * np.pi * mean_r * p / (row_w * 1.12))).astype(int)
    cuts[mean_r * p < row_w * 0.9] = 1  # the middle stays whole
    c = cuts[rid]
    slot = ang * c + (row % 2) * 0.5  # bonded like brickwork
    along = np.abs(slot - np.round(slot)) * 2 * np.pi * rad * p / c
    along = np.where(c == 1, 1e9, along)
    across = np.where(row > 0, dist % row_w, 1e9)
    across = np.minimum(across, row_w - dist % row_w)
    # No joint inside the last row: there is nothing beyond it to part from.
    last = np.array(ndi.maximum(dist, pieces, idx))[pieces]
    across = np.where((row + 1) * row_w > last, np.where(row > 0, dist % row_w, 1e9), across)
    edge = np.minimum(np.minimum(dist, along), across)
    glaze = smooth(g * 0.35, g * 1.5, edge)
    glaze[metal] = 1

    # Each one sits a hair off true, like tiles set by hand.
    most = cuts.max() + 1
    unit = rid * most + np.floor(slot).astype(int) % c
    _, unit = np.unique(unit, return_inverse=True)
    unit = unit.reshape(n, n)
    slopes = rng.normal(0, 0.075, (unit.max() + 1, 2)).clip(-0.17, 0.17)
    tx, ty = slopes[unit, 0] * glaze, slopes[unit, 1] * glaze
    tx[metal] = ty[metal] = 0

    pillow = 4.5 * (1 - np.exp(-edge.clip(0, 200) / (p * 0.006)))
    strap_h = 5 + 9 * np.sqrt(np.clip(1 - (1 - inside / (strap / scale / 2)) ** 2, 0, 1))
    ripple = periodic_noise((n, n), 1.9, 7, 6)
    hammer = periodic_noise((n, n), 1.2, 8, 40)
    height = np.where(metal, strap_h + 0.25 * hammer, pillow * glaze + 0.3 * ripple)
    height = ndi.gaussian_filter(height, 1.2, mode="wrap")
    normal = normals(height, tx, ty)
    normal[..., :2] -= normal[..., :2].mean((0, 1))

    ao = np.where(metal, 1, 0.5 + 0.5 * glaze) * (0.6 + 0.4 * smooth(0, p * 0.022, np.where(metal, p, dist)))
    rough = np.where(metal, 0.24 + 0.03 * hammer.clip(-2, 2), 0.9 - 0.76 * glaze)

    colours = {}
    shade = rng.normal(0, 0.07, unit.max() + 1)[unit]
    for theme, tone in FIELD.items():
        depth = max(len(v) for k, v in tone.items() if k != "grout")
        lut = np.array([[rgb(tone[k][min(d, len(tone[k]) - 1)]) for d in range(depth)] for k in kind])
        col = lut[pieces, np.minimum(row, depth - 1)] * (1 + shade)[..., None]
        grout = rgb(tone["grout"])
        col = grout + (col - grout) * glaze[..., None]
        col[metal] = rgb(GOLD[theme])
        colours[theme] = col
    save_set("field", colours, normal, ao, rough.clip(0.05, 1), metal.astype(float))


# --- the air muleh frieze ---------------------------------------------------

class Pen:
    """Draws on a strip that repeats along x."""

    def __init__(self, w, h, scale):
        self.w, self.h, self.s = w, h, scale
        self.img = Image.new("L", (w * scale, h * scale), 0)
        self.draw = ImageDraw.Draw(self.img)

    def poly(self, pts, fill=255):
        for shift in (-self.w, 0, self.w):
            self.draw.polygon([((x + shift) * self.s, y * self.s) for x, y in pts], fill=fill)

    def disc(self, x, y, r, fill=255):
        for shift in (-self.w, 0, self.w):
            cx, cy, q = (x + shift) * self.s, y * self.s, r * self.s
            self.draw.ellipse([cx - q, cy - q, cx + q, cy + q], fill=fill)

    def stroke(self, pts, widths):
        for (x, y), r in zip(pts, widths):
            self.disc(x, y, r)

    def array(self):
        return np.asarray(self.img.resize((self.w, self.h), Image.BOX), float) / 255


def leaf(base, angle, length, width, bend=0.0):
    """A simpur leaf: broad, with a drawn-out tip, bent along its midrib."""
    t = np.linspace(0, 1, 40)
    half = width * np.sin(np.pi * t**0.72) ** 0.9 * (1 - 0.25 * t)
    a = angle + bend * t
    x = base[0] + np.cumsum(np.cos(a)) * length / len(t)
    y = base[1] + np.cumsum(np.sin(a)) * length / len(t)
    nx, ny = -np.sin(a), np.cos(a)
    side1 = list(zip(x + nx * half, y + ny * half))
    side2 = list(zip(x - nx * half, y - ny * half))
    return side1 + side2[::-1], list(zip(x, y))


def bake_frieze(w=1024, h=256):
    rng = np.random.default_rng(SEED)
    W, H = w * SS, h * SS
    waves = 2
    pen, veins = Pen(W, H, 2), Pen(W, H, 2)
    lam = W / waves
    amp = H * 0.315
    mid = H / 2
    k = 2 * math.pi / lam
    stem = H * 0.021

    xs = np.linspace(0, W, 4000)
    pen.stroke(zip(xs, mid + amp * np.sin(k * xs)), np.full(len(xs), stem))

    for i in range(waves * 2):
        up = 1 if i % 2 == 0 else -1  # the hollow lies above or below the stem
        crest = (i + 0.5) * lam / 2
        # The tendril leaves the rising stem past the crest, then curls back
        # over the hollow and closes on a simpur flower.
        cx, cy = crest, mid - up * H * 0.085
        x0 = crest + lam * 0.150
        y0 = mid + amp * math.sin(k * x0)
        a0 = math.atan2(y0 - cy, x0 - cx)
        r0 = math.hypot(x0 - cx, y0 - cy)
        t = np.linspace(0, 1, 1600)
        ang = a0 - up * 1.36 * 2 * math.pi * t
        wide = H * 0.335 * (1 - 0.50 * t**0.9)
        rad = wide + (r0 - wide[0]) * np.exp(-t * 9)
        px, py = cx + rad * np.cos(ang), cy + rad * np.sin(ang)
        pen.stroke(zip(px, py), stem * (0.95 - 0.42 * t))
        pen.disc(px[-1], py[-1], stem * 0.95)

        # Leaves off the tendril's outside, smaller as it curls.
        for where, size, lean in ((0.10, 0.95, 0.7), (0.29, 0.8, 0.75), (0.405, 0.95, 0.7), (0.60, 0.62, 0.8)):
            j = int(where * 1600)
            tangent = math.atan2(py[j + 1] - py[j], px[j + 1] - px[j])
            pts, rib = leaf((px[j], py[j]), tangent + up * lean, H * 0.17 * size, H * 0.043 * size, -up * 0.9)
            pen.poly(pts)
            veins.stroke(rib[4:-6], np.full(len(rib) - 10, H * 0.004))
        # And a pair on the stem's outer side at the crest.
        ex, ey = crest, mid + up * amp
        for s in (1, -1):
            pts, rib = leaf((ex + s * stem, ey), (0 if s > 0 else math.pi) + s * up * 0.16, H * 0.2, H * 0.036, -s * up * 0.75)
            pen.poly(pts)
            veins.stroke(rib[4:-6], np.full(len(rib) - 10, H * 0.004))

        # The simpur: five broad petals round a full heart.
        for q in range(5):
            a = -math.pi / 2 * up + q * 2 * math.pi / 5
            pts, rib = leaf((cx + math.cos(a) * H * 0.028, cy + math.sin(a) * H * 0.028), a, H * 0.115, H * 0.047)
            pen.poly(pts)
            veins.stroke(rib[3:-10], np.full(len(rib) - 13, H * 0.0035))
        for q in range(5):
            a = -math.pi / 2 * up + (q + 0.5) * 2 * math.pi / 5
            veins.stroke([(cx + math.cos(a) * d, cy + math.sin(a) * d) for d in np.linspace(H * 0.045, H * 0.085, 20)],
                         np.full(20, H * 0.005))
        a = np.linspace(0, 2 * math.pi, 200)
        veins.stroke(zip(cx + np.cos(a) * H * 0.036, cy + np.sin(a) * H * 0.036), np.full(200, H * 0.0045))

    vine = pen.array()
    vein = veins.array()
    metal = vine > 0.5
    inside = wrap_edt(metal, False)
    outside = wrap_edt(~metal, False)

    # The ground: small octagons with little squares between, the minarets'
    # own tesserae, each set at its own slight angle.
    cell = W / 64
    yy, xx = np.mgrid[0:H, 0:W] / cell
    ox, oy = xx - np.floor(xx) - 0.5, yy - np.floor(yy) - 0.5
    octagon = np.maximum(np.maximum(np.abs(ox), np.abs(oy)), (np.abs(ox) + np.abs(oy)) / math.sqrt(2))
    to_oct = 0.5 - octagon
    ix, iy = np.floor(xx).astype(int) % 64, np.floor(yy).astype(int)
    jx, jy = np.round(xx).astype(int) % 64, np.round(yy).astype(int)
    qx, qy = np.abs(xx - np.round(xx)), np.abs(yy - np.round(yy))
    to_sq = (1 - math.sqrt(0.5)) - (qx + qy) / 1.0
    in_sq = to_sq > 0
    edge = np.where(in_sq, to_sq / math.sqrt(2), to_oct)
    glaze = smooth(0.02, 0.075, edge)
    rows = H // int(cell) + 2
    slope = rng.normal(0, 0.10, (2, rows, 64, 2)).clip(-0.22, 0.22)
    pick = np.where(in_sq[..., None], slope[1][jy % rows, jx], slope[0][iy % rows, ix])
    tone_id = np.where(in_sq, 2, rng.integers(0, 2, (rows, 64))[iy % rows, ix])
    tone_shift = rng.normal(0, 0.09, (rows, 64))[iy % rows, ix]

    hammer = periodic_noise((H, W), 1.3, 9, 24)
    dome = np.sqrt(np.clip(1 - (1 - np.minimum(inside / (H * 0.032), 1)) ** 2, 0, 1))
    height = np.where(metal, 6 + H * 0.030 * dome - 7 * vein + 0.3 * hammer, 3 * glaze)
    height = ndi.gaussian_filter(height, 1.4, mode=("nearest", "wrap"))
    tx, ty = pick[..., 0] * glaze, pick[..., 1] * glaze
    tx[metal] = ty[metal] = 0
    normal = normals(height, tx, ty, False)
    normal[..., :2] -= normal[..., :2].mean((0, 1))

    contact = smooth(0, H * 0.03, outside)
    ao = np.where(metal, 1 - 0.45 * vein, (0.5 + 0.5 * glaze) * (0.45 + 0.55 * contact))
    rough = np.where(metal, 0.23 + 0.03 * hammer.clip(-2, 2) + 0.3 * vein, 0.9 - 0.74 * glaze)
    colours = {}
    for theme, tones in FRIEZE.items():
        col = np.array([rgb(c) for c in tones])[tone_id] * (1 + tone_shift[..., None])
        grout = rgb(FRIEZE_GROUT[theme])
        col = grout + (col - grout) * glaze[..., None]
        col[metal] = rgb(GOLD[theme])
        col[metal] *= (1 - 0.35 * vein[metal])[:, None]
        colours[theme] = col
    save_set("frieze", colours, normal, ao, rough.clip(0.05, 1), metal.astype(float))


# --- the marble -------------------------------------------------------------

def bake_marble(size=1024):
    n = size * SS
    warp = [periodic_noise((n, n), 2.1, s, 1) for s in (11, 12)]
    base = periodic_noise((n, n), 1.9, 13, 1)
    yy, xx = np.mgrid[0:n, 0:n].astype(float)

    def pulled(field, amount):
        coords = [(yy + warp[0] * amount) % n, (xx + warp[1] * amount) % n]
        return ndi.map_coordinates(field, coords, order=1, mode="wrap")

    v1 = np.abs(pulled(periodic_noise((n, n), 2.3, 14, 1), n * 0.03))
    v2 = np.abs(pulled(periodic_noise((n, n), 2.1, 15, 2), n * 0.02))
    strong = np.exp(-v1 / 0.05) * smooth(-1.2, 1.0, base)
    fine = np.exp(-v2 / 0.06) * smooth(-0.6, 1.2, -base)
    cloud = pulled(base, n * 0.02).clip(-2.5, 2.5)

    light = rgb("#f3ead9") + cloud[..., None] * np.array([0.014, 0.016, 0.021])
    light = light + (rgb("#d6bf98") - light) * (0.55 * strong + 0.35 * fine)[..., None]
    dark = rgb("#1c4b5c") + cloud[..., None] * np.array([0.008, 0.015, 0.015])
    dark = dark + (rgb("#b9a56c") - dark) * (0.5 * strong + 0.22 * fine)[..., None]
    save("marble-light", light, 80)
    save("marble-dark", dark, 84)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [Process(target=bake) for bake in (bake_field, bake_frieze, bake_marble)]
    for job in jobs:
        job.start()
    for job in jobs:
        job.join()
    if any(job.exitcode for job in jobs):
        sys.exit("a bake failed")
    print(f"total {sum(f.stat().st_size for f in OUT.glob('*.webp')) // 1024} KB")
