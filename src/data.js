/* Game data: species, guns, ammunition, dogs and regions.
   Everything you would tune to add a new region or bird lives in this file. */
'use strict';
const BH = window.BH = {};

/* ---------- Birds ----------
   len/span in metres. vital = vulnerable area in square inches, hits = pellets
   needed for a clean kill, energy = ft-lb each of those pellets must carry. */
BH.SPECIES = {
  rooster: { name: 'Ring-necked pheasant', short: 'Pheasant', pts: 100, vital: 20, hits: 4, energy: 1.5, speed: 14, climb: .75, style: 'tower', call: 'cackle',
    len: .48, r: .10, span: .84, chord: .25, neck: .15, head: .036, bill: .035, tail: .56, tailW: .05, tailShape: 'long',
    c: { back: '#a5622b', breast: '#a8421d', belly: '#6e3a1d', neck: '#1d4a44', head: '#15403c', ring: '#f1ece0', face: '#c4231c', bill: '#cfc39a', covert: '#a98258', prim: '#7b6347', under: '#b7a68a', tail: '#9a7a4c', tail2: '#3d2d1c', leg: '#8d8571' } },
  hen: { name: 'Hen pheasant', short: 'Hen', pts: -150, protected: true, vital: 18, hits: 4, energy: 1.4, speed: 13, climb: .6, style: 'tower', call: 'none',
    len: .42, r: .088, span: .76, chord: .23, neck: .12, head: .032, bill: .032, tail: .30, tailW: .045, tailShape: 'long',
    c: { back: '#9c8260', breast: '#b59a74', belly: '#bda680', neck: '#a68c68', head: '#a08762', bill: '#b8ab8a', covert: '#a58c68', prim: '#857052', under: '#c0ae90', tail: '#98805c', tail2: '#5d4b33', leg: '#8d8571' } },
  sharptail: { name: 'Sharp-tailed grouse', short: 'Sharptail', pts: 130, vital: 15, hits: 3, energy: 1.3, speed: 16, climb: .4, style: 'burst', call: 'cluck',
    len: .36, r: .088, span: .66, chord: .21, neck: .09, head: .032, bill: .022, tail: .14, tailW: .05, tailShape: 'point',
    c: { back: '#8d7552', breast: '#d6cab0', belly: '#e9e2d0', neck: '#a58e69', head: '#94795a', bill: '#4b4238', covert: '#947b57', prim: '#6b5a43', under: '#ded5c2', tail: '#d9cfba', tail2: '#7d6a4d', leg: '#c9bb9c' } },
  mallard: { name: 'Mallard', short: 'Mallard', pts: 110, vital: 22, hits: 4, energy: 2.0, speed: 17, climb: .5, style: 'decoy', call: 'quack',
    len: .44, r: .094, span: .92, chord: .20, neck: .16, head: .046, bill: .055, tail: .09, tailW: .05, tailShape: 'point',
    c: { back: '#8c867c', breast: '#5b2e1b', belly: '#c6c3bb', neck: '#12583b', head: '#0f5d3d', ring: '#f3f1ea', bill: '#d3bd3c', covert: '#8d8375', prim: '#6d6257', under: '#e4e1d8', spec: '#2c4fa8', tail: '#e6e3da', tail2: '#2a2622', leg: '#e0712a' } },
  teal: { name: 'Green-winged teal', short: 'Teal', pts: 140, vital: 12, hits: 3, energy: 1.4, speed: 20, climb: .5, style: 'decoy', call: 'peep',
    len: .30, r: .07, span: .60, chord: .14, neck: .09, head: .036, bill: .036, tail: .06, tailW: .035, tailShape: 'point',
    c: { back: '#8f8b84', breast: '#c9b08c', belly: '#dcd8cd', neck: '#7f3a1c', head: '#85401f', face: '#1f6a45', bill: '#33302d', covert: '#857b6e', prim: '#655b50', under: '#dedace', spec: '#1f8a4d', tail: '#bdb39a', tail2: '#4b443b', leg: '#77736c' } },
  bobwhite: { name: 'Bobwhite quail', short: 'Bobwhite', pts: 70, vital: 8.5, hits: 3, energy: .8, speed: 15, climb: .32, style: 'burst', call: 'bobwhite',
    len: .22, r: .062, span: .40, chord: .13, neck: .045, head: .026, bill: .014, tail: .055, tailW: .03, tailShape: 'fan',
    c: { back: '#8a5233', breast: '#b98f66', belly: '#e0d2b8', neck: '#6a3a23', head: '#5a3020', face: '#f4efe2', bill: '#38302a', covert: '#8d6141', prim: '#6f5a46', under: '#b9a78d', tail: '#83807a', tail2: '#6b6862', leg: '#a08c6c' } },
  ruffed: { name: 'Ruffed grouse', short: 'Ruffed grouse', pts: 150, vital: 14, hits: 3, energy: 1.1, speed: 16, climb: .42, style: 'twist', call: 'cluck',
    len: .34, r: .084, span: .58, chord: .20, neck: .09, head: .032, bill: .020, tail: .17, tailW: .06, tailShape: 'fan',
    c: { back: '#8b5e3c', breast: '#c6a67e', belly: '#e1d3b8', neck: '#4a3526', head: '#8c6443', bill: '#413830', covert: '#8f6846', prim: '#6e5540', under: '#c9b797', tail: '#a8663a', tail2: '#2d1f17', leg: '#b6a587' } },
  woodcock: { name: 'American woodcock', short: 'Woodcock', pts: 120, vital: 8.5, hits: 3, energy: .8, speed: 11, climb: .8, style: 'twist', call: 'twitter',
    len: .22, r: .062, span: .46, chord: .14, neck: .03, head: .032, bill: .07, tail: .045, tailW: .03, tailShape: 'fan',
    c: { back: '#7d654c', breast: '#cf9a68', belly: '#d7a675', neck: '#b88a60', head: '#8f7353', bill: '#a88668', covert: '#8b6d4e', prim: '#66533f', under: '#cf9d6c', tail: '#3a2e24', tail2: '#d9d2c2', leg: '#b58f74' } },
  gambel: { name: "Gambel's quail", short: "Gambel's quail", pts: 75, vital: 8.5, hits: 3, energy: .8, speed: 15, climb: .3, style: 'burst', call: 'gambel', plume: true,
    len: .24, r: .062, span: .40, chord: .13, neck: .05, head: .027, bill: .014, tail: .08, tailW: .03, tailShape: 'fan',
    c: { back: '#7d8288', breast: '#a3a29a', belly: '#e7dcbf', neck: '#8b8f92', head: '#8a3b1d', face: '#1c1a19', bill: '#2c2725', covert: '#7f8286', prim: '#68635d', under: '#aba599', tail: '#7f848a', tail2: '#6b6f73', leg: '#8c8578' } },
  dove: { name: 'Mourning dove', short: 'Dove', pts: 60, vital: 7.5, hits: 2, energy: .7, speed: 20, climb: .2, style: 'pass', call: 'coo',
    len: .24, r: .052, span: .48, chord: .11, neck: .05, head: .024, bill: .016, tail: .17, tailW: .03, tailShape: 'point',
    c: { back: '#9a8f80', breast: '#cdae98', belly: '#d9c4ae', neck: '#c3a68f', head: '#bda692', bill: '#3b3530', covert: '#988d7f', prim: '#6c655d', under: '#b5aaa0', tail: '#a2988b', tail2: '#f3f0ea', leg: '#b5534b' } },
  canada: { name: 'Canada goose', short: 'Canada goose', pts: 180, vital: 46, hits: 5, energy: 3.2, speed: 16, climb: .35, style: 'decoy', call: 'honk',
    len: .66, r: .145, span: 1.5, chord: .30, neck: .40, head: .05, bill: .055, tail: .14, tailW: .08, tailShape: 'fan',
    c: { back: '#7b6a57', breast: '#c9bca6', belly: '#ddd3c0', neck: '#191817', head: '#171615', face: '#f4f2ec', bill: '#161514', covert: '#7f6e5b', prim: '#4b4138', under: '#8d8173', tail: '#1c1a18', tail2: '#f0ede6', leg: '#222' } },
  snow: { name: 'Snow goose', short: 'Snow goose', pts: 160, vital: 38, hits: 4, energy: 2.8, speed: 17, climb: .35, style: 'decoy', call: 'honkhigh',
    len: .58, r: .128, span: 1.36, chord: .27, neck: .30, head: .048, bill: .05, tail: .12, tailW: .07, tailShape: 'fan',
    c: { back: '#f3f2ee', breast: '#f6f5f1', belly: '#f4f3ee', neck: '#f5f3ee', head: '#f4f1ea', bill: '#dc8a8c', covert: '#f1f0ec', prim: '#1e1d1e', under: '#eeece6', tail: '#f4f3ef', tail2: '#ebe9e3', leg: '#cf7a80' } },
  redgrouse: { name: 'Red grouse', short: 'Red grouse', pts: 130, vital: 14, hits: 3, energy: 1.1, speed: 18, climb: .22, style: 'contour', call: 'goback',
    len: .34, r: .084, span: .60, chord: .20, neck: .08, head: .034, bill: .018, tail: .10, tailW: .05, tailShape: 'fan',
    c: { back: '#6a2f1b', breast: '#7a3319', belly: '#5f2c1a', neck: '#6f2e18', head: '#78351b', face: '#d2281e', bill: '#26201d', covert: '#63301e', prim: '#3f2b22', under: '#d8d0c3', tail: '#2c211c', tail2: '#211815', leg: '#e0d9ca' } }
};

