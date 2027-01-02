"""Makes every sound effect and region backdrop in sounds/.   python3 audio-src/sfx.py [name ...]
Everything is built from noise, sine waves and filters. No recordings are used. Needs numpy, scipy and ffmpeg."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, lfilter, fftconvolve

SR = 44100
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds')
R = np.random.default_rng(3)
T = lambda s: np.arange(int(s * SR)) / SR
nz = lambda n: R.standard_normal(int(n))
U = lambda a, b: R.uniform(a, b)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.clip(f, 15, SR * .46), kind, fs=SR, output='sos'), x)


lp = lambda x, f, o=2: filt(x, 'low', f, o)
hp = lambda x, f, o=2: filt(x, 'high', f, o)
bp = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)


def pts(t, *p):
    """Smooth curve through (time, value) points."""
    x, y = zip(*p)
    return np.interp(t, x, y)


def put(y, at, x, g=1.0):
    i = int(at * SR)
    k = min(len(x), len(y) - i)
    if k > 0:
        y[i:i + k] += x[:k] * g
    return y


def burst(dur, lo, hi, a=.001, d=.03, power=1):
    t = T(dur)
    return bp(nz(len(t)), lo, hi) * np.minimum(1, t / a) * np.exp(-t / d) ** power


def ring(fs, ds, gs, dur):
    """Struck metal or wood."""
    t = T(dur)
    return sum(g * np.sin(2 * np.pi * f * t + U(0, 6)) * np.exp(-t / d) for f, d, g in zip(fs, ds, gs))


def reson(x, f, bw):
    r = np.exp(-np.pi * bw / SR)
    return lfilter([1 - r], [1, -2 * r * np.cos(2 * np.pi * f / SR), r * r], x) * 2


def voice(dur, f0, amp, forms, tilt=1.0, rough=0, breath=.1, jit=.01, sub=.5):
    """An animal throat: harmonics of a gliding pitch through a few resonances."""
    t = T(dur)
    f = pts(t, *f0) * (1 + jit * lp(nz(len(t)), 30) * 12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.zeros_like(t)
    for k in range(1, 48):
        m = f * k < SR * .42
        if not m.any():
            break
        y += np.sin(ph * k + k * k * .3) / k ** tilt * m
    if rough:
        y *= 1 + rough * np.sin(ph * sub) + rough * .6 * lp(nz(len(t)), 160) * 4
    y = y / (np.abs(y).max() + 1e-9) + breath * nz(len(t))
    out = sum(g * reson(y, fr, bw) for fr, bw, g in forms)
    return out / (np.abs(out).max() + 1e-9) * pts(t, *amp)


def whistle(dur, f0, amp, h2=.06, breath=.03, vib=0):
    t = T(dur)
    f = pts(t, *f0) * (1 + vib * np.sin(2 * np.pi * 28 * t))
    ph = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(ph) + h2 * np.sin(2 * ph) + h2 * .5 * np.sin(3 * ph) + breath * bp(nz(len(t)), 1500, 6000)) * pts(t, *amp)


def space(x, sec=1.2, dark=2600, wet=.25, pre=.02):
    """Open-air echo: sparse at first, then a dull wash."""
    wet *= .3
    t = T(sec)
    ir = nz(len(t)) * np.exp(-t / (sec / 5))
    ir = lp(ir, dark)
    ir[:int(pre * SR)] = 0
    ir /= np.sqrt((ir ** 2).sum()) + 1e-9
    w = fftconvolve(np.concatenate([x, np.zeros(len(t))]), ir)[:len(x) + len(t)]
    w[:len(x)] += x / wet
    return w * wet


# ------------------------------------------------------------------ guns
def shot(size, seed):
    """size 1 = 12 gauge. Small bores crack more and thump less."""
    global R
    R = np.random.default_rng(seed)
    t = T(.95)
    y = nz(len(t)) * np.exp(-t / .0045) * 2.6
    y += hp(nz(len(t)), 1800) * np.exp(-t / .016) * 1.5
    y += bp(nz(len(t)), 260, 2600) * np.exp(-t / (.045 + .025 * size)) * 3.0
    y += bp(nz(len(t)), 70, 420) * np.exp(-t / (.07 + .06 * size)) * 4.2 * size
    f = 52 + (190 - 60 * size) * np.exp(-t / .035)
    y += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (.09 * size + .03)) * 2.6 * size
    y[:6] += np.array([3, 5, 4, -2, -4, -3]) * 1.2
    y = np.tanh(y * 1.15)
    y += bp(nz(len(t)), 200, 1400) * np.exp(-t / .22) * .16 * size
    return hp(y, 45) * np.minimum(1, (t[-1] - t) / .1)


def tail(kind, seed):
    """The shot rolling away across the country."""
    global R
    R = np.random.default_rng(seed)
    sec = 3.4 if kind == 'open' else 2.3
    t = T(sec)
    y = np.zeros(len(t))
    for lo, hi, d, g in ([(60, 260, .95, 1.5), (260, 700, .6, 1.0), (700, 1800, .3, .6), (1800, 4200, .13, .35)] if kind == 'open' else [(70, 260, .5, 1.1), (260, 800, .5, 1.3), (800, 2400, .34, 1.0), (2400, 5200, .16, .5)]):
        m = 1 + .7 * lp(nz(len(t)), 7) * 25
        y += bp(nz(len(t)), lo, hi) * np.exp(-t / d) * np.abs(m) * g
    for at, g, f in ([(.27, .9, 1500), (.46, .6, 1100), (.83, .55, 800), (1.35, .35, 600)] if kind == 'open' else [(.08, .8, 2600), (.15, .7, 2200), (.24, .55, 1900), (.37, .4, 1500)]):
        n = T(.5)
        put(y, at, lp(nz(len(n)), f) * np.sin(np.pi * np.minimum(.5, n / .09)) ** 2 * np.exp(-n / .13), g * 1.5)
    return hp(y * np.minimum(1, t / .03) * np.minimum(1, (sec - t) / .6), 55)


def clack(g=1, lo=1):
    fs = np.array([1260, 1980, 2870, 4120, 5930]) * lo * U(.95, 1.06)
    y = ring(fs, [.022, .018, .014, .010, .007], [.5, .8, .9, .6, .4], .16)
    put(y, 0, burst(.05, 700, 7000, .0004, .006), 1.1)
    put(y, 0, ring([230 * lo, 410 * lo], [.018, .012], [.9, .6], .1))
    return y * g


def slide(dur, a, b, g=.4):
    t = T(dur)
    y = bp(nz(len(t)), a, b) * np.sin(np.pi * np.minimum(1, t / dur)) ** .6
    return y * (1 + .6 * np.sign(np.sin(2 * np.pi * 95 * t)) * .3) * g


def pump():
    y = np.zeros(int(.5 * SR))
    put(y, .0, clack(.35, 1.3)); put(y, .01, slide(.07, 1400, 5200)); put(y, .075, clack(.8, .9))
    put(y, .17, slide(.08, 1700, 6000)); put(y, .245, clack(1.1, .8)); put(y, .257, clack(.4, 1.5))
    return y


def lever():
    y = np.zeros(int(.6 * SR))
    put(y, 0, clack(.5, 1.1)); put(y, .05, slide(.10, 900, 3800, .3)); put(y, .15, clack(.7, .8)); put(y, .31, slide(.08, 1100, 4300, .3)); put(y, .39, clack(1.05, .7)); put(y, .405, clack(.5, 1.3))
    return y


def auto():
    y = np.zeros(int(.22 * SR))
    put(y, 0, slide(.03, 1800, 6000, .3)); put(y, .035, clack(.6, 1.0)); put(y, .085, clack(.8, .85))
    return y


def shell_in():
    y = np.zeros(int(.3 * SR))
    put(y, 0, slide(.06, 1200, 4200, .35)); put(y, .06, clack(.45, 1.35)); put(y, .11, ring([3100, 4700, 6900], [.012, .01, .006], [.5, .5, .3], .06), .6); put(y, .115, burst(.03, 500, 2400, .001, .006), .5)
    return y


def drop_in():
    y = np.zeros(int(.4 * SR))
    for at, g in ((0, 1), (.13, .9)):
        put(y, at, burst(.05, 350, 1700, .001, .013), 1.1 * g); put(y, at, ring([1450, 2600, 3900], [.03, .02, .012], [.5, .4, .3], .12), .6 * g); put(y, at + .018, burst(.03, 900, 3800, .0006, .005), .7 * g)
    return y


def hinge_open():
    y = np.zeros(int(.5 * SR))
    put(y, 0, clack(.6, 1.35)); put(y, .03, slide(.11, 700, 3000, .22)); put(y, .15, clack(.5, .7)); put(y, .16, ring([2050, 3300, 5200], [.08, .05, .03], [.3, .25, .2], .3), .5)
    return y


def hinge_close():
    y = np.zeros(int(.42 * SR))
    put(y, 0, slide(.07, 600, 2600, .2)); put(y, .07, clack(1.25, .68)); put(y, .072, ring([165, 310], [.03, .02], [1, .7], .15), 1.0); put(y, .08, ring([1750, 2920], [.07, .05], [.3, .25], .25), .5)
    return y


def dry():
    y = np.zeros(int(.15 * SR)); put(y, 0, clack(.7, 1.45)); return y


def hull():
    """An empty shell landing."""
    y = np.zeros(int(.4 * SR))
    for at, g in ((0, 1), (.11, .55), (.19, .3), (.24, .16)):
        put(y, at, ring([2650 * U(.97, 1.03), 4300, 6100], [.022, .016, .010], [.5, .5, .35], .1), g); put(y, at, burst(.03, 700, 3200, .0006, .006), .8 * g)
    return y


# ------------------------------------------------------------------ on foot
def crackle(dur, n, lo, hi, dmin, dmax, shape=1.0):
    y = np.zeros(int((dur + .08) * SR))
    for _ in range(n):
        at = dur * R.beta(1.6, 2.6)
        put(y, at, burst(.03, lo * U(.8, 1.3), hi * U(.8, 1.1), .0003, U(dmin, dmax)), U(.25, 1) ** shape)
    return y


def step(kind):
    y = np.zeros(int(.42 * SR))
    n = T(.1)
    put(y, .01, np.sin(2 * np.pi * np.cumsum(70 + 60 * np.exp(-n / .02)) / SR) * np.exp(-n / .025), .5 if kind != 'water' else .15)
    if kind == 'grass':
        t = T(.26); put(y, 0, bp(nz(len(t)), 1700, 7500) * np.sin(np.pi * t / .26) ** 2 * (1 + lp(nz(len(t)), 60) * 9), .8); put(y, .02, crackle(.15, 14, 2500, 9000, .001, .004), .55)
    elif kind == 'leaves':
        put(y, 0, crackle(.24, 60, 1500, 8500, .0015, .007, 1.6), 1.1); t = T(.2); put(y, 0, bp(nz(len(t)), 1200, 6000) * np.sin(np.pi * t / .2), .3)
    elif kind == 'sand':
        put(y, 0, crackle(.17, 130, 2800, 11000, .0006, .002), .8); t = T(.16); put(y, 0, bp(nz(len(t)), 900, 4500) * np.sin(np.pi * t / .16), .4)
    elif kind == 'stubble':
        put(y, 0, crackle(.15, 18, 900, 6500, .002, .008, 1.5), 1.2); put(y, .03, crackle(.16, 60, 3000, 9000, .0008, .003), .5)
    else:
        t = T(.38); put(y, 0, bp(nz(len(t)), 350, 2600) * np.sin(np.pi * np.minimum(1, t / .38)) ** 1.3 * np.exp(-t / .2), 1.0)
        for _ in range(9):
            b = T(.07); f = U(380, 1100); put(y, U(.02, .28), np.sin(2 * np.pi * np.cumsum(f * (1 + 5 * b)) / SR) * np.exp(-b / .016) * np.minimum(1, b / .003), U(.1, .4))
    return y


def splash(big):
    d = 1.5 if big else .8
    t = T(d)
    y = bp(nz(len(t)), 250, 5200) * np.minimum(1, t / .006) * np.exp(-t / (.16 if big else .09)) * 1.5
    y += bp(nz(len(t)), 1400, 7000) * np.minimum(1, t / .05) * np.exp(-t / (.3 if big else .15)) * .55
    b = T(.25); put(y, .01, np.sin(2 * np.pi * np.cumsum(70 + 170 * np.exp(-b / .05)) / SR) * np.exp(-b / .08), 1.3 if big else .5)
    for _ in range(34 if big else 12):
        b = T(.06); f = U(420, 1900); put(y, U(.1, d * .75), np.sin(2 * np.pi * np.cumsum(f * (1 + 6 * b)) / SR) * np.exp(-b / .012), U(.06, .32))
    return y * np.minimum(1, (d - t) / .1)


def thud():
    y = np.zeros(int(.6 * SR))
    t = T(.25); put(y, 0, np.sin(2 * np.pi * np.cumsum(60 + 120 * np.exp(-t / .025)) / SR) * np.exp(-t / .05), 1.4); put(y, 0, burst(.2, 150, 900, .002, .035), 1.3)
    put(y, .01, step('grass'), .8); put(y, .14, step('grass'), .35)
    return y


# ------------------------------------------------------------------ wings
def wings(hz, n, low, lo, hi, d, sq=0, seed=1):
    """A flush: each beat is a push of air and a slap of feathers, slowing as the bird levels off."""
    global R
    R = np.random.default_rng(seed)
    y = np.zeros(int((n / hz * 1.5 + .4) * SR)); at = .005
    for i in range(n):
        k = i / n; g = (1 - k) ** .8 * U(.75, 1.1) * (min(1, .55 + i * .2))
        a = T(.13); push = bp(nz(len(a)), low * .5, low * 2.6) * np.sin(np.pi * np.minimum(1, a / (d * 2.4))) ** 2 * (a < d * 2.4)
        put(y, at, push, 2.4 * g); put(y, at, burst(.1, lo, hi, .003, d * .55), 1.2 * g); put(y, at + .42 / hz, burst(.07, lo * 1.3, hi, .003, d * .35), .6 * g)
        if sq:
            b = T(.5 / hz); put(y, at, whistle(.5 / hz, [(0, sq), (.25 / hz, sq * 1.12), (.5 / hz, sq * .97)], [(0, 0), (.2 / hz, 1), (.5 / hz, 0)], .1, .2), .22 * g)
        at += (1 / hz) * (1 + .5 * k) * U(.95, 1.05)
    return y


# ------------------------------------------------------------------ voices
def series(parts, total):
    y = np.zeros(int(total * SR))
    for at, x, g in parts:
        put(y, at, x, g)
    return y


AMP = lambda d, a=.015, r=.05: [(0, 0), (a, 1), (d - r, .75), (d, 0)]
DUCK = [(1150, 260, 1), (2250, 420, .75), (3300, 700, .3)]


def quack(n, sp=.215, top=285):
    out = []; at = .01
    for i in range(n):
        d = max(.09, .21 - i * .017); f = top * (1 - .02 * i) * U(.98, 1.02)
        out.append((at, voice(d, [(0, f * .9), (.03, f * 1.06), (d, f * .8)], AMP(d, .012, .06), DUCK, .55, .25, .12), 1 - .11 * i)); at += sp * (1 - .03 * i)
    return space(series(out, at + .3), .7, 2600, .6)


def honk(n, hi=False):
    out = []; at = .01
    for i in range(n):
        f = (560 if hi else 330) * U(.95, 1.06); d = U(.15, .19) if hi else U(.30, .36)
        F = [(1250, 300, 1), (2500, 500, .6), (3700, 800, .25)] if hi else [(820, 200, 1), (1650, 320, .7), (2700, 600, .25)]
        p = [(0, f * .9), (.03, f * 1.25), (d, f * 1.05)] if hi else [(0, f * .74), (.07, f * .84), (.095, f * 1.45), (.2, f * 1.5), (d, f * 1.15)]
        out.append((at, voice(d, p, AMP(d, .02, .08), F, .6, .18, .08), U(.75, 1))); at += U(.24, .34) if hi else U(.42, .62)
    return space(series(out, at + .4), 1.0, 2400, .5)


def cackle():
    F = [(1050, 300, 1), (2050, 420, .9), (3300, 800, .4)]; parts = [(0, voice(.13, [(0, 620), (.05, 830), (.13, 760)], AMP(.13), F, .4, .55, .3), .9), (.16, voice(.24, [(0, 900), (.06, 980), (.24, 560)], AMP(.24, .01, .1), F, .4, .6, .32), 1)]
    at = .50
    for i in range(7):
        parts.append((at, voice(.075, [(0, 700), (.03, 760), (.075, 520)], AMP(.075, .008, .03), F, .45, .5, .3), .75 * (1 - i * .09))); at += .105 if i % 2 == 0 else .15
    return space(series(parts, 1.9), .8, 2800, .6)


def bobwhite():
    return space(series([(0, whistle(.13, [(0, 1500), (.13, 1640)], AMP(.13, .03, .05)), .35), (.27, whistle(.17, [(0, 1750), (.17, 1850)], AMP(.17, .03, .06)), .6), (.47, whistle(.36, [(0, 1800), (.1, 2000), (.27, 2850), (.36, 2650)], [(0, 0), (.04, .7), (.25, 1), (.36, 0)]), 1)], 1.1), 1.1, 3800, .5)


def gambel():
    F = [(1150, 260, 1), (2200, 380, .7)]; v = lambda d, a, b, c: voice(d, [(0, a), (d * .4, b), (d, c)], AMP(d, .02, .06), F, .8, .15, .08)
    return space(series([(0, v(.11, 480, 520, 500), .55), (.15, v(.27, 560, 760, 690), 1), (.47, v(.13, 540, 560, 480), .65), (.66, v(.12, 500, 520, 440), .5)], 1.2), .8, 3200, .5)


def coo():
    n = lambda d, a, b: whistle(d, [(0, a), (d * .3, b), (d, a * .97)], [(0, 0), (.08, 1), (d - .12, .8), (d, 0)], .05, .015)
    return space(series([(0, n(.3, 400, 430), .5), (.3, n(.38, 430, 590), 1), (1.0, n(.48, 425, 440), .8), (1.75, n(.48, 420, 435), .75), (2.5, n(.5, 415, 430), .65)], 3.3), 1.2, 1800, .5)


def cluck(n=7, f=640):
    parts = []; at = 0
    for i in range(n):
        parts.append((at, voice(.065, [(0, f * 1.2), (.065, f * .7)], AMP(.065, .006, .03), [(1000, 240, 1), (1900, 380, .6)], .7, .25, .2), 1 - i * .09)); at += U(.11, .19)
    return space(series(parts, at + .3), .6, 2600, .6)


def goback():
    F = [(560, 150, 1), (1180, 240, .8), (2300, 500, .3)]; parts = []; at = 0
    for i in range(5):
        parts += [(at, voice(.10, [(0, 130), (.1, 165)], AMP(.1, .012, .03), F, .45, .5, .2), .8), (at + .13, voice(.13, [(0, 210), (.13, 150)], AMP(.13, .01, .05), F, .45, .5, .2), 1 - i * .1)]; at += .31 - i * .012
    for i in range(8):
        parts.append((at, voice(.06, [(0, 190), (.06, 140)], AMP(.06, .008, .02), F, .45, .5, .2), .7 - i * .07)); at += .085 + i * .012
    return space(series(parts, at + .3), .8, 2200, .6)


def twitter():
    parts = [(i * .047 + U(0, .01), whistle(.026, [(0, U(3600, 4300)), (.026, U(3000, 3500))], [(0, 0), (.006, 1), (.026, 0)], .15, .05), U(.5, 1) * (1 - i / 32)) for i in range(28)]
    return space(series(parts, 1.6), .5, 5000, .7)


def peep():
    return space(series([(i * .24, whistle(.1, [(0, 2450), (.03, 2750), (.1, 2600)], AMP(.1, .01, .04), .1, .05, .03), 1 - i * .15) for i in range(4)], 1.2), .7, 4500, .6)


def ducks_call():
    """Your own wooden call: a hail that settles into a feeding chuckle."""
    global R
    R = np.random.default_rng(21); out = []; at = .01
    for i, d in enumerate((.42, .30, .24, .19, .15, .12)):
        f = 300 - i * 7; out.append((at, voice(d, [(0, f * .85), (.03, f * 1.08), (d * .6, f), (d, f * .82)], AMP(d, .014, .06), [(1250, 220, 1), (2450, 360, .85), (3600, 700, .4)], .45, .2, .1), 1 - .07 * i)); at += d + .055
    return space(series(out, at + .3), .8, 2800, .7)


def goose_call():
    global R
    R = np.random.default_rng(22); return honk(3)


def bark(v):
    global R
    R = np.random.default_rng(40 + v); d = U(.13, .17); F = [(620, 160, 1), (1250, 260, .8), (2700, 600, .35)]
    b = lambda g: voice(d, [(0, 250), (.03, 480), (d * .6, 400), (d, 210)], [(0, 0), (.008, 1), (d * .5, .8), (d, 0)], F, .5, .5, .35) * g
    return space(series([(0, b(1), 1), (.27, b(.9), 1)] if v else [(0, b(1), 1)], .6), .5, 2600, .7)


def whine():
    return voice(.55, [(0, 700), (.15, 980), (.35, 900), (.55, 620)], [(0, 0), (.08, .8), (.35, 1), (.55, 0)], [(900, 200, 1), (1900, 400, .4)], 1.6, .05, .05)


def pant():
    y = np.zeros(int(2.2 * SR)); at = .02; i = 0
    while at < 2.0:
        d = .095 if i % 2 else .12; t = T(d); put(y, at, (bp(nz(len(t)), 900, 3200) if i % 2 else bp(nz(len(t)), 500, 2200)) * np.sin(np.pi * t / d) ** 1.5, .8 if i % 2 else 1); at += .125; i += 1
    return y


def shake():
    t = T(1.0); return (bp(nz(len(t)), 900, 6500) * (.5 + .5 * np.sign(np.sin(2 * np.pi * 9.5 * t)) * np.abs(np.sin(2 * np.pi * 9.5 * t)) ** .5) + .5 * bp(nz(len(t)), 120, 420) * np.sin(2 * np.pi * 9.5 * t)) * np.sin(np.pi * t / 1.0) ** .7


def bell(v):
    global R
    R = np.random.default_rng(60 + v); f = U(.97, 1.04)
    return ring([1480 * f, 2310 * f, 3390 * f, 4620 * f, 6150 * f], [.20, .15, .10, .06, .03], [.6, .9, .6, .4, .25], .55) * np.minimum(1, T(.55) / .0008)


def peawhistle():
    d = lambda s: T(s)
    def one(s):
        t = d(s); tr = .55 + .45 * np.sin(2 * np.pi * 43 * t) ; return (np.sin(2 * np.pi * np.cumsum(2950 + 130 * np.sin(2 * np.pi * 43 * t)) / SR) + .35 * np.sin(2 * np.pi * 2 * np.cumsum(2950 + 130 * np.sin(2 * np.pi * 43 * t)) / SR) + .25 * bp(nz(len(t)), 2000, 7000)) * tr * np.minimum(1, t / .012) * np.minimum(1, (s - t) / .03)
    return space(series([(0, one(.15), 1), (.23, one(.32), 1)], .7), 1.0, 4200, .55)


# ------------------------------------------------------------------ interface
def tick():
    return ring([880, 2330], [.018, .008], [1, .35], .08) * np.minimum(1, T(.08) / .0006)


def good():
    m = lambda f: ring([f, f * 3.95, f * 9.2], [.28, .07, .02], [1, .22, .06], .9) * np.minimum(1, T(.9) / .001)
    return series([(0, m(587.3), .8), (.09, m(880), 1)], 1.1)


def point():
    m = lambda f: ring([f, f * 2.01, f * 5.4], [.55, .25, .05], [1, .15, .12], 1.4) * np.minimum(1, T(1.4) / .002)
    return series([(0, m(440), .8), (.14, m(659.3), 1), (.14, m(329.6), .5)], 1.6)


def bad():
    m = lambda f: ring([f, f * 2.4], [.12, .05], [1, .3], .4) * np.minimum(1, T(.4) / .002)
    return series([(0, m(247), 1), (.14, m(185), 1)], .6)


# ------------------------------------------------------------------ region backdrops, built to loop without a seam
SEC = 26


def loopnoise(lo, hi, slope=0.0):
    n = SEC * SR; f = np.fft.rfftfreq(n, 1 / SR); m = np.exp(-(np.log(np.maximum(f, 1) / np.sqrt(lo * hi)) / (np.log(hi / lo) * .5)) ** 4)
    m *= np.maximum(f, 20.0) ** slope
    y = np.fft.irfft(m * (R.standard_normal(len(f)) + 1j * R.standard_normal(len(f))), n)
    return y / y.std()


def slow(depth, kmax, kmin=1):
    """A wandering level that comes back to where it began."""
    t = np.arange(SEC * SR) / (SEC * SR); y = sum(np.cos(2 * np.pi * (k * t + U(0, 1))) / k ** .6 for k in range(kmin, kmax))
    y /= np.abs(y).max(); return np.maximum(0, 1 + depth * y)


class Bed:
    def __init__(self, seed):
        global R
        R = np.random.default_rng(seed); self.y = np.zeros((2, SEC * SR))

    def wind(self, g, lo, hi, depth=.6, rustle=0., rlo=2500, rhi=9000):
        gust = slow(depth, 9)
        for c in range(2):
            self.y[c] += loopnoise(lo, hi, -.35) * gust * g + loopnoise(lo * 1.8, hi * 2.2, -.3) * gust ** 2 * g * .35
            if rustle:
                self.y[c] += loopnoise(rlo, rhi) * gust ** 2.2 * slow(.5, 60, 20) * rustle
        return self

    def at(self, t, x, g, pan=0., far=.5):
        """far 0 = close by, 1 = a long way off"""
        x = lp(x, 9000 * (1 - far) + 1600, 1); w = space(x, 1.6, 3000 - 1500 * far, .4 + 1.5 * far); i = int((t % SEC) * SR); idx = (i + np.arange(len(w))) % (SEC * SR); a = (pan + 1) * np.pi / 4
        w = w / (np.abs(w).max() + 1e-9) * g
        np.add.at(self.y[0], idx, w * np.cos(a)); np.add.at(self.y[1], idx, w * np.sin(a)); return self

    def done(self, level):
        y = self.y / np.sqrt((self.y ** 2).mean()) * level; return np.concatenate([y, y[:, :SR // 2]], axis=1)   # half a second over, so the loop points can sit inside the file


def crow(): return series([(i * .55, voice(.3, [(0, 430), (.08, 560), (.3, 440)], AMP(.3, .03, .1), [(1250, 260, 1), (1750, 300, .8), (2900, 600, .3)], .4, .7, .35), 1) for i in range(3)], 1.8)
def lark(): return series([(a, whistle(d, [(0, f), (d, g)], AMP(d, .02, .05), .04), v) for a, d, f, g, v in ((0, .28, 2750, 2900, .8), (.34, .30, 3500, 3200, 1), (.70, .13, 2900, 2600, .8), (.85, .13, 2500, 3100, .8), (1.0, .32, 2350, 1950, .9))], 1.5)
def feebee(): return series([(0, whistle(.42, [(0, 4050), (.42, 3900)], AMP(.42, .04, .1), .02), 1), (.5, whistle(.42, [(0, 3450), (.42, 3380)], AMP(.42, .04, .1), .02), .9)], 1.0)
def jay(): return series([(i * .42, voice(.27, [(0, 1500), (.05, 1750), (.27, 1400)], AMP(.27, .02, .08), [(2600, 500, 1), (3900, 700, .7)], .5, .6, .3), 1) for i in range(2)], .9)
def drum():
    y = np.zeros(int(1.2 * SR)); at = 0
    for i in range(20): put(y, at, ring([780, 1320, 2100], [.02, .012, .007], [1, .6, .4], .08), .5 + .5 * np.sin(np.pi * (i + 3) / 24)); at += .052 - i * .0006
    return y
def wren(): return series([(i * .135, voice(.1, [(0, 520), (.05, 610), (.1, 480)], AMP(.1, .01, .03), [(1500, 350, 1), (2500, 500, .6)], .4, .7, .4), .5 + .5 * min(1, i / 6)) for i in range(18)], 2.8)
def curlew():
    p = [(i * (.30 - i * .012), whistle(.24, [(0, 1250 + i * 60), (.2, 1900 + i * 70), (.24, 1700)], AMP(.24, .05, .07), .08), .5 + i * .06) for i in range(6)]; p += [(1.75 + i * .085, whistle(.075, [(0, 2050), (.04, 2350), (.075, 2000)], AMP(.075, .015, .03), .08), 1 - i * .035) for i in range(20)]; return series(p, 3.9)
def nuthatch(): return series([(i * .17, voice(.09, [(0, 900), (.09, 860)], AMP(.09, .015, .03), [(1900, 300, 1), (2900, 400, .6)], .6, .2, .1), 1) for i in range(5)], 1.1)
def cricket(n=14):
    return series([(i * .42 + j * .032, whistle(.02, [(0, 4650), (.02, 4600)], [(0, 0), (.006, 1), (.02, 0)], .02, .02), 1) for i in range(n) for j in range(4)], n * .42 + .3)
def lap():
    t = T(1.4); y = bp(nz(len(t)), 220, 1100) * np.sin(np.pi * t / 1.4) ** 2 * .5
    for _ in range(5): b = T(.09); f = U(260, 620); put(y, U(.2, 1.1), np.sin(2 * np.pi * np.cumsum(f * (1 + 4 * b)) / SR) * np.exp(-b / .022), U(.2, .6))
    return y


def bed(name):
    if name == 'dakota':
        b = Bed(101).wind(.05, 90, 700, .7, .016, 2200, 8500); b.at(5, crow(), .10, -.7, .9).at(14.5, lark(), .12, .5, .6).at(22, lark(), .07, -.3, .85); return b.done(.05)
    if name == 'timber':
        b = Bed(102).wind(.02, 110, 600, .5)
        for i in range(15): b.at(i * 1.75 + U(0, .6), lap(), U(.05, .12), U(-.9, .9), .25)
        b.at(4, quack(5), .09, .8, .9).at(11, drum(), .07, -.6, .8).at(17, honk(2), .05, -.9, 1).at(20, quack(3), .06, -.5, .95).at(8.5, feebee(), .05, .4, .6); return b.done(.045)
    if name == 'pines':
        b = Bed(103).wind(.055, 180, 1300, .65, .006, 3000, 8000); b.at(2, cricket(), .025, .6, .2).at(13, cricket(20), .022, -.5, .2).at(6.5, nuthatch(), .09, -.6, .6).at(16, drum(), .07, .7, .8).at(21, bobwhite(), .07, .2, .9); return b.done(.045)
    if name == 'northwoods':
        b = Bed(104).wind(.035, 140, 900, .6, .020, 2600, 9500); b.at(3, feebee(), .11, .5, .5).at(11, jay(), .09, -.7, .7).at(18, feebee(), .07, -.3, .8).at(22.5, drum(), .06, .8, .85); return b.done(.045)
    if name == 'sonoran':
        b = Bed(105).wind(.045, 120, 800, .75, .005, 3500, 9000); b.at(4, wren(), .09, -.5, .6).at(13, gambel(), .08, .7, .8).at(18.5, coo(), .09, .2, .7).at(9, cricket(16), .012, .8, .1); return b.done(.045)
    if name == 'saskatchewan':
        b = Bed(106).wind(.07, 110, 1000, .7, .008, 2800, 7500); b.at(5, honk(4), .08, .8, 1).at(8, honk(3), .06, .5, 1).at(16, honk(5, True), .06, -.7, 1).at(21, crow(), .05, -.4, .95); return b.done(.05)
    b = Bed(107).wind(.09, 130, 1200, .75, .007, 2400, 7000)
    for c in range(2): b.y[c] += loopnoise(500, 2600) * slow(.25, 50, 15) * .012       # a burn running nearby
    b.at(6, curlew(), .12, -.6, .6).at(17, goback(), .07, .7, .8).at(21, curlew(), .06, .4, .9); return b.done(.05)


SOUNDS = {
    'shot-big-1': lambda: shot(1, 11), 'shot-big-2': lambda: shot(1, 12), 'shot-mid-1': lambda: shot(.72, 13), 'shot-mid-2': lambda: shot(.72, 14), 'shot-small-1': lambda: shot(.45, 15), 'shot-small-2': lambda: shot(.45, 16),
    'tail-open': lambda: tail('open', 17), 'tail-woods': lambda: tail('woods', 18),
    'pump': pump, 'lever': lever, 'auto': auto, 'shell-in': shell_in, 'drop-in': drop_in, 'hinge-open': hinge_open, 'hinge-close': hinge_close, 'dry': dry, 'hull': hull,
    **{f'step-{k}-{i}': (lambda k=k: step(k)) for k in ('grass', 'leaves', 'sand', 'stubble', 'water') for i in (1, 2, 3)},
    'splash-big': lambda: splash(True), 'splash-small': lambda: splash(False), 'thud': thud,
    'wings-small': lambda: wings(19, 30, 190, 1500, 6000, .016, 0, 31), 'wings-grouse': lambda: wings(21, 34, 120, 700, 4200, .020, 0, 32), 'wings-big': lambda: wings(11.5, 20, 130, 900, 5200, .030, 0, 33), 'wings-duck': lambda: wings(10, 15, 150, 1100, 4800, .028, 1350, 34), 'wings-dove': lambda: wings(12, 15, 260, 1800, 6000, .016, 1900, 35),
    'quack': lambda: quack(6), 'peep': peep, 'honk': lambda: honk(3), 'honk-high': lambda: honk(5, True), 'cackle': cackle, 'cluck': cluck, 'goback': goback, 'bobwhite': bobwhite, 'gambel': gambel, 'coo': coo, 'twitter': twitter,
    'duck-call': ducks_call, 'goose-call': goose_call, 'bark-1': lambda: bark(0), 'bark-2': lambda: bark(1), 'whine': whine, 'pant': pant, 'shake': shake, 'bell-1': lambda: bell(0), 'bell-2': lambda: bell(1), 'bell-3': lambda: bell(2), 'whistle': peawhistle,
    'tick': tick, 'good': good, 'point': point, 'bad': bad,
    **{f'bed-{k}': (lambda k=k: bed(k)) for k in ('dakota', 'timber', 'pines', 'northwoods', 'sonoran', 'saskatchewan', 'highlands')},
}


def write(name):
    global R
    R = np.random.default_rng(sum(map(ord, name)) * 7)
    y = np.atleast_2d(SOUNDS[name]())
    if not name.startswith('bed'):
        y = y / np.abs(y).max() * .89
        k = np.nonzero(np.abs(y[0]) > .0008)[0][-1] + 1; y = y[:, :k]; f = min(300, k); y[:, -f:] *= np.linspace(1, 0, f)
    assert np.isfinite(y).all(), name
    raw = y.T.astype(np.float32).tobytes(); ch = y.shape[0]
    rate = '96k' if ch == 2 else '80k'
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', rate, f'{OUT}/{name}.mp3'], input=raw, check=True)
    return f'{name:16s} {y.shape[1] / SR:5.2f}s {os.path.getsize(f"{OUT}/{name}.mp3") / 1000:6.1f}kB  peak {np.abs(y).max():.2f}  rms {np.sqrt((y ** 2).mean()):.3f}'


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in (sys.argv[1:] or SOUNDS):
        print(write(n), flush=True)
