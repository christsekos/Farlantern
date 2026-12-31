# The teaser's score and sound effects, synthesised from nothing.   python music.py out.wav
# Everything is placed by frame number (60 a second); 25 frames = one beat, 100 = one bar.
import sys, json, os
from functools import lru_cache
import numpy as np
from scipy.signal import butter, sosfilt, sosfiltfilt, fftconvolve, stft, istft
from scipy.ndimage import minimum_filter1d, uniform_filter1d
SR, END = 48000, 3840; N = int(END / 60 * SR); RNG = np.random.default_rng(7)
bus = {k: np.zeros((2, N + SR * 6), np.float32) for k in ('drum', 'low', 'mus', 'lead', 'fx', 'send', 'far')}
S = lambda f: int(round(f / 60 * SR)); hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda d: np.arange(int(d * SR)) / SR
def put(b, f, x, g=1.0, pan=0.0, send=0.0, far=0.0):
    a = S(f); x = np.atleast_2d(x)
    if a < 0: x = x[:, -a:]; a = 0
    if x.shape[0] == 1: q = (pan + 1) * np.pi / 4; x = np.vstack([x[0] * np.cos(q), x[0] * np.sin(q)]) * 1.2
    n = min(x.shape[1], bus[b].shape[1] - a)
    if n <= 0: return
    bus[b][:, a:a + n] += x[:, :n] * g
    if send: bus['send'][:, a:a + n] += x[:, :n] * g * send
    if far: bus['far'][:, a:a + n] += x[:, :n] * g * far
def flt(x, kind, f, o=2): return sosfilt(butter(o, np.array(f) / (SR / 2), kind, output='sos'), x)
def noise(d, seed=None): return (np.random.default_rng(seed) if seed is not None else RNG).standard_normal(int(d * SR))
def fade(x, a=0.003, r=0.01):
    n, m = max(1, int(a * SR)), max(1, int(r * SR)); x = x.copy(); x[..., :n] *= np.linspace(0, 1, n); x[..., -m:] *= np.linspace(1, 0, m); return x
def norm(x): return x / (np.abs(x).max() + 1e-9)
def paint(d, fn, seed=None, stereo=True):
    """Noise shaped freely in time and pitch: fn(f, t) gives how loud each frequency is at each moment."""
    out = []
    for c in range(2 if stereo else 1):
        f, t, Z = stft(noise(d + 0.05, None if seed is None else seed + c), SR, nperseg=1024, noverlap=768); Z = Z * fn(f[:, None] + 1, np.clip(t[None] / d, 0, 1)); out.append(istft(Z, SR, nperseg=1024, noverlap=768)[1][:int(d * SR)])
    x = np.array(out); return norm(fade(x, 0.002, 0.02))
band = lambda f, c, w: np.exp(-0.5 * (np.log2(f / c) / w) ** 2)

# ---------- instruments
@lru_cache(None)
def spic(m, acc=0):                                  # short, biting strings
    t = T(0.34); f = hz(m); x = np.zeros((2, len(t)))
    for c in range(2):
        r = np.random.default_rng(m * 7 + c)
        for d in (-9, -4, 3, 8):
            F = f * 2 ** ((d + r.uniform(-3, 3)) / 1200); H = np.arange(1, min(40, int(9000 / F)) + 1); ph = r.uniform(0, 6.28, len(H))
            for h, p in zip(H, ph): x[c] += np.sin(2 * np.pi * F * h * t + p) / h ** (0.95 if acc else 1.2) * np.exp(-t * (7 + 0.9 * h))
        x[c] += flt(noise(0.34, m + c), 'band', (1800, 6000)) * np.exp(-t / 0.012) * 0.5
    return norm(fade(x, 0.004, 0.05))
@lru_cache(None)
def brass(m, d, hard=1.0):
    t = T(d + 0.35); f = hz(m); x = np.zeros((2, len(t))); a = 0.05 / hard; e = np.clip(t / a, 0, 1) ** 1.2 * (0.72 + 0.28 * np.exp(-t / 0.25)) * np.where(t > d, np.exp(-(t - d) / 0.09), 1)
    for c in range(2):
        r = np.random.default_rng(m * 11 + c)
        for v in range(3):
            F = f * 2 ** (r.uniform(-7, 7) / 1200); vib = 1 + 0.0025 * np.sin(2 * np.pi * (4.7 + v * 0.3) * t + v) * np.clip(t - 0.25, 0, 1); ph = 2 * np.pi * np.cumsum(F * vib) / SR
            for h in range(1, min(26, int(9000 / F)) + 1): x[c] += np.sin(ph * h + r.uniform(0, 6.28)) / h ** 0.72 * e ** (1 + h * 0.22 / hard)
    x = np.tanh(norm(x) * 2.0 * hard); return norm(fade(x, 0.002, 0.05))
@lru_cache(None)
def pad(m, d, bright=1.0):
    t = T(d + 0.8); f = hz(m); x = np.zeros((2, len(t))); e = np.clip(t / 0.28, 0, 1) ** 0.8 * np.where(t > d, np.exp(-(t - d) / 0.28), 1)
    for c in range(2):
        r = np.random.default_rng(m * 13 + c)
        for v in range(5):
            F = f * 2 ** (r.uniform(-11, 11) / 1200); ph = 2 * np.pi * np.cumsum(F * (1 + 0.003 * np.sin(2 * np.pi * r.uniform(4.5, 6) * t + v))) / SR + r.uniform(0, 6)
            for h in range(1, min(18, int(6000 / F)) + 1): x[c] += np.sin(ph * h + h * r.uniform(0, 1)) / h ** (1.5 - 0.35 * bright)
    return norm(fade(x * e, 0.01, 0.1))
