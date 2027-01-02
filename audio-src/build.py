"""Cuts, levels and encodes the game's sounds from openly licensed field recordings.

    EXT=/path/to/clones python3 audio-src/build.py [name ...]

EXT holds clones of the source collections listed in CREDITS.md:
    guns            github.com/buddingmonkey/FreeFirearmsSFXLibrary   (CC0)
    molen           github.com/bendyline/molen                        (CC0 recordings)
    Meta-open-sound github.com/facebookincubator/Meta-open-sound      (CC BY 4.0 Oculus Audio Pack)
    esc50           github.com/karolpiczak/ESC-50                     (only clips marked CC0)
    ss14            github.com/space-wizards/space-station-14         (only files marked CC0)
Needs numpy, scipy and ffmpeg."""
import os, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
import made

SR = 44100
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'sounds'); EXT = os.environ.get('EXT', '/home/claude/ext')
GUN = f'{EXT}/guns/Master Tracks/'; MOL = f'{EXT}/molen/content/sounds/audio/'; OCU = f'{EXT}/Meta-open-sound/corpora/oculus-audio-pack/ogg/'; ESC = f'{EXT}/esc50/audio/'; SS = f'{EXT}/ss14/Resources/Audio/Animals/'
R = np.random.default_rng(1)
cache = {}


def load(f, ch=1):
    if (f, ch) not in cache:
        r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True).stdout
        cache[f, ch] = np.frombuffer(r, np.float32).astype(float).reshape(-1, ch).T.copy()
    return cache[f, ch]


def filt(x, kind, f, o=2): return sosfilt(butter(o, f, kind, fs=SR, output='sos'), x, axis=-1)
def hp(x, f, o=2): return filt(x, 'high', f, o)
def lp(x, f, o=2): return filt(x, 'low', f, o)
def pitch(x, k):
    """k > 1 is higher and shorter, as if played faster."""
    return resample_poly(x, 1000, int(round(1000 * k)), axis=-1)


def envelope(x, w=.005):
    k = int(w * SR); m = np.abs(x).max(axis=0); n = len(m) // k; return m[:n * k].reshape(n, k).max(axis=1)


def span(x, a, b, fi=.003, fo=.03): return fades(x[:, int(a * SR):int(b * SR)], fi, fo)
def fades(x, a, b):
    x = x.copy(); i, j = max(1, int(a * SR)), max(1, min(int(b * SR), x.shape[1])); x[:, :i] *= np.linspace(0, 1, i); x[:, -j:] *= np.cos(np.linspace(0, np.pi / 2, j)) ** 2; return x


def loud(x, w=.1):
    """Loudest moment as a phone speaker would give it, in dB."""
    y = (sosfilt(butter(2, [350, 9000], 'band', fs=SR, output='sos'), x, axis=-1) ** 2).mean(axis=0); k = min(int(w * SR), len(y) - 1); c = np.cumsum(np.concatenate([[0], y])); return 10 * np.log10((c[k:] - c[:-k]).max() / k + 1e-12)


def level(x, db):
    """Bring to a loudness, rounding off peaks rather than clipping them."""
    for _ in range(6): x = np.tanh(x * 10 ** ((db - loud(x)) / 20) / .97) * .97
    return x


def mix(*parts):
    """(seconds, sound, gain) laid on one timeline."""
    n = max(int(a * SR) + p.shape[1] for a, p, g in parts); y = np.zeros((1, n))
    for a, p, g in parts: i = int(a * SR); y[:, i:i + p.shape[1]] += p * g
    return y


def unit(x, db=-14): return x * 10 ** ((db - loud(x, .04)) / 20)


# ------------------------------------------------------------------ guns: recorded from behind the shooter
TAKES = [('Model 12/K_19', .57), ('Model 12/K_21', 4.23), ('Nova/O_18', 1.48), ('Charles Daly/H_18', .7), ('Mossberg/N_29', 1.62), ('Nova/O_20', 1.14)]


def shot(i, k=1, low=40):
    f, at = TAKES[i]; x = load(GUN + f + '.wav', 2); x = x[:, int((at - .012) * SR):int((at + 2.75) * SR)]; x = hp(x, low); x = pitch(x, k) if k != 1 else x
    t = np.arange(x.shape[1]) / SR; x = x * (1 + 1.1 * np.minimum(1, t / .25))                # bring up the roll a little, a phone cannot show how far it falls
    return fades(x, .002, .9)


