#!/usr/bin/env python3
"""Builds the original foley bank in rain/audio.js. Every sound is synthesised here from
seeded noise, modes and additive voices. Nothing is downloaded, nothing is played.
  python tests/foley.py --wav dir        write each cut as dir/<name>.wav for measuring
  python tests/foley.py --write          encode the bank and replace `cuts` / `foleyData` in rain/audio.js
The sword's draw / return / seat takes are carried over from the older bank (tests/foley-draw.npz)."""
import json, pathlib, re, subprocess, sys, wave
import numpy as np
SR = 44100
root = pathlib.Path(__file__).resolve().parent.parent
rng = np.random.default_rng(5221)
TAU = 2 * np.pi
bank = {}

# --- tools ---------------------------------------------------------------
def T(d): return np.arange(int(d * SR)) / SR
def white(d): return rng.standard_normal(int(d * SR))
def norm(x, p=1.0): return x * (p / max(1e-9, np.abs(x).max()))
def drive(x, k): return np.tanh(norm(x) * k) / np.tanh(k)
def exp(t, tau, at=.0008): return np.exp(-t / tau) * np.minimum(1, t / at) * close(t)
def close(t):
    k = max(1, len(t) // 6); w = np.ones(len(t)); w[-k:] = np.cos(np.linspace(0, np.pi / 2, k)) ** 2; return w
def band(x, lo, hi, order=3):
    """Smooth zero-phase band. Used before an envelope, so it cannot pre-ring."""
    f = np.fft.rfftfreq(len(x), 1 / SR) + 1e-6
    g = 1 / np.sqrt(1 + (lo / f) ** (2 * order)) / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))
def ring(x, f, w):
    """One narrow, breathing resonance of a noise source."""
    q = np.fft.rfftfreq(len(x), 1 / SR); y = np.fft.irfft(np.fft.rfft(x) * np.exp(-.5 * ((q - f) / w) ** 2), len(x)); return y / (y.std() + 1e-9) * .3
def nz(d, lo, hi, tau, at=.0008, order=3):
    x = band(white(d + .05), lo, hi, order)[:int(d * SR)]
    return x / (x.std() + 1e-9) * .3 * exp(T(d), tau, at)
def add(y, x, at=0., g=1.):
    i = int(at * SR); n = min(len(x), len(y) - i)
    if n > 0: y[i:i + n] += g * x[:n]
    return y
def sweep(d, f0, f1, tau, dec, at=.0012):
    t = T(d); f = f1 + (f0 - f1) * np.exp(-t / tau)
    return np.sin(TAU * np.cumsum(f) / SR) * exp(t, dec, at)
def modes(d, table, at=.0006, wob=0.):
    t = T(d); y = np.zeros_like(t)
    for f, a, dec in table:
        f *= 1 + rng.uniform(-wob, wob)
        if f < 19000: y += a * np.sin(TAU * f * t + rng.uniform(0, .6)) * np.exp(-t / dec)
    return y * np.minimum(1, t / at) * close(t)
def shaped(d, fn, n=1024):
    """Noise with a spectrum that moves: fn(f[:,None], t[None,:]) -> gain."""
    hop = n // 4; L = int(d * SR); x = rng.standard_normal(L + 2 * n)
    w = np.hanning(n + 1)[:n]; frames = (L + n) // hop
    idx = np.arange(n)[None, :] + hop * np.arange(frames)[:, None]
    f = np.fft.rfftfreq(n, 1 / SR); t = (hop * np.arange(frames)) / SR
    X = np.fft.rfft(x[idx] * w, axis=1) * fn(f[None, :], np.clip(t, 0, None)[:, None])
    y = np.zeros(L + 2 * n); np.add.at(y, idx, np.fft.irfft(X, n, axis=1) * w)
    return y[n // 2:n // 2 + L] / (n ** .5) * 1.6
def hump(f, c, w): return np.exp(-.5 * (np.log2(np.maximum(f, 20) / c) / w) ** 2)
def bell(t, c, a, b): return np.where(t < c, np.exp(-.5 * ((t - c) / a) ** 2), np.exp(-.5 * ((t - c) / b) ** 2))
def room(x, d=.12, wet=.2, lp=2600):
    ir = nz(d, 120, lp, d / 4, .004); ir /= np.sqrt((ir ** 2).sum())
    n = len(x) + len(ir); y = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n)[:len(x)]
    return x + wet * y
def voice(d, f0, form, rough=0., breath=.05, tilt=1.35, top=9000):
    """Additive throat. f0(t) Hz; form(t) -> list of (freq, width, gain)."""
    t = T(d); jit = band(white(d + .05), 8, 70, 1)[:len(t)]; jit /= jit.std() + 1e-9
    f = f0(t) * (1 + .012 * rough * jit); ph = TAU * np.cumsum(f) / SR
    fs = form(t); y = np.zeros_like(t); sub = 1 + .5 * rough * np.sin(ph / 2 + 1) + .22 * rough * jit
    env = lambda q: .03 + sum(g / (1 + ((q - c) / w) ** 2) for c, w, g in fs)
    for k in range(1, int(top / f.min()) + 1):
        q = k * f; y += np.where(q < top, k ** -tilt * env(q), 0) * np.sin(k * ph + .7 * k * k)
    b = shaped(d, lambda q, s: sum(np.interp(s, t, np.broadcast_to(g, t.shape)) / (1 + ((q - np.interp(s, t, np.broadcast_to(c, t.shape))) / (w * 1.6)) ** 2) for c, w, g in fs))
    return norm(y) * sub + breath * 6 * b
def glide(t, *pts): return np.interp(t, [p[0] for p in pts], [p[1] for p in pts])
def ticks(d, times, make, lo=.4):
    y = np.zeros(int(d * SR))
    for i, at in enumerate(times): add(y, make(i), at)
    return y
def loop(fn, d):
    """fn returns more than d; fold the overhang back so the seam is continuous."""
    x = fn(d); n = int(d * SR); y = x[:n].copy(); m = min(len(x) - n, n)
    if m > 0: y[:m] += x[n:n + m]
    return y
def t2(d): return T(d)
def grains(d, count, make, tail=.12):
    y = np.zeros(int((d + tail) * SR))
    for at in np.sort(rng.uniform(0, d, count)): add(y, make(), at)
    return y
def put(name, x, fade=.012, looped=False, peak=.89):
    x = np.asarray(x, float)
    if not looped:
        x = band(np.concatenate([x, np.zeros(4410)]), 30, 21000, 1)[:len(x)]; x[:40] *= np.linspace(0, 1, 40)
        k = int(fade * SR); x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    bank[name] = (norm(x, peak), looped)
def takes(name, n, fn):
    for i in range(n): put(name + str(i + 1), fn(i))

# --- impact layers ---------------------------------------------------------
def bam(i):     # chest of a light and middle cut: "bam"
    d = .34; v = [1, .93, 1.08, .98][i]
    y = sweep(d, 168 * v, 66 * v, .030, .098) + .62 * sweep(d, 330 * v, 152 * v, .022, .052)
    y += .55 * nz(d, 160, 620, .040) + .20 * nz(d, 900, 2900, .0075)
    return room(drive(y, 2.1), .11, .16)