/* ---------- Guns ---------- */
BH.GUNS = [
  { id: 'pump', name: 'Marshline Pump', action: 'Pump action', blurb: 'Work the fore-end between shots. Takes anything you feed it.',
    gauges: ['10', '12', '20', '28', '410'], cap: 5, cycle: .52, reload: .52, kg: 3.3, barrels: 1, len: .71, finish: 'synthetic' },
  { id: 'auto', name: 'Ridgeback Auto', action: 'Semi-automatic', blurb: 'Fastest follow-up shot, and the gas system soaks up recoil.',
    gauges: ['10', '12', '20', '28'], cap: 5, cycle: .2, reload: .52, kg: 3.2, soft: .62, barrels: 1, len: .71, finish: 'walnut' },
  { id: 'ou', name: 'Hawthorn Over/Under', action: 'Over/under', blurb: 'Two stacked barrels, two chokes. Swings smoothly and balances well.',
    gauges: ['12', '16', '20', '28', '410'], cap: 2, cycle: .13, reload: 1.35, both: true, kg: 3.2, barrels: 2, len: .71, finish: 'engraved' },
  { id: 'sxs', name: 'Bellwether Double', action: 'Side-by-side', blurb: 'A light upland classic. Quick to the shoulder, lively recoil.',
    gauges: ['12', '16', '20', '28', '410'], cap: 2, cycle: .13, reload: 1.35, both: true, kg: 2.8, barrels: 2, side: true, len: .69, finish: 'engraved' },
  { id: 'lever', name: 'Dry Creek Lever', action: 'Lever action', blurb: 'Old-time repeater. Slow to cycle, hard to put down.',
    gauges: ['12', '20', '410'], cap: 5, cycle: .66, reload: .55, kg: 3.4, barrels: 1, len: .61, finish: 'walnut' },
  { id: 'single', name: 'Farmgate Single', action: 'Single shot', blurb: 'One barrel, one shell. Make it count for a 25% score bonus.',
    gauges: ['12', '16', '20', '28', '410'], cap: 1, cycle: .1, reload: 1.1, both: true, kg: 2.6, barrels: 1, hinge: true, len: .71, bonus: 1.25, finish: 'walnut' }
];