@lru_cache(None)
def choir(m, d):
    t = T(d + 1.0); f = hz(m); x = np.zeros((2, len(t))); e = np.clip(t / 0.18, 0, 1) * np.where(t > d, np.exp(-(t - d) / 0.35), 1)
    form = lambda q: 1.0 * band(q, 720, 0.28) + 0.65 * band(q, 1150, 0.22) + 0.35 * band(q, 2750, 0.2) + 0.2 * band(q, 3600, 0.2) + 0.12
    for c in range(2):
        r = np.random.default_rng(m * 17 + c)
        for v in range(6):
            F = f * 2 ** (r.uniform(-14, 14) / 1200); ph = 2 * np.pi * np.cumsum(F * (1 + 0.006 * np.sin(2 * np.pi * r.uniform(4.6, 5.8) * t + v * 2))) / SR + r.uniform(0, 6)
            for h in range(1, min(24, int(5500 / F)) + 1): x[c] += np.sin(ph * h + r.uniform(0, 6)) / h ** 0.8 * form(np.float64(F * h))
        x[c] += flt(noise(d + 1.0, m + c), 'band', (900, 4000)) * 0.12 * np.abs(x[c]).max()
    return norm(fade(x * e, 0.01, 0.15))
@lru_cache(None)
def glass(m, d=3.5):                                 # the lantern's voice: part piano, part bell
    t = T(d); f = hz(m); x = np.zeros((2, len(t)))
    for c in range(2):
        for i, (r, a, q) in enumerate([(1, 1, 1.5), (2.001, 0.5, 1.1), (3.01, 0.22, 0.7), (4.03, 0.16, 0.5), (5.43, 0.1, 0.35), (6.8, 0.08, 0.22), (9.1, 0.04, 0.12)]):
            if f * r < 16000: x[c] += a * np.sin(2 * np.pi * f * r * (1 + (c * 2 - 1) * 0.0006) * t + i * c) * np.exp(-t / q)
        x[c] += flt(noise(d, m + c), 'high', 3000) * np.exp(-t / 0.004) * 0.12
    return norm(fade(x, 0.002, 0.3))
@lru_cache(None)
def pluck(m):
    t = T(0.9); f = hz(m); x = sum(np.sin(2 * np.pi * f * h * t) / h ** 1.1 * np.exp(-t * (3.5 + h * 1.8)) for h in range(1, min(16, int(10000 / f)) + 1)); return norm(fade(x, 0.002, 0.1))
def drum(f0, d, drop=1.3, tau=0.02, body=0.3, click=0.5, drive=1.6, seed=1, bright=2500):
    t = T(d); F = f0 * (1 + drop * np.exp(-t / tau)); ph = 2 * np.pi * np.cumsum(F) / SR; x = np.sin(ph) * np.exp(-t / body) + 0.35 * np.sin(ph * 1.59 + 1) * np.exp(-t / (body * 0.5)) + 0.18 * np.sin(ph * 2.14) * np.exp(-t / (body * 0.35))
    x += click * flt(noise(d, seed), 'low', bright) * np.exp(-t / 0.018) * 1.6; return norm(np.tanh(norm(x) * drive)) * np.linspace(1, 0, len(t)) ** 0.3
TAIKO = [drum(f, 1.1, body=0.26, seed=i) for i, f in enumerate((62, 74, 88))]; TOM = [drum(f, 0.7, body=0.16, seed=9 + i, bright=4000) for i, f in enumerate((105, 128, 152))]
KICK = drum(46, 0.6, drop=3.2, tau=0.022, body=0.2, click=0.6, drive=2.2); BOOM = drum(33, 3.4, drop=1.8, tau=0.09, body=1.0, click=0.25, drive=1.7)
def snare(seed): t = T(0.45); return norm((flt(noise(0.45, seed), 'band', (900, 7500)) * (np.exp(-t / 0.07) + 0.25 * np.exp(-t / 0.18)) + 0.5 * np.sin(2 * np.pi * 185 * t) * np.exp(-t / 0.06)) * np.clip(t / 0.001, 0, 1))
SNARE = [snare(s) for s in range(4)]
def hat(d, seed): t = T(0.3); return norm(flt(noise(0.3, seed), 'high', 7500, 4) * np.exp(-t / d))
HAT = [hat(0.02, 1), hat(0.028, 2), hat(0.09, 3)]
def crash(d=3.2, seed=5): return paint(d, lambda f, t: np.clip(f / 3500, 0, 1) ** 1.5 * np.exp(-t * (3 + f / 5000)), seed)
CRASH = crash()
def clank(seed):
    r = np.random.default_rng(seed); t = T(1.4); x = sum(np.sin(2 * np.pi * r.uniform(280, 5200) * t + r.uniform(0, 6)) * np.exp(-t / r.uniform(0.05, 0.5)) * r.uniform(0.2, 1) for _ in range(26)); return norm(fade(np.tanh(norm(x) * 2), 0.001, 0.2))