takes('bam', 4, bam)
def gum(i):     # weight of a finisher, boss blow, plunge: "gum"
    d = .72; v = [1, .92, 1.07][i]
    y = 1.15 * sweep(d, 142 * v, 47 * v, .052, .185) + .72 * sweep(d, 262 * v, 104 * v, .034, .092)
    y += .62 * nz(d, 110, 480, .075) + .24 * nz(d, 700, 2400, .012)
    add(y, .34 * nz(.5, 70, 340, .11, .02), .034)
    return room(drive(y, 2.7), .30, .30, 1500)
takes('gum', 3, gum)
def flesh(i):   # coat, leather, body
    d = .27; y = np.zeros(int(d * SR))
    for k, (at, g) in enumerate([(0, 1), (.008 + .004 * i, .62), (.026 + .005 * i, .34)]):
        add(y, nz(.2, 260 + 90 * k, 1500 + 500 * ((i + k) % 3), .026 + .008 * k), at, g)
    c = 1500 * [1, .84, 1.16, .95][i]
    y += .55 * shaped(d, lambda f, t: hump(f, c * np.exp(-t * 9) + 330, .55) * np.exp(-t / .045))
    add(y, .28 * nz(.2, 90, 420, .05, .008), .018)
    return drive(y, 1.5)
takes('flesh', 4, flesh)
def armor(i):   # lacquered lamellae: many damped plates, then their loose neighbours
    d = .44; v = [1, 1.11, .91, 1.05][i]
    base = [(318, 1, .040), (497, .9, .046), (742, .95, .052), (1090, .72, .044), (1544, .6, .036), (2230, .42, .030), (3170, .27, .022), (4480, .14, .015)]
    y = modes(d, [(f * v, a, q) for f, a, q in base], wob=.045) + .95 * nz(d, 620, 4300, .024) + .4 * nz(d, 180, 700, .036)
    for at in np.cumsum(rng.uniform(.018, .046, 6)):
        f = rng.uniform(900, 2600)
        add(y, modes(.09, [(f, .8, .012), (f * 1.62, .5, .009), (f * 2.7, .22, .006)]) + .3 * nz(.09, 1200, 5000, .006), at, .36 * np.exp(-at / .12))
    return drive(y, 1.9)
takes('armor', 4, armor)
def mach(i):    # motor casing, torn sheet, broken connector
    d = .54; v = [1, .88, 1.13, .95][i]; t = T(d)
    y = modes(d, [(f * v, a, q) for f, a, q in [(138, .7, .08), (223, 1, .092), (371, .85, .075), (566, .75, .066), (905, .5, .055), (1390, .36, .042), (2120, .22, .03)]], wob=.03)
    y += .8 * nz(d, 350, 3100, .032)
    buzz = np.sign(np.sin(TAU * 104 * v * t)) * nz(d, 1300, 6200, .085, .012)
    y += .38 * buzz
    for at in .06 + np.cumsum(rng.exponential(.027, 9)):
        add(y, nz(.02, 2400, 9000, .0022, .0002), at, rng.uniform(.3, .8) * np.exp(-at / .22))
    return drive(y, 2.0)
takes('mach', 4, mach)
def veil(i):    # shades and silk: a gust folding inward, no meat
    d = .5; y = shaped(d, lambda f, t: hump(f, (760 + 240 * i) * np.exp(-t * 3.4) + 190, .62) * (np.exp(-t / .085) + .25 * bell(t, .19, .05, .09)))
    return drive(y + .5 * sweep(d, 236, 92, .05, .09) + .12 * modes(d, [(1310 + 170 * i, .6, .12), (1968, .4, .1)]), 1.4)
takes('veil', 2, veil)
def ting(i):    # the blade itself: a short thin ring above the blow
    d = .50; v = [1, 1.09, .93, 1.17][i]
    y = modes(d, [(f * v, a, q) for f, a, q in [(1720, .42, .060), (2590, .8, .105), (2611, .55, .13), (3910, .62, .088), (5420, .42, .062), (7180, .22, .036), (9300, .1, .02)]], .0009, .012)
    return y + .5 * nz(d, 2600, 8800, .0075) + .16 * shaped(d, lambda f, t: hump(f, 5200, .4) * np.exp(-t / .035))
takes('ting', 4, ting)
def slit(i):    # edge travelling through cloth: "shhk"
    d = .2; c = [2300, 2800, 1950][i]
    y = shaped(d, lambda f, t: hump(f, c * (1 + 5 * np.minimum(t, .07)), .6) * bell(t, .028, .012, .024), 512)
    return norm(y) + .5 * nz(d, 500, 2200, .012)
takes('slit', 3, slit)
def debris(i):  # 0 plates, 1 cogs and screws, 2 cloth and wood
    d = [.92, 1.0, .8][i]; y = np.zeros(int(d * SR)); at = .012
    while at < d - .16:
        f = [rng.uniform(560, 1900), rng.uniform(850, 3300), rng.uniform(180, 620)][i]; q = [.018, .034, .015][i]
        g = modes(.16, [(f, 1, q), (f * 1.57, .6, q * .8), (f * 2.41, .34, q * .55), (f * 3.9, .14, q * .4)]) + .5 * nz(.16, f, f * 4, .006)
        add(y, g, at, rng.uniform(.35, 1) * np.exp(-at / .34)); at += rng.exponential([.050, .040, .062][i]) + .010
    add(y, .8 * sweep(.3, 150, 70, .03, .07) + .5 * nz(.3, 120, 700, .045), .05 + .05 * i)
    return drive(room(y, .16, .22, 3200), 1.5)
takes('debris', 3, debris)

# --- blade air ------------------------------------------------------------
def air(i):     # light cuts. Most energy 500-2500 Hz: air is pushed, not hissed
    d = .32; c = [820, 1040, 700, 930, 1180][i]; pk = [.105, .092, .118, .100, .085][i]
    y = shaped(d, lambda f, t: (hump(f, c * (1 + .95 * bell(t, pk, .045, .06)), .55) + .22 * hump(f, 4300, .5)) * bell(t, pk, .034, .058))
    return norm(y) + .32 * norm(shaped(d, lambda f, t: hump(f, 260, .45) * bell(t, pk + .01, .04, .055)))
takes('air', 5, air)
def gale(i):    # the committed third cut: a low wing under the edge
    d = .50; c = [540, 470, 610][i]; pk = .166
    y = shaped(d, lambda f, t: (hump(f, c * (1 + 2.0 * bell(t, pk, .06, .08)), .55) + .20 * hump(f, 3900, .55)) * bell(t, pk, .058, .092))
    t = T(d); w = np.sin(TAU * np.cumsum(glide(t, (0, 78), (pk, 165), (d, 62))) / SR) * bell(t, pk, .05, .08)
    return drive(norm(y) + .42 * w, 1.3)
