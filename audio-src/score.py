"""The soundtrack: five short original pieces. Plays into music/ with   python3 audio-src/compose.py
Most of them share one little phrase, up a fifth, a step past it and home again, first heard in 'First Light'."""
from player import Song

PICK = [(0, 0, 1), (.5, 2, .7), (1, 1, .8), (1.5, 3, .7), (2, 0, .9), (2.5, 2, .7), (3, 1, .8), (3.5, 2, .6)]
ROLL = [(0, 0, .9), (.5, 1, .6), (1, 2, .8), (1.5, 1, .55), (2, 3, .8), (2.5, 2, .55), (3, 1, .7), (3.5, 2, .55)]


def first_light():
    """Menu: a quiet road before dawn."""
    s = Song(82, room=(2.2, 3800), wet=.24, seed=31)
    low = [(0, 'r', 1.9), (2, '5', 1.4), (3.5, 'up', .5)]
    A = 'D | G | D | A | Bm | G | D A | D'
    tune = 'r/1 D5/.5 A5/1.5 B5/1 | A5/1.5 F#5/.5 E5/.5 D5/1.5 | r/1 D5/.5 A5/1.5 B5/.5 D6/.5 | C#6/1.5 A5/.5 E5/2 |' \
           'r/1 F#5/.5 D6/1.5 C#6/.5 B5/.5 | B5/1 A5/.5 G5/.5 B4/2 | A4/.5 D5/.5 F#5/1 E5/1.5 C#5/.5 | D5/3 r/1'
    p = s.chords(0, 'D | G | D | A'); s.pattern(p, 'guitar', PICK, 57, .5, -.2, length=1.6)
    for bar, full in ((4, 0), (20, 1)):
        p = s.chords(bar, A); s.pattern(p, 'guitar', PICK, 57, .5, -.2, length=1.6); s.low(p, low, v=.5); s.pads(p, 'strings', 57, .11 + .05 * full, .2)
        s.melody(bar, 'clarinet' if not full else 'flute', tune, .42, .15, 1.3)
        if full: s.melody(bar, 'horn', 'F#4/4 | G4/4 | A4/4 | E4/2 A4/2 | F#4/4 | D4/4 | F#4/2 E4/2 | D4/4', .2, -.3, 1.3, lead=False); s.beat(bar, 8, 'brush', '..x...x.', .14, .2)
    p = s.chords(12, 'Em7 | A | D | Bm | G | Em7 | Asus | A'.replace('Asus', 'A')); s.pattern(p, 'guitar', ROLL, 59, .46, -.2, length=1.5); s.low(p, low, v=.5); s.pads(p, 'strings', 60, .15, .2)
    s.melody(12, 'horn', 'E4/1 G4/1 B4/2 | A4/1.5 G4/.5 E4/2 | F#4/1 A4/1 D5/2 | C#5/.5 B4/1.5 F#4/2 | G4/1 B4/1 D5/2 | E5/1.5 D5/.5 B4/2 | A4/4 | r/4', .34, -.1, 1.4)
    s.chords(28, 'G | D | D'); p = s.chords(28, 'G | D'); s.pattern(p, 'guitar', PICK, 57, .42, -.2, length=1.8); s.low(p, [(0, 'r', 3.5)], v=.45)
    s.melody(28, 'flute', 'r/1 D5/.5 A5/1.5 B5/1 | A5/3 r/1', .3, .15, 1.4)
    for i, m in enumerate((38, 50, 57, 62, 66)): s.note(30 * 4 + i * .09, 'guitar', m, 4, .42, -.2)
    s.slow = (28 * 4, .03); return s