# ------------------------------------------------------------------ birds
DUCK = lambda: load(OCU + 'BIRDFowl_Duck_OS_01.ogg'); HONK = lambda: hp(load(SS + 'goose_honk.ogg'), 120); HEN = lambda: hp(load(OCU + 'BIRDFowl_Chicken_OS_01.ogg'), 200)


def geese(n, seed, hi=1.0, spread=1.0, voices=3):
    r = np.random.default_rng(seed); p = []; at = .02
    for i in range(n):
        v = (.9, 1.0, 1.1, .96)[r.integers(voices)] * hi * r.uniform(.98, 1.02); p.append((at, unit(fades(pitch(HONK(), v), .01, .06)), r.uniform(.45, 1))); at += r.uniform(.22, .62) * spread
    return mix(*p)


def clucks(times, k, gains):
    """Short alarm notes from a real hen, retimed."""
    x = HEN(); e = envelope(x); ons = [i * .005 for i in range(3, len(e)) if e[i] > .12 * e.max() and e[max(0, i - 24):i].max() < .10 * e.max()]; ons = [o for o in ons if o < 2.6] or [.3]
    return mix(*[(t, unit(fades(pitch(span(x, max(0, ons[j % len(ons)] - .01), ons[j % len(ons)] + .11), k * (1 + .03 * np.sin(j * 2.1))), .004, .04)), g) for j, (t, g) in enumerate(zip(times, gains))])


def wings(hz, n, k, bright, body, seed, rustle=.5, slow=.5):
    """Wingbeats laid from the sharpest snaps in a recording of cloth flapping in wind, out of real brush."""
    r = np.random.default_rng(seed); f = hp(load(OCU + 'CLOTHFlp_FlagFlapping_LOOP_01.ogg'), 70); e = envelope(f); order = np.argsort(-e); hits = []
    for i in order:
        if all(abs(i - h) > 30 for h in hits) and 12 < i < len(e) - 40: hits.append(i)
        if len(hits) == 26: break
    snaps = [fades(pitch(f[:, int((h * .005 - .022) * SR):int((h * .005 + .075) * SR)], k), .012, .05) for h in hits]
    parts = []; at = .01
    for i in range(n):
        s = snaps[r.integers(len(snaps))]; s = s * bright + lp(s, 500) * body; g = (1 - i / n) ** .8 * (min(1, .5 + i * .25)); parts.append((at, unit(s), g * r.uniform(.8, 1.1))); at += (1 / hz) * (1 + slow * i / n) * r.uniform(.95, 1.05)
    b = load(OCU + f'VEGELeaf_MovementThroughBushes_OS_0{1 + seed % 3}.ogg'); b = span(hp(b, 300), .05, .75, .01, .5); parts.append((0, unit(b), rustle)); return mix(*parts)


def crow(i):
    f, a, b = [('1', .45, 2.0), ('1', 4.45, 6.3), ('3', 7.3, 9.3), ('4', .45, 2.6)][i]; return span(hp(load(MOL + f'street/crow-america-{f}.mp3'), 300), a, b, .03, .25)