takes('gale', 3, gale)
def dash(i):
    d = .46; pk = .07
    y = norm(shaped(d, lambda f, t: (hump(f, (1150 + 250 * i) * np.exp(-t * 3.2) + 230, .7) + .16 * hump(f, 4600, .5)) * bell(t, pk, .028, .13)))
    y += .5 * sweep(d, 205, 74, .06, .10, .006)
    for k in range(5): add(y, nz(.06, 300, 1700, .012, .003), .04 + .034 * k + .005 * i, .20 * .8 ** k)
    return drive(y, 1.4)
takes('dash', 2, dash)
def coat(i):
    d = .30; y = np.zeros(int(d * SR))
    for k in range(4 + i): add(y, nz(.12, 240, 1500 + 300 * k, .020, .006), .012 + .05 * k + rng.uniform(0, .012), .9 * .74 ** k)
    return y
takes('coat', 2, coat)

# --- parry, shield, bow -----------------------------------------------------
def clang(d, v, long, spark):
    tab = [(612, .5, .16), (987, .8, .24), (1001, .55, .28), (1583, .85, .30), (1606, .5, .34), (2374, .75, .25), (3391, .6, .19), (4730, .42, .13), (6420, .25, .08), (8800, .1, .04)]
    y = modes(d, [(f * v, a, q * long) for f, a, q in tab], .0005, .006)
    y += .85 * nz(d, 1100, 7600, .010) + .9 * sweep(d, 260, 96, .024, .075) + .55 * nz(d, 170, 760, .034)
    for at in .02 + np.cumsum(rng.exponential(.02, spark)): add(y, nz(.02, 3800, 11000, .002, .0002), at, .42 * np.exp(-at / .16))
    return y
takes('parry', 3, lambda i: drive(room(clang(.82, [1, 1.07, .94][i], .78, 7), .2, .2, 5200), 1.7))
def perfect(i):
    d = 1.45; v = [1, 1.06][i]; y = clang(d, v, 1.25, 12)
    y += 1.1 * sweep(d, 158, 50, .05, .20) + .5 * sweep(d, 300, 120, .03, .08)
    halo = modes(d, [(f * v, a, q) for f, a, q in [(1174, .30, .55), (1761, .26, .60), (2349, .20, .50), (3523, .13, .40), (4698, .07, .30)]], .012)
    add(y, halo, .018, .9)
    return drive(room(y, .5, .3, 4600), 1.6)
takes('perfect', 2, perfect)
def shield(i):
    d = .46; v = [1, .91, 1.09][i]
    y = modes(d, [(f * v, a, q) for f, a, q in [(172, 1, .062), (287, .9, .056), (455, .75, .05), (790, .5, .045), (1385, .42, .085), (2210, .26, .07), (3480, .12, .04)]], wob=.02)
    return drive(y + .9 * nz(d, 260, 2600, .018) + .6 * sweep(d, 190, 82, .03, .07), 2.0)
takes('shield', 3, shield)
def bowdraw(i):
    d = .36; t = T(d); f = glide(t, (0, 46), (.12, 72), (d, 128)); ph = np.cumsum(f) / SR
    hit = np.diff(np.floor(ph), prepend=0) > 0; y = np.zeros_like(t)
    for n in np.flatnonzero(hit): add(y, modes(.03, [(470, 1, .006), (811, .7, .005), (1430, .4, .003)], wob=.08), n / SR, rng.uniform(.5, 1))
    return (y + .22 * nz(d, 300, 1600, .3, .05)) * glide(t, (0, .3), (.2, .9), (d, .5))
put('bowdraw', bowdraw(0))
def loose(i):
    d = .44; t = T(d); f = 142 * [1, 1.07][i]
    y = sum(np.sin(TAU * f * k * t * (1 + .0006 * k * k)) * np.exp(-t / (.085 / k ** .6)) / k ** .85 for k in range(1, 12)) * np.minimum(1, t / .0008)
    y = .7 * norm(y) + .9 * nz(d, 420, 2600, .010) + .9 * sweep(d, 240, 88, .02, .045)
    return drive(y + .8 * norm(shaped(d, lambda q, s: hump(q, 2100 * np.exp(-s * 5) + 500, .5) * bell(s, .045, .02, .075))), 1.5)
takes('loose', 2, loose)
def thunk(i):   # arrowhead: bite, then the shaft trembles
    d = .38; t = T(d)
    y = 1.0 * sweep(d, 300, 118, .014, .046) + .9 * nz(d, 380, 2500, .010)
    q = [47, 55][i]; y += .42 * np.sin(TAU * 236 * t + 1.6 * np.sin(TAU * q * t)) * np.maximum(0, np.sin(TAU * q * t)) * exp(t, .085, .012)
    return drive(y, 1.8)
takes('thunk', 2, thunk)

# --- feet. Three takes for a step, one heavy landing per material ------------
def foot(kind, big):
    d = .42 if big else .17; k = 1.55 if big else 1; h = rng.uniform(.94, 1.06)
    heel = (sweep(d, 185, 72, .024, .085) * 1.2 + .5 * nz(d, 120, 520, .045)) if big else .55 * sweep(d, 170 * h, 92 * h, .012, .024)
    if kind == 'tile': y = modes(d, [(f * h, a, q * k) for f, a, q in [(610, .6, .012), (1130, .9, .013), (1720, .8, .011), (2680, .5, .008), (3900, .25, .005)]], wob=.05) + .6 * nz(d, 900, 5200, .008 * k) + .16 * nz(d, 2400, 7000, .035, .006)
    if kind == 'wood': y = modes(d, [(f * h, a, q * k) for f, a, q in [(148, .9, .034), (262, 1, .030), (418, .7, .022), (655, .45, .015), (1080, .25, .009)]], wob=.05) + .5 * nz(d, 260, 2100, .009 * k)
    if kind == 'metal': y = modes(d, [(f * h, a, q * k) for f, a, q in [(231, .8, .045), (412, 1, .055), (668, .75, .05), (1015, .5, .042), (1630, .3, .034), (2540, .15, .022)]], wob=.03) + .55 * nz(d, 500, 3600, .008 * k)
    if kind == 'glass': y = modes(d, [(f * h, a, q * k) for f, a, q in [(870, .5, .020), (1690, .8, .030), (2740, .6, .026), (4180, .34, .018), (6100, .15, .01)]], wob=.03) + .35 * nz(d, 1300, 6000, .005 * k)
    if kind == 'stone': y = 1.0 * nz(d, 420, 2300, .010 * k) + modes(d, [(f * h, a, q * k) for f, a, q in [(388, .7, .011), (720, .8, .009), (1290, .45, .006)]], wob=.06) + .26 * nz(d, 1600, 6200, .040, .008)
    if kind == 'cloth': y = 1.0 * nz(d, 130, 720, .036 * k, .004) + .22 * nz(d, 900, 2600, .025, .006)
    if kind == 'water':
        y = .9 * shaped(d, lambda f, t: hump(f, 1500 - 2200 * np.minimum(t, .3), .75) * bell(t, .012, .006, .034 * k), 512) * 2
        for _ in range(9 if big else 4):
            q = rng.uniform(420, 1300); add(y, np.sin(TAU * np.cumsum(q * (1 + 5 * T(.06))) / SR) * exp(T(.06), .015, .003), rng.uniform(.012, d * .5), rng.uniform(.2, .5))
    return drive(norm(y) * (.8 if big else 1) + heel, 1.6 if big else 1.2)