def tall_grass():
    """Walking up birds: easy going, one ear open."""
    s = Song(104, swing=.35, room=(1.3, 4200), wet=.16, seed=32)
    chop = [(.5, 'top', .6), (1, 'top', 1), (1.5, 'top', .5), (2.5, 'top', .6), (3, 'top', 1), (3.5, 'top', .5)]; two = [(0, 'r', 1), (2, '5', 1), (3.5, 'up', .5)]
    A = 'G | G | C | G | Em | C | G D | G'; B = 'C | G | Am7 | D | C | G | Am7 | D7'
    ta = 'D5/.5 E5/.5 G5/1 D5/1 B4/1 | D5/1.5 B4/.5 A4/.5 G4/1.5 | E5/.5 G5/.5 A5/1 G5/1 E5/1 | D5/3 r/1 | B4/.5 D5/.5 G5/1 F#5/.5 E5/1.5 | E5/.5 D5/.5 C5/1 E5/2 | D5/.5 B4/.5 G4/1 A4/1 F#4/1 | G4/3 r/1'
    def groove(b, n): s.beat(b, n, 'brush', '..x...x.', .24, .25); s.beat(b, n, 'kick', 'x...o...', .26, 0, .2); s.beat(b, n, 'shaker', 'oxoxoxox', .09, .4)
    p = s.chords(0, 'G | G | C | D'); s.pattern(p, 'guitar', PICK, 59, .46, -.25, length=.9); s.low(p, two, v=.5); groove(2, 2)
    for bar, voice in ((4, 'guitar'), (20, 'clarinet')):
        p = s.chords(bar, A); s.pattern(p, 'guitar', chop, 60, .3, -.35, length=.4); s.low(p, two, v=.56); groove(bar, 8); s.melody(bar, voice, ta, .72 if voice == 'guitar' else .42, .15)
    s.melody(20, 'pizz', 'G4/1 D4/1 G4/1 B4/1 | G4/1 D4/1 G4/2 | C4/1 G4/1 C5/1 G4/1 | G4/1 D4/1 G4/2 | E4/1 B4/1 G4/2 | C4/1 G4/1 E4/2 | G4/2 F#4/2 | G4/1 D4/1 G4/2', .32, .4, lead=False)
    p = s.chords(12, B); s.pattern(p, 'guitar', PICK, 59, .4, -.25, length=.9); s.low(p, two, v=.54); groove(12, 7); s.pads(p, 'strings', 62, .09)
    s.melody(12, 'flute', 'E5/1 G5/1.5 E5/.5 C5/1 | D5/1 B4/1 D5/2 | C5/1 E5/1.5 D5/.5 C5/1 | A4/3 r/1 | E5/1 G5/1.5 A5/.5 G5/1 | D5/1 G5/1 B5/2 | A5/1 G5/.5 E5/.5 C5/1 E5/1 | D5/3 r/1', .36, .1, 1.2)
    p = s.chords(28, 'C | G | D7'); s.pattern(p, 'guitar', PICK, 59, .4, -.25, length=.9); s.low(p, two, v=.5); s.melody(28, 'guitar', 'E5/.5 G5/.5 A5/1 G5/1 E5/1 | D5/.5 B4/.5 G4/1 B4/2 | A4/1 C5/1 F#4/2', .66, .15); s.chords(31, 'G')
    for i, m in enumerate((43, 50, 59, 62, 67)): s.note(31 * 4 + i * .05, 'guitar', m, 3.5, .44, -.2)
    return s


def still_water():
    """The blind: cold, slow and mostly space."""
    s = Song(64, room=(3.0, 3000), wet=.34, seed=33)
    A = 'Em | Cmaj7 | G | D | Em | Cmaj7 | Am7 | Bm7'
    arp = [(0, 0, .8), (.5, 2, .6), (1, 3, .75), (2, 1, .6), (2.5, 3, .55)]
    for bar in (0, 8):
        p = s.chords(bar, A); s.pattern(p, 'epiano', arp, 59, .46, -.15, length=2.2); s.pads(p, 'strings', 55, .15 if bar else .10, .2); s.low(p, [(0, 'r', 3.6)], v=.42)
    s.melody(4, 'vibes', 'r/2 B4/1 G5/1 | E5/3 r/1 | r/1 A4/1 C5/1 E5/1 | D5/3 r/1', .4, .3, 1.3)
    s.melody(8, 'horn', 'E4/1 B4/2 D5/1 | B4/3 r/1 | D4/1 B4/2 A4/1 | F#4/3 r/1 | E4/1 B4/2 D5/1 | E5/2 B4/2 | C5/1 A4/1 E4/2 | F#4/3 r/1', .34, -.1, 1.4)
    s.melody(8, 'celesta', 'r/3 B5/.5 E6/.5 | r/4 | r/3 D6/.5 B5/.5 | r/4 | r/3 G5/.5 B5/.5 | r/4 | r/3 C6/.5 A5/.5 | r/4', .2, .45, 1.6, lead=False)
    s.chords(16, 'Em'); s.pads(s.chords(16, 'Em'), 'strings', 55, .13)
    for i, m in enumerate((40, 52, 59, 64, 67)): s.note(64 + i * .12, 'epiano', m, 4, .36, -.1)
    return s