def bed(layers, sec=40):
    """Stereo field recordings crossfaded into a loop; half a second over so loop points sit inside the file."""
    y = np.zeros((2, sec * SR)); X = 3 * SR
    for f, start, db, low in layers:
        x = hp(load(f, 2), low); n = sec * SR
        while x.shape[1] < start * SR + n + X + SR: q = np.linspace(0, 1, X); j = x[:, -X:] * np.cos(q * np.pi / 2) + x[:, :X] * np.sin(q * np.pi / 2); x = np.concatenate([x[:, :-X], j, x[:, X:]], axis=1)
        x = x[:, int(start * SR):int(start * SR) + n + X]; q = np.linspace(0, np.pi / 2, X); z = x[:, :n].copy(); z[:, :X] = x[:, :X] * np.sin(q) + x[:, n:n + X] * np.cos(q)
        w = (sosfilt(butter(2, [250, 9000], 'band', fs=SR, output='sos'), z, axis=-1) ** 2).mean(); y += z * 10 ** ((db - 10 * np.log10(w + 1e-12)) / 20)
    e = np.sqrt(lp(np.maximum((y ** 2).mean(axis=0), 0)[None], .7, 1)[0].clip(1e-10)); y = y * (np.median(e) / e) ** .45; y = np.tanh(y); return np.concatenate([y, y[:, :SR // 2]], axis=1)


W = MOL + 'world/'
def step(kind, i):
    if kind == 'grass': return hp(load(OCU + f'FEETHmn_ShoeGrassWalk_OS_0{i}.ogg'), 70)
    if kind == 'dirt': return hp(load(OCU + f'FEETHmn_ShoeDirtWalk_OS_0{i}.ogg'), 70)
    if kind == 'water': return hp(load(MOL + f'footstep/water-deep-{i}.mp3'), 90)
    if kind == 'leaves': return pitch(hp(load(MOL + f'footstep/leaves-{(i - 1) % 2 + 1}.mp3'), 90), (1, 1, .88, 1.1)[i - 1])
    return span(hp(load(ESC + '4-218304-B-25.wav'), 90), *((2.08, 2.52), (2.82, 3.12), (3.50, 3.90), (4.20, 4.66))[i - 1], .01, .08)


S = {}
# level, stereo?, recipe.  Levels are loudest-moment dB; the game sets the balance from there.
for i in range(4): S[f'shot-big-{i + 1}'] = (-7, lambda i=i: shot(i))
for i in (0, 1): S[f'shot-mid-{i + 1}'] = (-8, lambda i=i: shot((1, 4)[i], 1.09, 70)); S[f'shot-small-{i + 1}'] = (-9, lambda i=i: shot((0, 5)[i], 1.24, 120))
gs = lambda f, a, b: hp(span(load(GUN + f + '.wav'), a, b, .002, .03), 90)
S['pump-1'] = (-11, lambda: gs('Model 12/K_2', .78, 1.24)); S['pump-2'] = (-11, lambda: gs('Nova/O_6', 1.03, 1.56)); S['pump-3'] = (-11, lambda: gs('Charles Daly/H_6', 1.22, 1.73))
S['lever'] = (-11, lambda: gs('Model 1894/L_10', 1.15, 1.74)); S['auto'] = (-14, lambda: gs('Nova/O_1', 1.43, 1.72))
for i, q in enumerate([('Model 12/K_3', 1.58, 1.98), ('Nova/O_3', 1.48, 1.97), ('Charles Daly/H_3', .90, 1.28)]): S[f'shell-in-{i + 1}'] = (-13, lambda q=q: gs(*q))
S['drop-in'] = (-13, lambda: mix((0, unit(gs('Model 12/K_13', .51, .87)), 1), (.31, unit(gs('Model 12/K_13', 5.43, 5.83)), .9)))
S['hinge-open'] = (-13, lambda: gs('Model 12/K_0', 1.37, 1.60)); S['hinge-close'] = (-11, lambda: gs('Model 12/K_1', .95, 1.18)); S['dry'] = (-15, lambda: gs('Model 12/K_7', 1.085, 1.18)); S['tick'] = (-20, lambda: gs('Model 12/K_11', 1.015, 1.09))
for i in (1, 2, 3): S[f'hull-{i}'] = (-18, lambda i=i: hp(load(OCU + f'BLLTShel_ShellCasingGrass_OS_0{i}.ogg'), 200))
for k, n in (('grass', 5), ('dirt', 5), ('water', 4), ('leaves', 4), ('stubble', 4)):
    for i in range(1, n + 1): S[f'step-{k}-{i}'] = (-16, lambda k=k, i=i: step(k, i))
S['thud'] = (-15, lambda: mix((0, unit(hp(load(OCU + 'FEETHmn_ShoeGrassLand_OS_01.ogg'), 50)), 1), (.02, unit(span(load(OCU + 'VEGELeaf_MovementThroughBushes_OS_02.ogg'), .1, .5, .01, .25)), .5)))
S['splash-big'] = (-13, lambda: mix((0, unit(pitch(span(hp(load(ESC + '3-164593-A-15.wav'), 80), .06, 1.5, .002, .5), .78)), 1), (.05, unit(load(MOL + 'footstep/water-deep-3.mp3')), .7))); S['splash-small'] = (-16, lambda: span(hp(load(ESC + '3-164594-A-15.wav'), 100), .05, 1.0, .002, .4))
S['quack'] = (-13, lambda: span(hp(DUCK(), 150), 0, 2.3, .003, .1)); S['quack-far'] = (-13, lambda: span(hp(DUCK(), 150), .28, 1.35, .003, .1))
S['honk'] = (-12, lambda: geese(4, 3)); S['honk-flock'] = (-13, lambda: geese(15, 5, 1, .42, 4)); S['honk-high'] = (-13, lambda: geese(12, 7, 1.42, .36, 4)); S['goose-call'] = (-12, lambda: geese(5, 9, 1.03, .9, 2))
S['cackle'] = (-12, lambda: clucks([0, .17, .33, .46, .58, .72, .85, 1.02], 1.28, [1, .95, 1, .8, .8, .7, .6, .5])); S['cluck'] = (-14, lambda: clucks([0, .2, .37, .6, .78], 1.0, [1, .8, .9, .7, .5])); S['goback'] = (-13, lambda: clucks([0, .13, .36, .49, .72, .84, .94, 1.03, 1.12], .74, [1, 1, .95, .95, .9, .8, .7, .6, .5]))
S['coo'] = (-15, lambda: span(lp(hp(load(MOL + 'ambience/birds-mourning_dove.mp3'), 250), 1500), *COO, .1, .2))
for i in range(4): S[f'crow-{i + 1}'] = (-14, lambda i=i: crow(i))
S['wings-big'] = (-13, lambda: wings(11, 19, .86, .8, .9, 33)); S['wings-grouse'] = (-13, lambda: wings(20, 34, .95, .6, 1.3, 31, .6)); S['wings-small'] = (-14, lambda: wings(18, 30, 1.25, 1, .4, 32, .6)); S['wings-duck'] = (-15, lambda: wings(9, 15, 1.0, .9, .5, 35, .1)); S['wings-dove'] = (-16, lambda: wings(12, 15, 1.35, 1, .2, 36, .1))
S['bark-1'] = (-12, lambda: load(OCU + 'ANMLDog_DogBark_OS_01.ogg')); S['bark-2'] = (-12, lambda: load(OCU + 'ANMLDog_DogBark_OS_02.ogg')); S['shake'] = (-17, lambda: wings(9.5, 11, .8, .9, .5, 34, .35, .1))
S['brush'] = (-18, lambda: span(hp(load(OCU + 'VEGELeaf_MovementThroughBushes_OS_03.ogg'), 300), .1, .9, .05, .4))
for n in ('bell-1', 'bell-2', 'bell-3', 'whistle', 'bobwhite', 'twitter', 'peep'): S[n] = (-14, lambda n=n: made.SOUNDS[n]()[None])
BEDS = {
    'dakota': [(W + 'wind-grass-0908.mp3', 1, -27, 120)],
    'timber': [(W + 'lake-global-518467.mp3', 1, -31, 120), (W + 'wind-global-123911.mp3', 2, -36, 150)],
    'pines': [(W + 'wind-conifer-670307.mp3', 1, -28, 150)],
    'northwoods': [(W + 'wind-global-574550.mp3', 2, -28, 150)],
    'sonoran': [(W + 'wind-global-858999.mp3', 1, -36, 200)],
    'saskatchewan': [(W + 'gust-global-677700.mp3', 1, -27, 120)],
    'highlands': [(W + 'gust-global-459981.mp3', 1, -27, 110), (OCU + 'WATRFlow_CreekInWoods_LOOP_01.ogg', 1, -38, 250)],
    # living layers: these hush when a gun goes off
    'life-timber': [(W + 'birds-north-america-388425.mp3', 1, -30, 400)], 'life-pines': [(W + 'birds-north-america-732187.mp3', 1, -30, 300)], 'life-northwoods': [(W + 'birds-pnw-508021.mp3', 1, -31, 400)], 'life-sonoran': [(MOL + 'ambience/birds-mourning_dove.mp3', 1, -31, 250)],
    'life-dusk': [(W + 'night-north-america-746366.mp3', 1, -31, 400)], 'life-dusk-north': [(W + 'night-north-america-455685.mp3', 1, -32, 600)],
}


def write(name, x):
    x = np.clip(x, -1, 1); ch = x.shape[0]; br = '96k' if ch == 2 else '80k'
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-c:a', 'libmp3lame', '-b:a', br, f'{OUT}/{name}.mp3'], input=x.T.astype(np.float32).tobytes(), check=True)
    print(f'{name:18s} {x.shape[1] / SR:5.2f}s {os.path.getsize(f"{OUT}/{name}.mp3") / 1000:6.1f}kB  loud {loud(x):6.1f}  peak {np.abs(x).max():.2f}', flush=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True);
    d = load(MOL + 'ambience/birds-mourning_dove.mp3'); e = np.convolve(envelope(filt(d, 'band', [350, 700]), .05), np.ones(50) / 50, 'same'); COO = (max(0, e.argmax() * .05 - 1.9), e.argmax() * .05 + 1.9)
    want = sys.argv[1:] or [*S, *('bed-' + k for k in BEDS)]
    for n in want: write(n, bed(BEDS[n[4:]]) if n.startswith('bed-') else level(S[n][1](), S[n][0]))