GROUND = ['tile', 'wood', 'metal', 'glass', 'stone', 'cloth', 'water']
for g in GROUND:
    for i in range(3): put(g + str(i + 1), foot(g, False), .02)
    put(g + 'Land', foot(g, True), .03)

# --- motion loops ------------------------------------------------------------
def slide(d):
    e = d + .1; y = band(white(e), 420, 3400, 2) + .8 * band(white(e), 130, 420, 2)
    a = band(white(e), 9, 60, 1); return y * (1 + .55 * a / a.std()) * np.minimum(1, np.minimum(T(e) / .1, (e - T(e)) / .1)) ** .5
put('slide', loop(slide, .9), looped=True)
def zipline(d):
    e = d + .1; t = T(e); y = sum(a * ring(white(e), f, 5 + f * .006) for f, a in [(420, .9), (843, 1), (1270, .7), (1920, .4), (2870, .2)])
    y = y + .30 * nz(e, 250, 1700, 9)
    for at in np.arange(0, d, .0625): add(y, 2.6 * modes(.05, [(690, 1, .007), (1480, .6, .005)], wob=.05), at)
    return y * np.minimum(1, np.minimum(t / .1, (e - t) / .1)) ** .5
put('zip', loop(zipline, 1.0), looped=True)
def purr(d):
    e = d; y = np.zeros(int((d + .08) * SR)); at = 0; k = 0
    while at < d - .001:
        out = at < d * .56; g = 1 if out else .62
        add(y, g * nz(.05, 60 if out else 90, 420 if out else 620, .010, .003) * rng.uniform(.8, 1.1), at); at += d / 32; k += 1
    return y
put('purr', loop(purr, 1.28), looped=True)
def creak(i):   # sling rope, boom, old deck: stick and slip
    d = .62; t = T(d); f = glide(t, (0, 24), (.22, 58 + 14 * i), (.42, 40), (d, 20)); hit = np.flatnonzero(np.diff(np.floor(np.cumsum(f) / SR), prepend=0) > 0); y = np.zeros_like(t)
    b = [340, 262][i]
    for n in hit: add(y, modes(.06, [(b, 1, .013), (b * 1.83, .8, .010), (b * 2.9, .45, .007), (b * 4.7, .2, .004)], wob=.03), n / SR, rng.uniform(.5, 1))
    return y * bell(t, .26, .12, .15)
takes('creak', 2, creak)
def spring(i):  # canopy: drum-tight cloth, then a loose frame
    d = .56; t = T(d)
    y = 1.1 * np.sin(TAU * np.cumsum(glide(t, (0, 92), (.05, 78), (.22, 190), (d, 150))) / SR) * exp(t, .13, .002) + .9 * nz(d, 140, 900, .040)
    y += .5 * norm(shaped(d, lambda f, s: hump(f, 420 + 2600 * np.minimum(s, .25), .55) * bell(s, .14, .06, .09)))
    for k in range(4): add(y, modes(.08, [(560, 1, .012), (1270, .5, .008)], wob=.04), .10 + .052 * k, .26 * .7 ** k)
    return drive(y, 1.7)
takes('spring', 2, spring)

# --- breakage and machinery -----------------------------------------------------
def glassbreak(i):
    d = .98; y = .9 * nz(d, 1500, 8500, .020) + .7 * sweep(d, 230, 90, .02, .06) + .5 * nz(d, 260, 1100, .03)
    for at in np.concatenate([rng.uniform(0, .05, 12), .04 + rng.exponential(.19, 30)]):
        if at > d - .14: continue
        f = rng.uniform(1300, 6400); q = rng.uniform(.012, .05)
        add(y, modes(.14, [(f, 1, q), (f * 1.51, .5, q * .7), (f * 2.3, .25, q * .5)]), at, rng.uniform(.12, .5) * np.exp(-at / .45))
    return drive(y, 1.6)
takes('glassbreak', 2, glassbreak)
def crack(i):
    d = .30; y = np.zeros(int(d * SR))
    for at in np.cumsum(rng.exponential(.018, 9)):
        if at < d - .06: add(y, nz(.05, 1300, 6500, .003, .0002) + modes(.05, [(rng.uniform(1700, 3300), .6, .008)]), at, rng.uniform(.3, 1))
    return add(y, nz(.1, 500, 3000, .008), 0, 1.2)
put('crack1', crack(0))
def woodbreak(i):
    d = .74; y = 1.0 * sweep(d, 210, 78, .025, .085) + 1.0 * nz(d, 280, 2600, .028)
    for at in np.concatenate([rng.uniform(.004, .05, 7), .05 + rng.exponential(.13, 11)]):
        if at < d - .1:
            f = rng.uniform(210, 900); add(y, modes(.1, [(f, 1, .018), (f * 1.7, .7, .012), (f * 2.9, .35, .007)]) + .7 * nz(.1, 700, 3800, .005), at, rng.uniform(.25, .8) * np.exp(-at / .3))
    return drive(y, 2.0)
takes('woodbreak', 2, woodbreak)
def gate():     # bolts drawn, then the shutter drops into its seat
    d = .92; y = np.zeros(int(d * SR))
    for k in range(4): add(y, modes(.12, [(310, 1, .03), (740, .7, .02), (1610, .3, .012)], wob=.05) + .5 * nz(.12, 500, 3000, .008), .03 + .068 * k, .5)
    add(y, .35 * norm(shaped(.4, lambda f, t: hump(f, 620, .7) * bell(t, .2, .12, .05))), .1)
    add(y, 1.3 * sweep(.5, 150, 58, .03, .12) + modes(.5, [(196, .8, .11), (331, .7, .09), (587, .5, .07), (1040, .3, .05)]) + .8 * nz(.5, 200, 1700, .03), .36)
    return drive(y, 2.0)
put('gate', gate())
def gear():     # ratchet and motor
    d = .72; t = T(d); y = .5 * norm(sum(np.sin(TAU * np.cumsum(glide(t, (0, 42), (.3, 96), (d, 110))) / SR * k) / k for k in range(1, 9))) * bell(t, .3, .16, .2)
    at = .01; k = 0
    while at < d - .08: add(y, modes(.08, [(430, 1, .014), (905, .7, .010), (2050, .35, .006)], wob=.04) + .5 * nz(.08, 700, 3600, .004), at, .8); at += .085 * .88 ** k + .022; k += 1
    return drive(y, 1.6)