CLANK = [clank(3), clank(8), clank(21)]
def braam(m, d=2.6):
    t = T(d); x = np.zeros((2, len(t)))
    for c in range(2):
        r = np.random.default_rng(m + c)
        for mm, g in ((m, 1), (m + 12, 0.8), (m + 19, 0.42), (m + 24, 0.4)):
            for v in range(3):
                F = hz(mm) * 2 ** (r.uniform(-12, 12) / 1200) * (1 - 0.03 * np.clip(t - 1.0, 0, 2)); ph = 2 * np.pi * np.cumsum(F * np.ones(len(t))) / SR + r.uniform(0, 6)
                for h in range(1, min(34, int(6500 / hz(mm))) + 1): x[c] += g * np.sin(ph * h) / h ** 0.7 * np.exp(-t * (0.7 + 0.13 * h)) * np.clip(t / (0.01 + 0.004 * h), 0, 1)
    return norm(fade(np.tanh(norm(x) * 3.2), 0.004, 0.3))
def riser(d, lo=300, hi=9000, seed=2, p=2.2): return paint(d, lambda f, t: band(f, lo * (hi / lo) ** t, 0.55) * t ** p + 0.25 * band(f, 2.5 * lo * (hi / lo) ** t, 0.2) * t ** p, seed)
def tone_rise(d, m0, m1):
    t = T(d); u = t / d; x = np.zeros((2, len(t)))
    for c in range(2):
        for v, o in enumerate((0, 0.12, 12.05, 7.02)): x[c] += np.sin(2 * np.pi * np.cumsum(hz(m0 + (m1 - m0) * u ** 1.6 + o + c * 0.06)) / SR + v) * (1 + 0.5 * np.sin(2 * np.pi * np.cumsum(4 + 16 * u) / SR))
    return norm(np.tanh(x)) * u ** 2
def rev(x): return x[..., ::-1]

# ---------- effects
def whoosh(d=0.5, lo=350, hi=3200, peak=0.45, seed=3, w=0.7): return paint(d, lambda f, t: band(f, lo * (hi / lo) ** np.sin(np.pi * np.clip(t, 0, 1) * 0.9), w) * np.exp(-((t - peak) / 0.2) ** 2), seed)
def light(seed, big=0):                               # a sweep of lantern light, and what it does to a shade
    d = 1.4 + big; x = paint(d, lambda f, t: band(f, 900 + 5200 * np.exp(-t * 7), 0.8) * np.exp(-t * (9 - 3 * big)) + 0.5 * band(f, 260, 0.9) * np.exp(-t * 8), seed); t = T(d); r = np.random.default_rng(seed)
    sh = sum(np.sin(2 * np.pi * hz(m) * (1 + 0.004 * k) * t) * np.exp(-t / (0.16 + 0.12 * big)) for m in (86, 93, 98, 101) for k in (-1, 1)); x += 0.16 * norm(sh)
    crack = noise(d, seed) * (r.random(len(t)) > 0.9985) * np.exp(-t * 3); x += 0.7 * flt(crack, 'band', (1200, 7000)); return norm(x)
def shade(seed, d=0.7): r = np.random.default_rng(seed); k = r.uniform(0.7, 1.4); return paint(d, lambda f, t: (band(f, k * 1900 * 2 ** (-2.2 * t), 0.08) + 0.8 * band(f, k * 2900 * 2 ** (-1.9 * t), 0.06) + 0.7 * band(f, k * 430 * 2 ** (-1.1 * t), 0.25)) * np.sin(np.pi * t ** 0.6) * (1 + 0.8 * np.sin(160 * t)), seed)
def roar(d=2.4, seed=4, k=1.0):
    t = T(d); r = np.random.default_rng(seed); w = np.cumsum(r.standard_normal(len(t))) / SR; w = flt(noise(d, seed), 'low', 18) * 14; F = 47 * k * (1 + 0.35 * np.sin(np.pi * t / d)) * (1 + 0.09 * w); ph = 2 * np.pi * np.cumsum(F) / SR; x = np.zeros((2, len(t))); e = np.sin(np.pi * np.clip(t / d, 0, 1) ** 0.55) ** 0.8
    for c in range(2):
        q = sum(np.sin(ph * h + c * h * 0.1) / h ** 0.35 * (band(np.float64(47 * h), 260, 0.7) + 0.6 * band(np.float64(47 * h), 900, 0.4) + 0.2) for h in range(1, 60)); x[c] = q
    n = paint(d, lambda f, u: band(f, 300 + 500 * np.sin(np.pi * u), 0.9), seed); return norm(np.tanh((norm(x) + 0.5 * n) * 2.5) * e * (0.75 + 0.25 * np.sin(2 * np.pi * 27 * t)))