/* ---------- Ammunition ----------
   Hull colours follow the usual trade habit (20 gauge really is yellow). */
BH.GAUGES = {
  '10':  { name: '10 ga', bore: .775, hull: '#2b2b2d', loads: [ { n: '3½" Heavy', oz: 1.75, fps: 1260 }, { n: '3½" Magnum', oz: 2, fps: 1210 } ] },
  '12':  { name: '12 ga', bore: .729, hull: '#b3261e', loads: [ { n: '2¾" Light', oz: 1, fps: 1180 }, { n: '2¾" Field', oz: 1.25, fps: 1330 }, { n: '3" Magnum', oz: 1.5, fps: 1300 } ] },
  '16':  { name: '16 ga', bore: .662, hull: '#5b3a8e', loads: [ { n: '2¾" Light', oz: 1, fps: 1165 }, { n: '2¾" Field', oz: 1.125, fps: 1295 } ] },
  '20':  { name: '20 ga', bore: .615, hull: '#e3b21c', loads: [ { n: '2¾" Light', oz: .875, fps: 1210 }, { n: '2¾" Field', oz: 1, fps: 1220 }, { n: '3" Magnum', oz: 1.25, fps: 1185 } ] },
  '28':  { name: '28 ga', bore: .550, hull: '#2f6b46', loads: [ { n: '2¾" Field', oz: .75, fps: 1295 }, { n: '3" Magnum', oz: 1, fps: 1205 } ] },
  '410': { name: '.410 bore', bore: .410, hull: '#c8452c', loads: [ { n: '2½"', oz: .5, fps: 1200 }, { n: '3"', oz: .6875, fps: 1135 } ] }
};
BH.SHOT = {
  lead:     { name: 'Lead', rho: 11.0, fps: 1, oz: 1, tight: 0, note: 'Dense and forgiving. Not legal for waterfowl.' },
  steel:    { name: 'Steel', rho: 7.86, fps: 1.1, oz: .9, tight: 1, nontoxic: true, note: 'Light and fast. Go two sizes bigger than lead.' },
  bismuth:  { name: 'Bismuth', rho: 9.6, fps: 1.02, oz: 1, tight: 0, nontoxic: true, note: 'Nearly lead, safe over water and in old doubles.' },
  tungsten: { name: 'Tungsten', rho: 18.0, fps: .95, oz: .9, tight: 1, nontoxic: true, note: 'Tiny pellets that hit hard a long way out.' }
};
BH.SIZES = [ ['9', .08], ['8', .09], ['7½', .095], ['6', .11], ['5', .12], ['4', .13], ['2', .15], ['BB', .18] ];
BH.CHOKES = [ { id: 'cyl', name: 'Cylinder', p: .40 }, { id: 'ic', name: 'Improved', p: .50 }, { id: 'mod', name: 'Modified', p: .60 }, { id: 'full', name: 'Full', p: .70 } ];

