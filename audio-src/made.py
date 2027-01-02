"""The few sounds still made by hand, because they are close to pure tones in life: a dog bell, a hunter's
whistle, and the whistled notes of bobwhite, woodcock and teal. Used by build.py."""
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve

SR = 44100
R = np.random.default_rng(3)
T = lambda s: np.arange(int(s * SR)) / SR
nz = lambda n: R.standard_normal(int(n))
U = lambda a, b: R.uniform(a, b)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, np.clip(f, 15, SR * .46), kind, fs=SR, output='sos'), x)


lp = lambda x, f, o=2: filt(x, 'low', f, o)
bp = lambda x, a, b, o=2: filt(x, 'band', [a, b], o)
AMP = lambda d, a=.015, r=.05: [(0, 0), (a, 1), (d - r, .75), (d, 0)]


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


def ring(fs, ds, gs, dur):
    """Struck metal or wood."""
    t = T(dur)
    return sum(g * np.sin(2 * np.pi * f * t + U(0, 6)) * np.exp(-t / d) for f, d, g in zip(fs, ds, gs))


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


def series(parts, total):
    y = np.zeros(int(total * SR))
    for at, x, g in parts:
        put(y, at, x, g)
    return y


def bobwhite():
    return space(series([(0, whistle(.13, [(0, 1500), (.13, 1640)], AMP(.13, .03, .05)), .35), (.27, whistle(.17, [(0, 1750), (.17, 1850)], AMP(.17, .03, .06)), .6), (.47, whistle(.36, [(0, 1800), (.1, 2000), (.27, 2850), (.36, 2650)], [(0, 0), (.04, .7), (.25, 1), (.36, 0)]), 1)], 1.1), 1.1, 3800, .5)


def twitter():
    parts = [(i * .047 + U(0, .01), whistle(.026, [(0, U(3600, 4300)), (.026, U(3000, 3500))], [(0, 0), (.006, 1), (.026, 0)], .15, .05), U(.5, 1) * (1 - i / 32)) for i in range(28)]
    return space(series(parts, 1.6), .5, 5000, .7)


def peep():
    return space(series([(i * .24, whistle(.1, [(0, 2450), (.03, 2750), (.1, 2600)], AMP(.1, .01, .04), .1, .05, .03), 1 - i * .15) for i in range(4)], 1.2), .7, 4500, .6)


def bell(v):
    global R
    R = np.random.default_rng(60 + v); f = U(.97, 1.04)
    return ring([1480 * f, 2310 * f, 3390 * f, 4620 * f, 6150 * f], [.20, .15, .10, .06, .03], [.6, .9, .6, .4, .25], .55) * np.minimum(1, T(.55) / .0008)


def peawhistle():
    d = lambda s: T(s)
    def one(s):
        t = d(s); tr = .55 + .45 * np.sin(2 * np.pi * 43 * t) ; return (np.sin(2 * np.pi * np.cumsum(2950 + 130 * np.sin(2 * np.pi * 43 * t)) / SR) + .35 * np.sin(2 * np.pi * 2 * np.cumsum(2950 + 130 * np.sin(2 * np.pi * 43 * t)) / SR) + .25 * bp(nz(len(t)), 2000, 7000)) * tr * np.minimum(1, t / .012) * np.minimum(1, (s - t) / .03)
    return space(series([(0, one(.15), 1), (.23, one(.32), 1)], .7), 1.0, 4200, .55)


SOUNDS = {'bell-1': lambda: bell(0), 'bell-2': lambda: bell(1), 'bell-3': lambda: bell(2), 'whistle': peawhistle, 'bobwhite': bobwhite, 'twitter': twitter, 'peep': peep}