def ship(d=1.0, seed=6, near=0.5): return norm(paint(d, lambda f, t: (band(f, 260 * 2 ** (0.8 - 1.6 * 1 / (1 + np.exp(-(t - near) * 14))), 0.8) + 0.4 * band(f, 1700 * 2 ** (0.8 - 1.6 / (1 + np.exp(-(t - near) * 14))), 0.35)) / (0.06 + (t - near) ** 2) ** 0.8, seed))
def splash(d=2.0): return paint(d, lambda f, t: np.clip(f / 500, 0, 1) * np.exp(-f / 7000) * (np.exp(-((t - 0.1) / 0.06) ** 2) + np.exp(-t * 4) * (t > 0.1) * 0.8), 12)
def wind(d, seed=1, c=500): return paint(d, lambda f, t: band(f, c * (1 + 0.5 * np.sin(9 * t + 1)), 0.8) * np.sin(np.pi * t) ** 0.6, seed)
def call(m, d=0.9, bend=5, h=6, seed=1):              # an animal's voice
    t = T(d); u = t / d; F = hz(m + bend * np.sin(np.pi * u) - 2 * u) * (1 + 0.012 * np.sin(2 * np.pi * 7 * t)); ph = 2 * np.pi * np.cumsum(F) / SR; x = sum(np.sin(ph * k) / k ** 1.1 for k in range(1, h)); return norm(fade((x + 0.25 * flt(noise(d, seed), 'band', (800, 5000))) * np.sin(np.pi * u) ** 0.7, 0.01, 0.05))
W, LT = [whoosh(0.5, seed=s, lo=300 + 60 * s, hi=2600 + 500 * (s % 3)) for s in range(5)], [light(s) for s in range(5)]; BIG = light(9, 1); SH = [shade(s) for s in range(6)]

# ---------- playing
kicks = []
def hit(f, g=1.0, sub=True, cr=0.0):
    kicks.append((f, min(1, g))); put('drum', f, TAIKO[0], 0.75 * g, 0, 0.3, 0.1); put('drum', f, KICK, 0.7 * g)
    if sub: put('low', f, BOOM, 0.62 * g)
    if cr: put('drum', f, CRASH, 0.4 * cr, 0, 0.3)
def chord(f, notes, d, inst=pad, b='mus', g=0.2, send=0.5):
    for i, m in enumerate(notes): put(b, f, inst(m, d), g / len(notes) ** 0.5, 0, send)
Dm, Bb, F_, C_, Gm, A_, D_ = [50, 57, 62, 65], [46, 53, 62, 65], [53, 57, 60, 65], [48, 55, 60, 64], [43, 55, 58, 62], [45, 57, 61, 64], [50, 57, 62, 66]
ROOT = {id(Dm): 38, id(Bb): 34, id(F_): 41, id(C_): 36, id(Gm): 31, id(A_): 33, id(D_): 38}
def bass(f, c, g=0.32, d=1.55): m = ROOT[id(c)]; put('low', f, brass(m, d, 0.8), g, 0, 0.12); t = T(d + 0.1); put('low', f, fade(np.sin(2 * np.pi * hz(m if m > 33 else m + 12) / (2 if m > 40 else 1) * t), 0.01, 0.1), g * 0.75)
PAT = [0, 2, 1, 2, 3, 2, 1, 2, 0, 2, 1, 2, 3, 2, 3, 1]
def ost(f, c, g=0.16, acc=(0, 4, 8, 12), up=12, n=16):
    for i in range(n): a = i in acc; put('mus', f + i * 6.25, spic(c[PAT[i]] + up, int(a)), g * (1.25 if a else 0.75), -0.0, 0.22); (put('mus', f + i * 6.25, spic(c[0], int(a)), g * (1.1 if a else 0.6), 0, 0.15))