put('gear', gear())
def steam():
    d = .66; return shaped(d, lambda f, t: (hump(f, 2500 + 1800 * np.minimum(t, .4), .8) + .5 * hump(f, 700, .6)) * np.minimum(1, t / .02) * np.exp(-t / .19)) + .16 * sweep(d, 180, 90, .05, .1)
put('steam', steam())
def slam(i):    # stone and iron meet: ground shock, then rubble
    d = 1.05; y = 1.3 * sweep(d, 128, 39, .06, .25) + .8 * sweep(d, 240, 88, .035, .10) + .8 * nz(d, 90, 520, .10) + .5 * nz(d, 600, 3200, .022)
    at = .05
    while at < d - .2: add(y, nz(.12, 260, 1900, .014) + modes(.12, [(rng.uniform(240, 800), .5, .016)]), at, .42 * np.exp(-at / .28)); at += rng.exponential(.042) + .008
    return room(drive(y, 2.8), .4, .34, 1300)
takes('slam', 2, slam)
def gun(i):     # pressure bolt: thump first, crack second
    d = .52; y = 1.1 * sweep(d, 250, 64, .026, .085) + .9 * nz(d, 260, 2300, .026) + .4 * nz(d, 1800, 6800, .008)
    return room(drive(y + .4 * norm(shaped(d, lambda f, t: hump(f, 1700 * np.exp(-t * 6) + 300, .55) * np.exp(-t / .10))), 2.2), .3, .28, 2200)
takes('gun', 2, gun)
def zap(i):
    d = .34; t = T(d); f = glide(t, (0, 1500 + 300 * i), (.05, 560), (d, 210)); y = np.sin(TAU * np.cumsum(f) / SR + 2.4 * np.sin(TAU * np.cumsum(f * 1.51) / SR)) * exp(t, .075, .002)
    return drive(.8 * y + .6 * nz(d, 1200, 6200, .035) * (np.sin(TAU * 118 * t) > -.2) + .8 * sweep(d, 220, 90, .02, .05), 1.5)
takes('zap', 2, zap)

# --- tells. Each silhouette warns with its own material ---------------------------
def tell_blade():   # guard, warden, palace: steel drawn up the scabbard
    d = .46; t = T(d); y = norm(shaped(d, lambda f, s: hump(f, 1500 + 5200 * s, .32) * bell(s, .24, .13, .05)))
    r = sum(a * np.sin(TAU * f * np.cumsum(1 + .06 * t) / SR) for f, a in [(2050, .5), (3110, .4), (4630, .22)]) * bell(t, .29, .10, .07)
    return y + .5 * r + .5 * sweep(d, 240, 150, .1, .09, .02)
def tell_quick():   # viper, shade, silk, railhunter: two quick beaded shakes
    d = .36; y = np.zeros(int(d * SR))
    for b, g in [(0, .7), (.15, 1)]:
        for k in range(9): add(y, nz(.03, 1500, 5200, .004) + modes(.03, [(2300, .3, .005)], wob=.15), b + .010 * k + rng.uniform(0, .003), g * np.sin(np.pi * (k + 1) / 10))
    return y + .35 * norm(shaped(d, lambda f, s: hump(f, 900 + 2000 * s, .5) * bell(s, .2, .1, .05)))
def tell_charge():  # hunter, bronze, engineer: capacitor climbs in semitone steps
    d = .60; t = T(d); f = 196 * 2 ** (np.floor(t / .075) / 6); ph = TAU * np.cumsum(f) / SR
    y = (np.sin(ph) + .45 * np.sin(2 * ph) + .3 * np.sin(3 * ph) + .16 * np.sin(5 * ph)) * (.35 + .65 * np.exp(-(t % .075) / .03)) * glide(t, (0, .35), (.5, 1), (.55, 1), (d, 0))
    return .8 * y + .3 * nz(d, 900, 3600, .5, .2)
def tell_servo():   # drone, peacock, leech: three rotor chirps
    d = .42; y = np.zeros(int(d * SR))
    for k, f in enumerate([620, 740, 985]):
        t = T(.10); p = TAU * np.cumsum(f * (1 + 2.2 * t)) / SR; add(y, np.sin(p + 1.4 * np.sin(p * 2.01)) * np.sin(np.pi * t / .10) ** .7, .012 + .125 * k)
    t = T(d); return y + .35 * np.sin(TAU * 92 * t) * np.sin(TAU * 31 * t) * bell(t, .2, .12, .12) + .1 * nz(d, 1500, 5000, .3, .05)
def tell_heavy():   # heavy, sentinel, brute: pistons take the load, chain goes taut
    d = .70; t = T(d); y = norm(sum(np.sin(k * TAU * np.cumsum(glide(t, (0, 54), (.5, 91), (d, 80))) / SR + k) / k ** .8 for k in range(1, 10))) * bell(t, .42, .2, .12)
    y += .5 * norm(shaped(d, lambda f, s: hump(f, 420 + 900 * s, .6) * bell(s, .4, .2, .1)))
    for k in range(7): add(y, modes(.07, [(820, 1, .010), (1510, .6, .008), (2600, .3, .005)], wob=.08), .05 + .078 * k, .36)
    return drive(y, 1.9)
def tell_thumb():   # ronin, duelist: the thumb breaks the seal, one held breath
    d = .40; y = modes(d, [(1220, .9, .012), (2480, .7, .010), (3900, .35, .007)]) + .8 * nz(d, 900, 4200, .005) + .8 * sweep(d, 260, 130, .01, .025)
    return y + 1.1 * norm(shaped(d, lambda f, s: (hump(f, 1050, .35) + .5 * hump(f, 2600, .3)) * bell(s, .20, .08, .06)))
def tell_chain():   # reaper, mantis: the hooked weight circles once, twice, faster
    d = .60; y = np.zeros(int(d * SR))
    for k, at in enumerate([.08, .25, .39, .50]): add(y, norm(shaped(.18, lambda f, s: hump(f, 680 + 170 * k, .42) * bell(s, .08, .035, .035))), at - .08, .5 + .16 * k)
    for at in np.arange(.02, .55, .027): add(y, modes(.03, [(rng.uniform(1900, 3000), 1, .005), (rng.uniform(3500, 5200), .5, .003)]), at, .3)
    return y
for n, f in dict(Blade=tell_blade, Quick=tell_quick, Charge=tell_charge, Servo=tell_servo, Heavy=tell_heavy, Thumb=tell_thumb, Chain=tell_chain).items(): put('tell' + n, f())

# --- throats ---------------------------------------------------------------------------
def grunt(i, low=1., d=.40):   # heard through a mask: narrow and dark
    p = [118, 101, 132][i % 3] * low; v = [(640, 1160), (520, 940), (700, 1240)][i % 3]
    y = voice(d, lambda t: glide(t, (0, p * 1.15), (.05, p * 1.32), (d, p * .66)), lambda t: [(v[0], 120, 1), (v[1], 170, .55), (2350, 260, .16)], 1.0, .10, 1.15, 5200)
    return drive(y * glide(T(d), (0, 0), (.018, 1), (.12, .8), (d, 0)), 1.7)