def dry_wash():
    """Desert: nylon string and a little dust."""
    s = Song(96, room=(1.9, 3600), wet=.22, seed=34)
    A = 'Am | Am | G | Am | F | C | Dm E7 | Am'; g = [(0, 0, 1), (.75, 2, .7), (1.5, 1, .8), (2, 3, .75), (2.75, 2, .65), (3.5, 1, .7)]; low = [(0, 'r', 1.4), (1.5, '5', .5), (2.5, 'r', 1), (3.5, 'up', .5)]
    def groove(b, n): s.beat(b, n, 'shaker', 'XooxooXoXooxooXo', .13, .35); s.beat(b, n, 'conga_lo', 'x......x........', .28, -.25); s.beat(b, n, 'conga_hi', '...x..x...x.x...', .2, -.3)
    p = s.chords(0, 'Am | Am | G | Am'); s.pattern(p, 'guitar', g, 57, .5, -.2, length=1.1); groove(2, 2)
    ta = 'A4/.5 C5/.5 E5/2 D5/.5 C5/.5 | E5/1 A4/3 | B4/.5 D5/.5 G5/2 F5/.5 D5/.5 | E5/4 | F5/.5 E5/.5 C5/1 A4/1 C5/1 | E5/1 G5/1.5 E5/.5 C5/1 | D5/1 F5/1 E5/1 G#4/1 | A4/3 r/1'
    for bar, v in ((4, 'guitar'), (20, 'flute')):
        p = s.chords(bar, A); s.pattern(p, 'guitar', g, 57, .4, -.3, length=1); s.low(p, low, v=.52); groove(bar, 8); s.melody(bar, v, ta, .74 if v == 'guitar' else .38, .15, 1.2)
        if v == 'flute': s.pads(p, 'strings', 57, .11)
    p = s.chords(12, 'F | C | G | Am | F | C | E7 | E7'); s.pattern(p, 'guitar', ROLL, 60, .42, -.25, length=1); s.low(p, low, v=.5); groove(12, 7); s.pads(p, 'strings', 60, .12)
    s.melody(12, 'vibes', 'A4/1 C5/1 F5/2 | E5/3 r/1 | D5/1 B4/1 G4/2 | A4/3 r/1 | A4/1 C5/1 F5/1 A5/1 | G5/3 r/1 | E5/1 G#5/1 B5/2 | r/4', .42, .25, 1.2)
    s.chords(28, 'Am')
    for i, m in enumerate((45, 52, 57, 60, 64)): s.note(112 + i * .1, 'guitar', m, 4, .46, -.2)
    return s


def heather_hills():
    """Moor: a pipe tune in three, with the wind up."""
    s = Song(126, beats=3, room=(2.3, 4000), wet=.26, seed=35)
    wz = [(0, 0, 1), (1, 'top', .55), (2, 'top', .5)]; low = [(0, 'r', 2.8)]
    A = 'D | D | C | G | D | D | C | D'; B = 'Bm | G | D | A | Bm | G | C | D'
    ta = 'D5/1 A5/1.5 B5/.5 | A5/1 F#5/1 D5/1 | E5/1 G5/1.5 E5/.5 | D5/1 B4/2 | D5/1 A5/1.5 B5/.5 | D6/1 A5/1 F#5/1 | E5/.5 F#5/.5 G5/1 E5/1 | D5/3'
    tb = 'D6/1.5 B5/.5 F#5/1 | G5/1 B5/2 | A5/1.5 F#5/.5 D5/1 | E5/3 | D6/1.5 B5/.5 F#5/1 | G5/1 B5/1 D6/1 | C6/1 G5/1 E5/1 | D5/3'
    p = s.chords(0, 'D | D | C | D'); s.pattern(p, 'guitar', wz, 57, .42, -.25); s.pads(p, 'strings', 50, .10)
    for bar, ch, t, v, full in ((4, A, ta, 'flute', 0), (12, A, ta, 'flute', 1), (20, B, tb, 'flute', 1), (28, A, ta, 'flute', 2)):
        p = s.chords(bar, ch); s.pattern(p, 'guitar', wz, 57, .4, -.25); s.low(p, low, v=.46); s.pads(p, 'strings', 55, .10 + .03 * full, .1); s.melody(bar, v, t, .42, .1, 1.3)
        if full: s.beat(bar, 8, 'djembe', 'x..o.o', .22, -.1)
        if full == 2: s.melody(bar, 'strings', 'F#4/3 | D4/3 | E4/3 | G4/3 | F#4/3 | A4/3 | G4/3 | F#4/3', .24, .3, 1.3, lead=False)
    p = s.chords(36, 'C | G | D'); s.pattern(p[:2], 'guitar', wz, 57, .38, -.25); s.pads(p, 'strings', 55, .14); s.melody(36, 'flute', 'E5/.5 F#5/.5 G5/1 E5/1 | D5/1 B4/2 | D5/3', .36, .1, 1.3)
    for i, m in enumerate((38, 50, 57, 62, 66)): s.note(114 + i * .1, 'guitar', m, 3, .42, -.2)
    return s


PIECES = [('first-light', 'First Light', first_light), ('tall-grass', 'Tall Grass', tall_grass), ('still-water', 'Still Water', still_water), ('dry-wash', 'Dry Wash', dry_wash), ('heather-hills', 'Heather Hills', heather_hills)]