/* ---------- Dogs ----------
   job: point = holds birds for you, flush = puts them up, retrieve = sits by you and fetches. */
BH.DOGS = {
  gsp:      { breed: 'German Shorthaired Pointer', name: 'Scout', job: 'point', nose: 15, range: 24, speed: 8.2, h: 1, coat: { base: '#d9d2c6', dark: '#4a2a1c', patch: .5, tick: .55, head: '#47281b' }, ear: 1, tail: 'dock', line: 'Tireless and versatile. Ranges wide, points hard.' },
  pointer:  { breed: 'English Pointer', name: 'Duke', job: 'point', nose: 17, range: 28, speed: 8.8, h: 1.02, coat: { base: '#f2eee6', dark: '#8a4b25', patch: .3, tick: .1, head: '#8a4b25' }, ear: 1, tail: 'whip', line: 'The best nose in the piney woods.' },
  setter:   { breed: 'English Setter', name: 'Belle', job: 'point', nose: 15, range: 20, speed: 7.4, h: 1, coat: { base: '#efebe2', dark: '#3c3b3f', patch: .18, tick: .6, head: '#4a474a' }, ear: 1.25, tail: 'feather', fluffy: .5, line: 'Careful in thick cover. Holds tight on grouse.' },
  brittany: { breed: 'Brittany', name: 'Remy', job: 'point', nose: 14, range: 17, speed: 7.6, h: .88, coat: { base: '#f3eee4', dark: '#b8642a', patch: .5, tick: .15, head: '#b8642a' }, ear: 1, tail: 'dock', fluffy: .3, line: 'Compact and close-working.' },
  vizsla:   { breed: 'Vizsla', name: 'Copper', job: 'point', nose: 14, range: 20, speed: 8.2, h: .98, coat: { base: '#a9592b', dark: '#9a4c22', patch: .2, tick: 0, head: '#a65528' }, ear: 1.1, tail: 'dock', line: 'Short coat for hot country, and soft in the mouth.' },
  lab:      { breed: 'Labrador Retriever', name: 'Gunner', job: 'retrieve', upland: 'flush', nose: 11, range: 13, speed: 7.6, h: 1, coat: { base: '#1c1b1c', dark: '#141314', patch: .1, tick: 0, head: '#1b1a1b' }, ear: .9, tail: 'otter', stocky: 1, line: 'Steady in the blind. Never leaves a duck behind.' },
  ylab:     { breed: 'Yellow Labrador', name: 'Maple', job: 'retrieve', upland: 'flush', nose: 11, range: 13, speed: 7.6, h: 1, coat: { base: '#d9b47c', dark: '#c79b5e', patch: .2, tick: 0, head: '#d4ac72' }, ear: .9, tail: 'otter', stocky: 1, line: 'Works close, flushes birds and fetches every one.' },
  chessie:  { breed: 'Chesapeake Bay Retriever', name: 'Tucker', job: 'retrieve', upland: 'flush', nose: 11, range: 12, speed: 7.3, h: 1.02, coat: { base: '#6e4527', dark: '#5b371f', patch: .25, tick: 0, head: '#62401f' }, ear: .85, tail: 'otter', stocky: 1, fluffy: .25, line: 'Built for cold mornings and heavy geese.' },
  springer: { breed: 'English Springer Spaniel', name: 'Poppy', job: 'flush', nose: 13, range: 15, speed: 7.4, h: .86, coat: { base: '#f1ece3', dark: '#4b2a1a', patch: .58, tick: .2, head: '#482818' }, ear: 1.4, tail: 'dock', fluffy: .55, line: 'Busy, close and fast. Drives birds straight up.' },
  drahthaar:{ breed: 'German Wirehaired Pointer', name: 'Otto', job: 'point', nose: 14, range: 20, speed: 7.6, h: 1.02, coat: { base: '#8b7d70', dark: '#4b3225', patch: .45, tick: .7, head: '#4f3527' }, ear: .95, tail: 'dock', fluffy: .35, line: 'Wire coat shrugs off burrs, brush and cold.' }
};