takes('groan', 3, lambda i: grunt(i))
put('ache1', grunt(2, 1.12, .28)); put('ache2', grunt(0, 1.2, .24))
def bodyfall(i):  # knees, shoulder, kit settling
    d = .74; y = np.zeros(int(d * SR))
    for at, g, v in [(0, .7, 1.2), (.15 + .03 * i, 1.1, .92), (.24 + .04 * i, .4, 1.05)]: add(y, sweep(.3, 170 * v, 60 * v, .028, .078) + .8 * nz(.3, 140, 900, .034), at, g)
    for at in rng.uniform(.05, .5, 10): add(y, nz(.08, 500, 2600, .012, .003), at, .22)
    return drive(y, 1.8)
takes('bodyfall', 2, bodyfall)
def powerdown(i): # relay dies, rotor unwinds, casing drops
    d = 1.0; t = T(d); f = (330 - 50 * i) * np.exp(-t * 2.9) + 38; ph = TAU * np.cumsum(f) / SR
    y = (np.sin(ph) + .6 * np.sin(2 * ph + .4) + .35 * np.sin(3 * ph) + .2 * np.sin(5.02 * ph)) * exp(t, .30, .01) * (1 - .4 * (np.sin(TAU * np.cumsum(28 * np.exp(-t * 1.6)) / SR) > .3))
    for at in np.cumsum(rng.exponential(.038, 14)):
        if at < d - .05: add(y, nz(.03, 1900, 8000, .003, .0002), at, .8 * np.exp(-at / .3))
    add(y, sweep(.4, 180, 64, .03, .09) + modes(.4, [(243, .7, .07), (420, .6, .06), (866, .4, .04)]) + .6 * nz(.4, 250, 2300, .02), .34 + .07 * i, 1.0)
    return drive(y, 1.8)
takes('powerdown', 2, powerdown)
def vanish():
    d = .95; y = norm(shaped(d, lambda f, t: hump(f, 420 + 2600 * t, .5) * bell(t, .30, .16, .22)))
    return y + .4 * modes(d, [(988, .5, .24), (1481, .4, .28), (2217, .24, .2)], .08) + .5 * sweep(d, 190, 70, .06, .12)
put('vanish', vanish())
def meow(i):
    d = [.62, .48, .74, .36][i]; p = [560, 680, 500, 760][i]; q = d
    f0 = lambda t: glide(t / q, (0, p * .82), (.18, p * 1.10), (.42, p * 1.18), (.75, p * .96), (1, p * .72))
    def form(t):
        u = t / q; a = glide(u, (0, 380), (.14, 520), (.42, 1240), (.72, 1000), (1, 520)); b = glide(u, (0, 1500), (.14, 3000), (.42, 2250), (.72, 1650), (1, 1050))
        return [(a, 150, 1), (b, 260, .62), (np.full_like(t, 4300), 520, .22)]
    y = voice(d, f0, form, .16, .035, 1.0, 11000); return y * glide(T(d) / q, (0, 0), (.07, .30), (.20, .8), (.45, 1), (.78, .55), (1, 0))
takes('meow', 4, meow)
def bark(i):    # the iron Kangal: chest first, then a snap of plate
    d = .30; y = voice(d, lambda t: glide(t, (0, 150), (.04, 235 - 30 * i), (d, 118)), lambda t: [(glide(t, (0, 420), (.05, 860), (d, 480)), 170, 1), (np.full_like(t, 1500.), 300, .5)], 1.7, .16, .8, 5600) * glide(T(d), (0, 0), (.012, 1), (.14, .7), (d, 0))
    return drive(y + .6 * sweep(d, 190, 80, .03, .06) + .3 * modes(d, [(1330, .6, .02), (2210, .4, .015)]), 2.2)
takes('bark', 2, bark)
def growl():
    d = .85; t = T(d); y = voice(d, lambda t: glide(t, (0, 62), (.5, 88), (d, 66)), lambda t: [(np.full_like(t, 430.), 160, 1), (np.full_like(t, 1080.), 260, .4)], 1.8, .14, .85, 3800)
    return drive(y * bell(t, .45, .24, .16) * (.7 + .3 * np.sin(TAU * 27 * t)), 1.9)
put('growl', growl())
def brake():    # dry shoes on a wet rail, two notes that never agree
    e = 1.0; return sum(a * ring(white(e), f, 7) for f, a in [(1710, 1), (1764, .8), (2640, .6), (3480, .34), (5210, .16)]) + .25 * nz(e, 300, 2400, 9)
put('brake', loop(lambda d: brake() * np.minimum(1, np.minimum(t2(1.0) / .15, (1.0 - t2(1.0)) / .15)) ** .5, .85), looped=True)
put('hiss', norm(shaped(.48, lambda f, t: (hump(f, 4200, .5) + .5 * hump(f, 1900, .3)) * bell(t, .07, .03, .15))))
def gull(i):
    d = [1.12, .86][i]; y = np.zeros(int(d * SR)); at = 0
    for k in range([4, 2][i]):
        L = [.23, .34][i]; p = [1180, 1010][i] * (1 - .04 * k)
        add(y, voice(L, lambda t: glide(t / L, (0, p * .74), (.22, p * 1.28), (.5, p * 1.16), (1, p * .70)), lambda t: [(np.full_like(t, 1900.), 520, 1), (np.full_like(t, 3400.), 620, .5)], .85, .05, .7, 9500) * glide(T(L) / L, (0, 0), (.12, 1), (.55, .8), (1, 0)), at, 1 - .16 * k); at += L + .045
    return y
takes('gull', 2, gull)
def horn():     # Sehir Hatlari ferry: two bells of one steam whistle, breath before pitch
    d = 2.3; t = T(d); y = 0
    for f, g in [(146.8, 1), (185.6, .72), (220.9, .4)]:
        ph = TAU * np.cumsum(f * (1 - .055 * np.exp(-t / .07)) * (1 + .0014 * np.sin(TAU * 5.3 * t))) / SR
        y = y + g * sum(np.sin(k * ph + .3 * k) / k ** 1.25 for k in range(1, 13))
    y = norm(y) + .5 * norm(band(white(d), 240, 1700, 2))* (.12 + .5 * np.exp(-t / .09))
    return room(y * glide(t, (0, 0), (.09, .9), (.2, 1), (1.62, .95), (1.82, .12), (d, 0)), .45, .35, 1400)
put('horn', horn(), .2)
put('trambell', modes(.95, [(1046, .7, .30), (1052, .4, .34), (2093, 1, .24), (2817, .6, .18), (4350, .42, .11), (6100, .2, .06)], .0006) + .5 * nz(.95, 1800, 7000, .006) + .3 * sweep(.95, 300, 180, .02, .03), .1)
def simit():    # tongs, tray, paper
    d = .62; y = np.zeros(int(d * SR))
    for at, f in [(.01, 1700), (.085, 1930)]: add(y, modes(.12, [(f, 1, .02), (f * 1.62, .7, .016), (f * 2.8, .3, .01)]) + .4 * nz(.12, 1500, 6000, .004), at, .6)
    for k in range(9): add(y, nz(.05, 1400, 6200, .007, .002), .20 + rng.uniform(0, .26), rng.uniform(.2, .6))
    return add(y, modes(.15, [(240, 1, .03), (392, .7, .024)]) + .5 * nz(.15, 300, 1600, .01), .50, .8)