def groove(f, lvl=1.0, heavy=0):
    for i in range(16):
        q = f + i * 6.25; put('drum', q, HAT[i % 2], (0.13 if i % 4 == 2 else 0.07) * lvl, 0.3 * (-1) ** i)
        if i in ((0, 3, 6, 10, 12) if not heavy else (0, 3, 6, 8, 11, 14)): put('drum', q, TAIKO[(i // 3) % 3], (0.5 if i else 0.62) * lvl, (-0.25, 0.2, 0)[i % 3], 0.3)
        if i in (0, 6, 8) or (heavy and i in (3, 11, 14)): put('drum', q, KICK, 0.55 * lvl); kicks.append((q, 0.7 * lvl))
        if i in (4, 12): put('drum', q, SNARE[i % 4], 0.42 * lvl, 0.05, 0.4)
        if heavy and i in (7, 13, 15): put('drum', q, TOM[i % 3], 0.36 * lvl, 0.4 * (-1) ** i, 0.25)
def fill(f, n=8, step=6.25, g=0.5):
    for i in range(n): put('drum', f + i * step, TOM[2 - (i * 3 // n)], g * (0.5 + 0.5 * i / n), 0.6 - 1.2 * i / n, 0.3); put('drum', f + i * step, SNARE[i % 4], g * 0.6 * (0.3 + 0.7 * i / n), 0, 0.3)
def tune(f, notes, inst=None, g=0.2, up=0):          # notes: (midi, beats)
    for m, b in notes:
        d = b * 25 / 60 * 0.96
        if inst: put('lead', f, inst(m + up, d), g, 0, 0.5)
        f += b * 25
THEME = [[(62, 1), (69, 3)], [(67, 1), (65, 3)], [(60, 1), (69, 2), (67, 1)], [(67, 3), (64, 1)]]; THEME2 = [[(62, 1), (69, 3)], [(70, 1), (69, 2), (65, 1)], [(67, 2), (70, 2)], [(69, 3), (73, 1)]]

def dark():
    # I  the dark
    t = T(8.6); dr = np.array([sum(np.sin(2 * np.pi * hz(m) * (1 + k * 0.0015 * (1 if c else -1)) * t + k + c) / (1 + i) for i, m in enumerate((26, 38, 45, 50)) for k in range(3)) for c in range(2)]); put('mus', 0, fade(norm(dr) * (0.6 + 0.4 * np.sin(2 * np.pi * t / 6.7)), 1.6, 0.1), 0.2, 0, 0.4); put('fx', 0, wind(8.4, 1, 420), 0.075, 0, 0.3)
    for b in range(4): put('low', b * 100, BOOM, 0.3 + 0.06 * b, 0, 0.2); put('drum', b * 100 + 14, TAIKO[0], 0.13 + 0.03 * b, 0, 0.8); put('drum', b * 100, TAIKO[0], 0.2 + 0.04 * b, 0, 0.8)
    for f, m in [(25, 74), (50, 81), (125, 79), (150, 77), (225, 72), (262, 81), (300, 79), (350, 74), (375, 81), (400, 86)]: put('lead', f, glass(m), 0.2, 0.15, 0.9); put('lead', f, glass(m - 12), 0.09, -0.2, 0.7)
    chord(250, [50, 57, 62], 1.5, pad, g=0.1, send=0.8); chord(350, [46, 58, 65], 1.2, pad, g=0.15, send=0.8); put('fx', 175, SH[0], 0.12, -0.4, 0.8); put('fx', 205, SH[3], 0.1, 0.5, 0.8); put('fx', 172, CLANK[1], 0.09, 0, 1)
    chord(425, [48, 55, 60, 64, 67], 1.0, choir, g=0.2, send=0.7); put('fx', 415, riser(80 / 60, 250, 9000), 0.36, 0, 0.2); put('fx', 415, tone_rise(80 / 60, 50, 74), 0.12, 0, 0.2); put('fx', 425, light(31, 1), 0.3, 0, 0.6)
    put('fx', 26, tone_rise(0.9, 74, 38)[:, ::1] * np.linspace(1, 0, int(0.9 * SR)) ** 0.7, 0.3, 0, 0.8); put('low', 58, BOOM, 0.3, 0, 0.5); put('fx', 56, CLANK[0], 0.07, 0, 1)      # the beam dies
    for i in range(11): put('drum', 425 + i * 6.25, SNARE[i % 4], 0.03 + 0.03 * i, 0, 0.4)
def drop():
    # II  the drop
    hit(500, 1.15, cr=1.1); put('low', 500, braam(26), 0.42, 0, 0.3)
    for i, c in enumerate([Dm, Bb, F_, C_, Dm, Bb, Gm, A_]):
        f = 500 + i * 100; ost(f, c, 0.17); groove(f, 0.95); bass(f, c); chord(f, [n + 12 for n in c[1:]], 1.6, pad, g=0.17)
        chord(f, c[1:], 0.55, brass, g=0.2); chord(f + 37.5, c[1:], 0.18, brass, g=0.13); chord(f + 75, c[1:], 0.3, brass, g=0.15)
        if i >= 4: chord(f, [n + 12 for n in c[1:]], 1.55, choir, g=0.2); tune(f, THEME2[i - 4], lambda m, d: brass(m, d, 1.1), 0.24); tune(f, THEME2[i - 4], pad, 0.14, 12)
        else: tune(f, THEME[i], lambda m, d: brass(m, d, 0.9), 0.2); tune(f, THEME[i], lambda m, d: glass(m), 0.1, 24)
        if i in (3, 7): fill(f + 50)
        if i in (2, 4): hit(f, 0.8, cr=0.8)
def life():
    # III  life: lighter, then it takes off
    hit(1300, 0.7, cr=0.6)
    for i, c in enumerate([F_, C_, Dm, Bb, F_, C_, Gm, A_]):
        f = 1300 + i * 100
        for k in range(16): put('mus', f + k * 6.25, pluck(c[PAT[k]] + 24 - (12 if k % 5 == 3 else 0)), 0.13, 0.5 * np.sin(k * 1.9), 0.55)
        chord(f, [n + 12 for n in c[1:]], 1.6, pad, g=0.2 + 0.01 * i); bass(f, c, 0.2 + 0.015 * i)
        groove(f, (0.32, 0.42, 0.55, 0.65, 0.75, 0.85, 1.0, 1.0)[i])
        if i >= 4: ost(f, c, 0.11 + 0.012 * i)
        if i in (2, 3): tune(f, [[(69, 1), (74, 3)], [(74, 1), (72, 2), (70, 1)]][i - 2], pad, 0.17, 12)
        if i < 2: tune(f, [[(77, 1), (81, 2), (79, 1)], [(79, 2), (76, 2)]][i], lambda m, d: glass(m), 0.15)
        if i >= 5: chord(f, [n + 12 for n in c[1:]], 1.55, choir, g=0.2)
    tune(1875, [(65, 1), (72, 3), (70, 1), (70, 2), (74, 2)], lambda m, d: brass(m, d, 1.1), 0.24); tune(1875, [(65, 1), (72, 3), (70, 1), (70, 2), (74, 2)], pad, 0.15, 12); hit(1875, 0.9, cr=0.8); fill(2050, 8)
    for k in range(7): put('drum', 1700 + k * 25, TOM[k % 3], 0.42, 0.4 * (-1) ** k, 0.3); put('drum', 1700 + k * 25, CLANK[k % 3], 0.06, 0, 0.6)
def quell():
    # IV  the dark again
    hit(2100, 1.1, cr=0.5); put('low', 2100, braam(26, 3.0), 0.55, 0, 0.4); put('low', 2200, braam(27, 1.6), 0.5, 0, 0.4); put('drum', 2200, TAIKO[0], 0.6, 0, 0.5); put('low', 2250, braam(26, 2.6), 0.4, 0, 0.4)
    for f in range(2125, 2400, 25): put('drum', f, TAIKO[0], 0.2 + 0.0008 * (f - 2125), 0, 0.5); put('drum', f + 8, TAIKO[1], 0.1, 0, 0.5)
    for k in range(48): put('mus', 2100 + k * 6.25, spic(38 + (1 if k % 8 == 5 else 0), 0), 0.05 + 0.002 * k, 0, 0.2)
    chord(2250, [62, 63, 68], 2.0, choir, g=0.13, send=0.8); put('fx', 2275, riser(2.0, 200, 8000, 14), 0.26, 0, 0.2); put('fx', 2275, tone_rise(2.0, 38, 74), 0.1)
def fight():
    # V  the fight
    hit(2400, 1.2, cr=1.1); put('low', 2400, braam(26), 0.4, 0, 0.3); prog = [Dm, Dm, Bb, C_, Dm, Bb, Gm, A_]
    for i, c in enumerate(prog):
        f = 2400 + i * 100; last = i == 7; ost(f, c, 0.2, (0, 3, 6, 9, 12)); bass(f, c, 0.36)
        if not last: groove(f, 1.05, 1)
        for q, d in ((0, 0.3), (18.75, 0.14), (37.5, 0.14), (50, 0.3), (75, 0.22)):
            if not last: chord(f + q, c[1:], d, lambda m, dd: brass(m, dd, 1.3), g=0.22); put('low', f + q, brass(c[0] - 12 if c[0] > 45 else c[0], d, 1.3), 0.2)
        if i >= 2: chord(f, [n + 12 for n in c[1:]], 1.5, choir, g=0.2 + 0.015 * i)
        if i in (1, 3): fill(f + 62.5, 6)
        if i in (2, 4): hit(f, 0.9, cr=0.9)
    tune(2600, [(74, 1), (77, 2), (74, 1), (76, 3), (72, 1)] + [(74, 1), (81, 3), (82, 1), (81, 2), (77, 1)], lambda m, d: brass(m - 12, d, 1.2), 0.26); tune(2600, [(74, 1), (77, 2), (74, 1), (76, 3), (72, 1)] + [(74, 1), (81, 3), (82, 1), (81, 2), (77, 1)], pad, 0.15, 0)
    for k in range(29): put('drum', 2900 + k * 6.25, SNARE[k % 4], 0.12 + 0.012 * k, 0, 0.3)
    tune(3000, [(79, 1), (82, 1), (86, 1.4)], pad, 0.2)
    hit(3100, 1.3, cr=1.2); put('low', 3100, braam(33, 2.6), 0.45, 0, 0.4); chord(3100, [57, 61, 64, 69, 73, 76], 1.55, choir, g=0.42); chord(3100, [57, 61, 64, 69], 1.6, brass, g=0.36); hit(3150, 0.6); fill(3162.5, 6)
def dawn():
    # VI  the light comes back
    hit(3200, 1.1, cr=1.1); ost(3200, Bb, 0.18); groove(3200, 1.0, 1); bass(3200, Bb, 0.36); chord(3200, [58, 62, 65, 70, 74], 1.6, choir, g=0.36); chord(3200, Bb[1:], 1.5, brass, g=0.3); tune(3200, [(65, 1), (70, 1), (74, 2)], pad, 0.22, 12); tune(3200, [(65, 1), (70, 1), (74, 2)], lambda m, d: brass(m, d, 1.1), 0.26)
    hit(3300, 1.0, cr=0.9); ost(3300, C_, 0.18, n=16); ost(3400, C_, 0.2, n=7); bass(3300, C_, 0.36, 2.3); chord(3300, [60, 64, 67, 72, 76], 2.3, choir, g=0.4); chord(3300, C_[1:], 2.25, brass, g=0.3); groove(3300, 1.0, 1); tune(3300, [(76, 1), (79, 4.7)], pad, 0.22)
    for k in range(23): put('drum', 3300 + k * 6.25, SNARE[k % 4], 0.05 + 0.018 * k, 0, 0.3)
def name():
    # the name
    hit(3500, 1.25, cr=0.9); put('low', 3500, BOOM, 0.5); chord(3500, [38, 50, 57, 62, 66, 69, 74], 3.0, pad, g=0.42, send=0.8); chord(3500, [62, 66, 69, 74, 78], 2.6, choir, g=0.32, send=0.8); chord(3500, [50, 57, 62, 66], 1.6, brass, g=0.3, send=0.7); put('low', 3500, brass(38, 2.2, 0.8), 0.3)
    for f, m in [(3500, 86), (3525, 93), (3575, 90), (3600, 88), (3650, 81), (3675, 90), (3700, 86)]: put('lead', f, glass(m), 0.2, 0.2, 0.9); put('lead', f, glass(m - 12), 0.12, -0.2, 0.7)
def effects():
    J = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cut.json')))['cuts']; at = {}
    for s, a, n, i in J: at.setdefault(s, (a, i))
    for k, (s, a, n, i) in enumerate(J):              # air on the cuts
        if a >= 500 and a < 3200 and n >= 50: put('fx', a - 14, W[k % 5], 0.17, 0.5 * (-1) ** k, 0.15)
        elif 1700 <= a < 1900: put('fx', a - 13, W[k % 5], 0.13, 0.6 * (-1) ** k, 0.1)
    E = lambda s, sec: at[s][0] + sec * 60 - at[s][1]
    put('fx', 500, light(41, 1), 0.4, 0, 0.5); put('fx', E('d2', 0.3), ship(1.3, 6, 0.35), 0.4, 0.1, 0.3); put('fx', 650, wind(4.1, 5, 700), 0.2, 0, 0.1); put('fx', 740, ship(2.6, 8, 0.75), 0.32, 0, 0.2); put('fx', E('d4', 0.1), ship(1.2, 9, 0.5), 0.36, -0.2, 0.2); put('fx', E('d5', 0.0), ship(1.1, 11, 0.25), 0.36, -0.2, 0.2)
    put('fx', 1052, paint(0.9, lambda f, t: band(f, 90, 0.8) * np.sin(np.pi * t)), 0.4); put('fx', 1100, glass(98), 0.07, 0.4, 0.9); put('fx', 1112, glass(103), 0.06, -0.4, 0.9); put('fx', 905, wind(0.9, 9, 1400), 0.12)
    put('fx', 1312, call(57, 0.7, 4, 9), 0.13, -0.2, 0.6); put('fx', 1465, roar(1.0, 6, 1.3), 0.16, 0.2, 0.5); put('fx', 1405, call(50, 0.9, 7, 7), 0.09, 0.2, 0.8); put('fx', 1500, splash(2.2), 0.36, 0, 0.3); put('fx', 1525, call(38, 1.5, 9, 14), 0.2, 0, 1); put('fx', 1652, call(81, 0.7, 5, 3), 0.05, -0.4, 0.9); put('fx', 1777, call(79, 0.25, 7, 4), 0.09, 0, 0.4)
    for k in range(13): put('fx', 1355 + k * 4.4, drum(70 + 9 * (k % 3), 0.22, body=0.05, seed=k), 0.13, 0.4 * (-1) ** k, 0.15)
    for k in range(15): put('fx', 1878 + k * 5 + (k % 3), drum(72 + 9 * (k % 3), 0.22, body=0.05, seed=k), 0.2, 0.2 * (-1) ** k, 0.15)
    for k in range(4): put('fx', 1955 + k * 25, whoosh(0.5, 120, 700, 0.4, 20 + k, 0.8), 0.3, 0, 0.2)
    for k in range(9): put('fx', 2104 + k * 8, SH[k % 6], 0.15 + 0.01 * k, 0.8 * np.sin(k * 2), 0.6)
    put('fx', 2196, roar(1.3, 5, 1.5), 0.36, 0, 0.5); put('fx', 2256, roar(2.4, 4, 0.8), 0.5, 0, 0.6); put('fx', 2250, paint(2.2, lambda f, t: band(f, 130, 1.0) * np.sin(np.pi * t ** 0.6) * (1 + np.sin(90 * t)), 8), 0.4)
    def swing(s, sec, k, g=0.42, big=False): f = E(s, sec); put('fx', f - 7, W[k % 5], 0.3, 0.3 * (-1) ** k); put('fx', f, BIG if big else LT[k % 5], g, 0.25 * (-1) ** k, 0.25); put('drum', f + 1, TOM[k % 3], 0.5, 0, 0.3); put('drum', f + 1, CLANK[k % 3], 0.1, 0, 0.4); put('fx', f + 3, SH[k % 6], 0.2, -0.3 * (-1) ** k, 0.4)
    for k, (s, sec) in enumerate([('f1', 0.34), ('f1', 0.82), ('f3', 0.42), ('f10', 0.51), ('f10', 0.87), ('f6', 0.45), ('f6', 0.85), ('f9', 0.22), ('f9', 0.55), ('f9', 0.86), ('f8', 0.95)]): swing(s, sec, k)
    for s, sec in (('f2', 0.42), ('f4', 0.72), ('f7', 0.62), ('f3', 0.56)): swing(s, sec, 2, 0.6, True); put('low', E(s, sec), BOOM, 0.32)
    put('fx', E('f5', 0.45), roar(0.9, 7, 0.9), 0.36, 0, 0.4); put('drum', E('f5', 1.1), TAIKO[0], 1.0, 0, 0.6); put('low', E('f5', 1.1), BOOM, 0.7); put('drum', E('f5', 1.1), CLANK[0], 0.2, 0, 0.6); put('fx', E('f7', 0.2), ship(1.0, 15, 0.5), 0.3)
    for k in range(12): put('fx', 2900 + k * 12.5, LT[k % 5] if k % 3 else SH[k % 6], 0.26, 0.5 * (-1) ** k, 0.2)
    put('fx', 3050, riser(0.8, 400, 9000, 17), 0.3); put('fx', 3100, BIG, 0.8, 0, 0.5); put('fx', 3115, light(77, 1), 0.7, 0, 0.5); put('fx', 3108, roar(1.7, 9, 0.75), 0.42, 0, 0.7)
    put('fx', 3200, wind(1.7, 21, 600), 0.1); put('fx', 3300, riser(2.38, 120, 10000, 31, 1.8), 0.5, 0, 0.1); put('fx', 3300, tone_rise(2.38, 43, 86), 0.16); put('low', 3443, BOOM, 0.75, 0, 0.6); put('fx', 3443, rev(whoosh(0.6, 200, 5000, 0.9, 33)), 0.45, 0, 0.7); put('fx', 3452, rev(CRASH)[:, -int(0.8 * SR):], 0.16)
    put('fx', 3500, light(51, 1), 0.34, 0, 0.7)

def hall(sec, damp, seed):
    n = int(sec * SR); r = np.random.default_rng(seed); t = np.arange(n) / SR; x = np.zeros((2, n))
    for lo, hi, q in ((120, 500, 1.0), (500, 2000, 0.85), (2000, 6000, 0.55), (6000, 14000, 0.3)): x += flt(r.standard_normal((2, n)), 'band', (lo, hi)) * np.exp(-6.9 * t / (sec * q * damp))
    k = int(0.018 * SR); x = np.concatenate([np.zeros((2, k)), x], 1); return x / np.sqrt((x ** 2).sum(1, keepdims=True))
def master():
    duck = np.ones(bus['mus'].shape[1])
    for f, g in kicks: a = S(f); n = int(0.24 * SR); duck[a:a + n] = np.minimum(duck[a:a + n], 1 - 0.42 * g * np.linspace(1, 0, n) ** 1.3)
    wet = fftconvolve(bus['send'], hall(2.6, 1.0, 1), axes=1)[:, :N] * 0.42 + fftconvolve(bus['far'], hall(4.5, 1.0, 2), axes=1)[:, :N] * 0.4
    B = {k: v[:, :N] for k, v in bus.items()}; d = duck[:N]
    x = np.tanh(B['drum'] * 0.85) * 0.78 + B['low'] * 0.5 * (0.35 + 0.65 * d) + (flt(B['mus'], 'high', 110) * 1.75 + flt(B['lead'], 'high', 140) * 1.9) * d + B['fx'] * 1.2 + flt(wet, 'high', 140) * (0.5 + 0.5 * d)
    hush = np.ones(N)                                 # the held breaths before each big hit
    for a, b, v in ((489, 500, 0.0), (2391, 2400, 0.0), (3090, 3100, 0.0), (3462, 3500, 0.35)): i, j = S(a), S(b); r = int(0.012 * SR); hush[i:j] = np.minimum(hush[i:j], v); hush[i - r:i] = np.linspace(1, v, r)
    x *= hush; x = flt(x, 'high', 26); x += 0.22 * flt(x, 'high', 5000, 1); g = np.ones(N); t = np.arange(N) / SR * 60
    g *= np.interp(t, [0, 500, 500.1, 1300, 1301, 1600, 1875, 2100, 2101, 2399, 2400, 3500, 3840], [0.72, 1.1, 1, 1, 1.05, 1.05, 1, 1, 1.05, 1.05, 1.0, 1.0, 1.15]); x *= g
    drive = float(os.environ.get('DRIVE', 0.9)); x = np.tanh(x / np.percentile(np.abs(x), 99.7) * drive * 0.62) / 0.98
    pk = np.abs(x).max(0); lim = 0.84; red = np.minimum(1, lim / np.maximum(pk, 1e-6)); w = int(0.004 * SR); red = uniform_filter1d(minimum_filter1d(red, 2 * w), w); x = np.clip(x * red, -lim, lim)
    x[:, -int(0.7 * SR):] *= np.linspace(1, 0, int(0.7 * SR)) ** 1.5; return x
def stem(name):
    globals()[name](); return {k: v.astype(np.float32) for k, v in bus.items()}, kicks
if __name__ == '__main__':                            # python music.py out.wav [mix]   "mix" reuses the stems already made
    import time; from scipy.io import wavfile; from multiprocessing import Pool; a = time.time(); keep = sys.argv[1] + '.npz'
    if 'mix' in sys.argv: z = np.load(keep); bus = {k: z[k] for k in bus}; kicks = [tuple(q) for q in z['kicks']]
    else:
        with Pool(8, maxtasksperchild=1) as p:
            for b, k in p.imap_unordered(stem, ['fight', 'drop', 'life', 'effects', 'dawn', 'name', 'quell', 'dark'], chunksize=1):
                kicks += k
                for q in bus: bus[q] += b[q]
        np.savez(keep, kicks=np.array(kicks), **bus)
    print('made', round(time.time() - a, 1)); x = master(); wavfile.write(sys.argv[1], SR, (x.T * 32767).astype(np.int16)); print('done', round(time.time() - a, 1))
    m = x.mean(0)
    for n, f0, f1 in (('dark', 0, 490), ('drop', 500, 1300), ('life', 1300, 1875), ('ride', 1875, 2100), ('quell', 2100, 2390), ('fight', 2400, 3090), ('dawn', 3100, 3440), ('name', 3500, 3700)):
        q = m[S(f0):S(f1)]; P = np.abs(np.fft.rfft(q)) ** 2; F = np.fft.rfftfreq(len(q), 1 / SR); tot = P.sum(); print(n.ljust(6), 'rms %.1f dB ' % (10 * np.log10((q ** 2).mean())), ' '.join('%s %.0f' % (l, 10 * np.log10(P[(F >= a0) & (F < b0)].sum() / tot)) for l, a0, b0 in (('sub', 20, 60), ('bass', 60, 200), ('low', 200, 600), ('mid', 600, 2000), ('high', 2000, 6000), ('air', 6000, 16000))))