/* ---------- Regions ---------- */
BH.REGIONS = [
  { id: 'dakota', name: 'Dakota Prairie', place: 'South Dakota', hunt: 'Walk-up pheasant', mode: 'upland', line: 'Switchgrass, standing corn and roosters that run before they fly.',
    birds: [ ['rooster', 3, 1], ['sharptail', 3, .45] ], decoyBirds: [['hen', .4]], group: [1, 4], dogs: ['gsp', 'ylab', 'drahthaar'], def: { gun: 'pump', gauge: '12', shot: 'lead', size: '5' },
    sun: [-.55, .30, -.78], sunCol: [1.95, 1.46, .92], zen: [.20, .40, .72], hor: [.88, .80, .66], amb: [.42, .47, .56], ground: [.30, .24, .15], fog: .0042, clouds: .45, ridge: [.016, .0, 0], ridgeCol: [.56, .52, .42],
    terrain: { amp: 3.6, freq: .011, rough: .35 }, soil: ['#8a7443', '#a48a4e', '#6a6a38'],
    grass: { h: .92, w: .0095, dens: .96, c0: '#80662f', c1: '#dcb968', c2: '#a9893f', bend: .5, heads: 1 }, flora: [ ['corn', 1500, 'rows'], ['cottonwood', 46, 'belt'], ['brush', 90, 'scatter'] ] },
  { id: 'timber', name: 'Flooded Timber', place: 'Arkansas Delta', hunt: 'Decoyed ducks', mode: 'decoy', line: 'Knee-deep water, a hole in the oaks and mallards dropping through.',
    birds: [ ['mallard', 4, 1], ['teal', 3, .5] ], group: [3, 7], dogs: ['lab', 'chessie'], def: { gun: 'auto', gauge: '12', shot: 'steel', size: '4' }, nontoxic: true, plug: 3, water: 0,
    sun: [.50, .17, -.85], sunCol: [2.1, 1.28, .70], zen: [.24, .36, .58], hor: [.96, .72, .52], amb: [.42, .43, .50], ground: [.20, .17, .13], fog: .0085, clouds: .35, ridge: [.05, .02, 0], ridgeCol: [.42, .37, .36],
    terrain: { amp: .5, freq: .03, rough: .3, base: -.48 }, soil: ['#4c4231', '#5b4e39', '#3c3527'],
    grass: { h: 1.0, w: .010, dens: .22, c0: '#57502f', c1: '#b59a5d', c2: '#7f743f', bend: .35, patch: 1 }, waterCol: [.050, .060, .045], flora: [ ['oak', 330, 'hole'], ['snag', 40, 'hole'] ] },
  { id: 'pines', name: 'Longleaf Pines', place: 'South Georgia', hunt: 'Covey quail', mode: 'upland', line: 'Open pines over wiregrass. Trust the point, then hold on.',
    birds: [ ['bobwhite', 8, 1] ], group: [6, 11], dogs: ['pointer', 'setter'], def: { gun: 'sxs', gauge: '20', shot: 'lead', size: '8' },
    sun: [-.62, .42, -.66], sunCol: [1.95, 1.62, 1.12], zen: [.22, .44, .76], hor: [.84, .84, .76], amb: [.44, .50, .54], ground: [.26, .24, .14], fog: .0058, clouds: .3, ridge: [.055, .015, 0], ridgeCol: [.36, .44, .36],
    terrain: { amp: 1.8, freq: .012, rough: .3 }, soil: ['#8c7648', '#a78f5a', '#6c6c3c'],
    grass: { h: .52, w: .0075, dens: .9, c0: '#6f6a33', c1: '#cdb56c', c2: '#8f9247', bend: .8 }, flora: [ ['longleaf', 380, 'scatter'], ['brush', 120, 'scatter'], ['palmetto', 160, 'scatter'] ] },
  { id: 'northwoods', name: 'North Woods', place: 'Northern Maine', hunt: 'Grouse and woodcock', mode: 'upland', line: 'Birch and aspen gone gold. Shots are quick and mostly through leaves.',
    birds: [ ['ruffed', 4, 1], ['woodcock', 3, .7] ], group: [1, 2], dogs: ['setter', 'brittany'], def: { gun: 'ou', gauge: '20', shot: 'lead', size: '7½' },
    sun: [.52, .38, -.76], sunCol: [1.95, 1.56, 1.06], zen: [.24, .42, .70], hor: [.84, .82, .78], amb: [.44, .48, .54], ground: [.34, .25, .14], fog: .0062, clouds: .5, ridge: [.085, .05, 0], ridgeCol: [.42, .44, .48],
    terrain: { amp: 5.5, freq: .012, rough: .5 }, soil: ['#8d5c2c', '#b07a34', '#5f5a30'],
    grass: { h: .34, w: .010, dens: .5, c0: '#5d5a2b', c1: '#b99a45', c2: '#a9622d', bend: .8 }, flora: [ ['birch', 430, 'woods'], ['spruce', 170, 'woods'], ['brush', 130, 'scatter'] ], leaves: true },
  { id: 'sonoran', name: 'Sonoran Desert', place: 'Southern Arizona', hunt: 'Quail and dove', mode: 'upland', line: "Saguaro flats and dry washes. Gambel's quail run, doves pour over.",
    birds: [ ['gambel', 6, 1], ['dove', 8, 0] ], group: [5, 9], pass: 'dove', plug: 3, dogs: ['vizsla', 'gsp'], def: { gun: 'ou', gauge: '28', shot: 'lead', size: '7½' },
    sun: [-.66, .30, -.69], sunCol: [2.15, 1.45, .88], zen: [.20, .40, .74], hor: [.96, .78, .64], amb: [.46, .46, .52], ground: [.42, .28, .18], fog: .0034, clouds: .22, ridge: [.10, .05, 1], ridgeCol: [.55, .40, .42],
    terrain: { amp: 3.4, freq: .012, rough: .5 }, soil: ['#b58657', '#cf9f6c', '#94694a'],
    grass: { h: .40, w: .006, dens: .34, c0: '#8a7440', c1: '#dbc07b', c2: '#a89b5c', bend: .9 }, flora: [ ['saguaro', 120, 'scatter'], ['paloverde', 110, 'scatter'], ['pricklypear', 150, 'scatter'], ['brush', 170, 'scatter'], ['rock', 110, 'scatter'] ] },
  { id: 'saskatchewan', name: 'Prairie Stubble', place: 'Saskatchewan', hunt: 'Field geese', mode: 'decoy', line: 'First snow on cut wheat, a big spread and geese on the horizon.',
    birds: [ ['canada', 4, 1], ['snow', 5, .8] ], group: [5, 12], dogs: ['chessie', 'ylab'], def: { gun: 'auto', gauge: '12', shot: 'steel', size: 'BB' }, nontoxic: true, plug: 3,
    sun: [.60, .20, -.77], sunCol: [1.85, 1.32, .90], zen: [.34, .47, .68], hor: [.92, .82, .78], amb: [.52, .56, .66], ground: [.40, .37, .34], fog: .0046, clouds: .7, ridge: [.012, 0, 0], ridgeCol: [.62, .60, .64],
    terrain: { amp: 1.0, freq: .009, rough: .25 }, soil: ['#b79c63', '#cfb67e', '#8f7748'], snow: .46,
    grass: { h: .25, w: .0075, dens: .92, c0: '#94793f', c1: '#e3c98a', c2: '#c4a765', bend: .15, rows: 1 }, flora: [ ['bale', 46, 'scatter'], ['cottonwood', 40, 'far'] ] },
  { id: 'highlands', name: 'Heather Moor', place: 'Scottish Highlands', hunt: 'Walked-up grouse', mode: 'upland', line: 'Wind, heather and red grouse hugging the contours at full tilt.',
    birds: [ ['redgrouse', 5, 1] ], group: [3, 7], plug: 3, dogs: ['springer', 'pointer', 'lab'], def: { gun: 'sxs', gauge: '12', shot: 'bismuth', size: '6' },
    sun: [-.50, .36, -.79], sunCol: [1.55, 1.36, 1.10], zen: [.34, .45, .60], hor: [.80, .82, .84], amb: [.50, .54, .60], ground: [.28, .24, .22], fog: .0066, clouds: .85, ridge: [.11, .07, 0], ridgeCol: [.42, .44, .50],
    terrain: { amp: 11, freq: .0085, rough: .7 }, soil: ['#5b4a38', '#6f6a3e', '#4a3c3a'],
    grass: { h: .25, w: .0085, dens: .98, tile: 19, c0: '#4b3f35', c1: '#74506b', c2: '#726c3e', bend: .7, heather: 1 }, flora: [ ['rock', 190, 'scatter'], ['brush', 20, 'scatter'] ] }
];

BH.TIMES = [
  { id: 'dawn', name: 'First light' }, { id: 'day', name: 'Mid-morning' }, { id: 'dusk', name: 'Last light' }
];
BH.LEVELS = {
  relaxed: { name: 'Relaxed', speed: .68, assist: 4.2, marker: true, mult: .8, line: 'Slower birds, lead marker and aim help.' },
  field:   { name: 'Field', speed: .86, assist: 1.5, marker: false, mult: 1, line: 'Near-real speed with a little aim help.' },
  purist:  { name: 'Purist', speed: 1, assist: 0, marker: false, mult: 1.4, line: 'True flight speeds. No help at all.' }
};