put('simit', simit())
def drip(i):
    d = .28; t = T(d); f = [690, 910, 520][i]; y = np.sin(TAU * np.cumsum(f * (1 + 3.4 * np.minimum(t, .05))) / SR) * exp(t, .026, .002)
    return add(y + .16 * nz(d, 1400, 6000, .004), .4 * np.sin(TAU * np.cumsum(f * 1.4 * (1 + 4 * T(.1))) / SR) * exp(T(.1), .015, .002), .058)
takes('drip', 3, drip)
def splash():
    d = .8; y = 1.2 * norm(shaped(d, lambda f, t: hump(f, 1700 * np.exp(-t * 2) + 350, .85) * (bell(t, .03, .012, .09) + .45 * bell(t, .22, .06, .13)))) + .7 * sweep(d, 150, 60, .04, .09)
    for _ in range(18): q = rng.uniform(380, 1500); add(y, np.sin(TAU * np.cumsum(q * (1 + 5 * T(.07))) / SR) * exp(T(.07), .016, .003), rng.uniform(.05, .6), rng.uniform(.08, .26))
    return drive(y, 1.4)
put('splash', splash())

# --- ceremony and weather: mehter drums, gong, tokens, flood, thunder ---------
def drum(d, f, dec, skin, stick): # one struck head: pitch falls as the skin relaxes
    y = 1.2 * sweep(d, f * 1.5, f, .03, dec) + .5 * sweep(d, f * 2.6, f * 1.6, .025, dec * .5) + skin * nz(d, 160, 900, .03) + stick * nz(d, 900, 4200, .006)
    return drive(y, 1.9)
put('kos', room(drum(.95, 58, .24, .6, .2), .35, .3, 1200)); put('davul', drum(.42, 104, .10, .8, .4)); put('nakkare', drum(.17, 262, .035, .5, .8))
put('gong', drive(modes(1.7, [(f, a, q) for f, a, q in [(131, 1, .62), (196.5, .7, .7), (278, .8, .58), (391, .6, .5), (557, .5, .4), (803, .36, .3), (1210, .22, .2), (1890, .12, .12)]], .002, .003) + .8 * sweep(1.7, 180, 70, .04, .12) + .3 * nz(1.7, 300, 1800, .02), 1.5), .2)
def coins():
    d = .9; y = np.zeros(int(d * SR))
    for at in np.sort(rng.beta(1.2, 2.6, 34) * (d - .12)): f = rng.uniform(2100, 5200); add(y, modes(.12, [(f, 1, .028), (f * 1.47, .6, .02), (f * 2.2, .3, .012)]) + .4 * nz(.12, 1500, 6000, .003), at, rng.uniform(.25, 1))
    return drive(y, 1.4)
put('coins', coins())
def surge():
    d = 1.9; y = norm(shaped(d, lambda f, t: (hump(f, 420 + 700 * bell(t, .5, .25, .5), .95) + .3 * hump(f, 2600, .7)) * bell(t, .5, .2, .55))) + .5 * norm(band(white(d), 40, 180, 2)) * bell(T(d), .45, .2, .5)
    for _ in range(26): q = rng.uniform(260, 1100); add(y, np.sin(TAU * np.cumsum(q * (1 + 4 * T(.08))) / SR) * exp(T(.08), .02, .004), rng.uniform(.3, 1.6), rng.uniform(.05, .2))
    return drive(y, 1.8)
put('surge', surge(), .3)
def thunder():
    d = 2.4; t = T(d); y = np.zeros(int(d * SR))
    for at, g in [(0, 1), (.11, .7), (.27, .9), (.55, .5), (.9, .45), (1.3, .25)]: add(y, nz(1.1, 34, rng.uniform(260, 620), .22, .02), at, g)
    return drive(y + .5 * nz(d, 500, 2600, .06, .004), 1.6)
put('thunder', thunder(), .5)

# --- the six masters --------------------------------------------------------------------
def m_collector(d=1.25):   # night watch: bell, coins, a dry laugh of ratchets
    y = modes(d, [(392, .8, .45), (396, .5, .5), (781, .7, .34), (1178, .5, .26), (1995, .3, .16)]) + sweep(d, 170, 66, .05, .16)
    for at in .12 + np.cumsum(rng.exponential(.045, 15)):
        if at < d - .12: f = rng.uniform(2300, 4600); add(y, modes(.12, [(f, 1, .035), (f * 1.48, .6, .025)]), at, .28)
    return add(y, grunt(1, .72, .7), .22, 1.0)
def m_ferryman(d=1.4):     # boiler, hull and a horn blown under water
    t = T(d); ph = TAU * np.cumsum(glide(t, (0, 62), (.2, 74), (d, 49))) / SR; y = sum(np.sin(k * ph) / k ** .75 for k in range(1, 15)) * glide(t, (0, 0), (.06, 1), (.8, .7), (d, 0)) * (1 + .3 * np.sin(TAU * 21 * t))
    return drive(norm(y) + .6 * norm(shaped(d, lambda f, s: hump(f, 620, .8) * bell(s, .3, .15, .4))) + .8 * sweep(d, 120, 40, .06, .2), 2.4)
def m_janissary(d=1.35):   # kos drum, then the brass of a mehter line
    y = 1.4 * sweep(d, 138, 60, .04, .20) + .6 * nz(d, 140, 900, .035); add(y, 1.1 * sweep(.5, 150, 66, .04, .15) + .5 * nz(.5, 140, 900, .03), .20); t = T(.95)
    p = TAU * np.cumsum(glide(t, (0, 218), (.05, 233), (.42, 233), (.46, 311), (.95, 305))) / SR; b = sum(np.sin(k * p) / k ** .55 * np.exp(-(k * 250 / 2600) ** 2) for k in range(1, 18))
    return add(y, norm(b) * glide(t, (0, 0), (.04, .8), (.41, .7), (.46, 1), (.7, .8), (.95, 0)), .38, .9)
def m_crane(d=1.15):       # a real crane's bugle, broken into a rattle
    r = 27; y = voice(d, lambda t: glide(t, (0, 520), (.08, 760), (.5, 820), (d, 560)), lambda t: [(np.full_like(t, 1150.), 330, 1), (np.full_like(t, 2350.), 380, .6)], .7, .05, .6, 9000); t = T(d)
    return y * glide(t, (0, 0), (.03, 1), (.7, .8), (d, 0)) * (.45 + .55 * np.maximum(0, np.sin(TAU * r * t)) ** .6) + .5 * norm(shaped(d, lambda f, s: hump(f, 700, .7) * bell(s, .12, .05, .25)))
def m_basilisk(d=1.45):    # throat of stone, wet breath, a long hiss
    y = voice(d, lambda t: glide(t, (0, 58), (.25, 83), (d, 41)), lambda t: [(glide(t, (0, 300), (.3, 620), (d, 280)), 150, 1), (np.full_like(t, 1150.), 260, .4)], 1.9, .2, .9, 4200) * glide(T(d), (0, 0), (.09, 1), (.7, .75), (d, 0))
    return drive(y + .65 * norm(shaped(d, lambda f, t: hump(f, 3300, .6) * bell(t, .75, .3, .25))) + .6 * sweep(d, 110, 42, .08, .2), 2.2)
def m_emperor(d=1.7):      # bronze gong with a choir trapped in it
    y = modes(d, [(98, 1, .6), (147.5, .8, .7), (233, .7, .62), (311, .55, .55), (466, .4, .42), (701, .32, .32), (1103, .2, .22), (1730, .1, .14)], .004) + 1.0 * sweep(d, 130, 44, .06, .25)
    c = voice(d, lambda t: 98 + 1.2 * np.sin(TAU * 4.6 * t), lambda t: [(np.full_like(t, 430.), 110, 1), (np.full_like(t, 820.), 130, .7)], .35, .03, 1.0, 3400); return drive(norm(y) + .6 * c * glide(T(d), (0, 0), (.4, .9), (1.1, .7), (d, 0)), 1.7)
for n, f in dict(collector=m_collector, ferryman=m_ferryman, janissary=m_janissary, cranequeen=m_crane, basilisk=m_basilisk, emperor=m_emperor).items(): put('roar_' + n, room(f(), .4, .25, 2200), .15)

# --- rain by surface: seamless beds -----------------------------------------------------------
def rainbed(base, n, make): return lambda d: (lambda g: g + np.pad(circ(d, base), (0, len(g) - int(d * SR))) )(grains(d, n, make))
def circ(d, fn):
    n = int(d * SR); f = np.fft.rfftfreq(n, 1 / SR); s = np.fft.rfft(rng.standard_normal(n)); y = np.fft.irfft(s * fn(f + 1), n); return y / y.std() * .05
def dropTile(): f = rng.uniform(900, 3600); return rng.uniform(.05, .34) ** 1.4 * (modes(.03, [(f, 1, .0035), (f * 1.9, .4, .002)]) + .8 * nz(.03, 1200, 6500, .002, .0003))
def dropTin(): f = rng.choice([610, 890, 1240, 1810, 2650]) * rng.uniform(.96, 1.04); return rng.uniform(.05, .36) ** 1.5 * (modes(.08, [(f, 1, .012), (f * 1.53, .6, .009), (f * 2.7, .3, .005)]) + .5 * nz(.08, 900, 5000, .002, .0003))
def dropCloth(): return rng.uniform(.1, .5) ** 1.3 * nz(.04, 160, rng.uniform(600, 1500), .006, .001)
def dropSea():
    f = rng.uniform(700, 2600); t = T(.05); return rng.uniform(.05, .26) ** 1.3 * (np.sin(TAU * np.cumsum(f * (1 + 7 * t)) / SR) * exp(t, .009, .001) + .3 * nz(.05, 1500, 6000, .003))
put('rainTile', loop(rainbed(lambda f: hump(f, 2200, 1.1), 760, dropTile), 2.2), looped=True)
put('rainTin', loop(rainbed(lambda f: hump(f, 1500, 1.0), 420, dropTin), 2.2), looped=True)
put('rainCloth', loop(rainbed(lambda f: hump(f, 620, 1.0), 460, dropCloth), 1.8), looped=True)
put('rainSea', loop(rainbed(lambda f: hump(f, 1300, 1.4), 520, dropSea), 2.2), looped=True)

# --- the older sword takes, kept because their timing follows the hand ----------------------------
old = np.load(root / 'tests/foley-draw.npz')
for k in old.files: put(k, old[k], .004)

def level(x):
    """Gain that brings the loudest tenth of a second to the same perceived level."""
    f = np.fft.rfftfreq(len(x), 1 / SR); w = (f / (f + 38)) ** 2 * (1 + .58 * (f / 1700) ** 2 / (1 + (f / 1700) ** 2))
    k = np.fft.irfft(np.fft.rfft(x) * w, len(x)); e = np.convolve(k ** 2, np.ones(4410) / 4410)[:max(len(k), 4410)].max()
    return round(float(min(2.2, .2 / np.sqrt(e + 1e-9))), 3)
def assemble():
    GAP = int(.045 * SR); PAD = int(.03 * SR); t = np.arange(132) / SR; parts = [np.zeros(1761), .95 * np.sin(TAU * 1000 * t) * np.linspace(1, 0, 132) ** .5, np.zeros(int(.12 * SR))]; at = sum(map(len, parts)); cuts = {}
    for k, (x, looped) in bank.items():
        if looped: parts += [x[-PAD:], x, x[:PAD]]; cuts[k] = [at + PAD, len(x), level(x), 1]; at += len(x) + 2 * PAD
        else: parts.append(x); cuts[k] = [at, len(x), level(x)]; at += len(x)
        parts.append(np.zeros(GAP)); at += GAP
    return np.concatenate(parts), cuts
def save(path, x):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
if __name__ == '__main__':
    if '--wav' in sys.argv:
        out = pathlib.Path(sys.argv[sys.argv.index('--wav') + 1]); out.mkdir(parents=True, exist_ok=True)
        for k, (x, _) in bank.items(): save(out / (k + '.wav'), x)
    x, cuts = assemble(); print(len(cuts), 'cuts', round(len(x) / SR, 1), 's')
    if '--write' in sys.argv:
        import base64, tempfile
        with tempfile.TemporaryDirectory() as tmp:
            a, b = pathlib.Path(tmp) / 'a.wav', pathlib.Path(tmp) / 'a.mp3'; save(a, x)
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', a, '-c:a', 'libmp3lame', '-q:a', '4', '-compression_level', '0', '-map_metadata', '-1', b], check=True); data = base64.b64encode(b.read_bytes()).decode()
        p = root / 'rain/audio.js'; s = p.read_bytes().decode('utf8'); nl = '\r\n' if '\r\n' in s else '\n'
        rows = ("'+" + nl + "      '").join(data[i:i + 220] for i in range(0, len(data), 220))
        s, n = re.subn(r'const cuts=\{.*?\};', lambda m: 'const cuts=' + json.dumps(cuts, separators=(',', ':')) + ';', s, count=1, flags=re.S); assert n
        i = s.index('function foleyData(){'); j = s.index("';", i) + 2
        s = s[:i] + 'function foleyData(){' + nl + "    return '" + rows + "';" + s[j:]
        p.write_bytes(s.encode('utf8')); print('audio.js', round(p.stat().st_size / 1e6, 2), 'MB; clip', round(len(x) / SR, 2), 's')
