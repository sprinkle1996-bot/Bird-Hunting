# Bird Hunting

A 3D bird hunting game that runs in desktop and mobile browsers. Pick a region, a shotgun, a load and a dog, then fill your limit before the light goes.

![Ducks over the decoys in flooded timber](docs/timber.jpg)

| | |
|---|---|
| ![Covey rise in the longleaf pines](docs/pines.jpg) | ![Red grouse on the heather moor](docs/highlands.jpg) |

## Run it

There is nothing to install or build. Either:

- open `index.html` in a browser, or
- serve the folder, which is the easy way to play on a phone on the same Wi-Fi:

```
python3 -m http.server 8000
```

Then open `http://<your computer's IP address>:8000` on the phone.

It needs WebGL 2, which current Safari, Chrome, Edge and Firefox all have.

## Regions

| Region | Birds | Dogs |
|---|---|---|
| Dakota Prairie, South Dakota | Ring-necked pheasant, sharp-tailed grouse | German Shorthaired Pointer, Yellow Labrador, German Wirehaired Pointer |
| Flooded Timber, Arkansas | Mallard, green-winged teal | Labrador Retriever, Chesapeake Bay Retriever |
| Longleaf Pines, Georgia | Bobwhite quail | English Pointer, English Setter |
| North Woods, Maine | Ruffed grouse, woodcock | English Setter, Brittany |
| Sonoran Desert, Arizona | Gambel's quail, mourning dove | Vizsla, German Shorthaired Pointer |
| Prairie Stubble, Saskatchewan | Canada goose, snow goose | Chesapeake Bay Retriever, Yellow Labrador |
| Heather Moor, Scotland | Red grouse | English Springer Spaniel, English Pointer, Labrador Retriever |

Pointing dogs find birds and hold a point until you walk in. Flushing dogs work close and put birds up. Retrievers sit with you and mark falls. All of them fetch.

## Guns and ammo

- **Actions:** pump, semi-automatic, over/under, side-by-side, lever and single shot
- **Gauges:** 10, 12, 16, 20, 28 and .410 bore, depending on the gun
- **Shot:** lead, steel, bismuth or tungsten, #9 through BB, with a choice of shell and choke

The choices change the hunt. Pellet count, speed, drag, energy, pattern spread and recoil are calculated from the load (`src/ballistics.js`), and the shot takes real time to arrive, so you have to lead the bird. The Ammo tab shows a pattern board and how far the load is good for on that region's birds. Lead is locked out in the waterfowl regions, and repeaters are plugged to three shells where that applies.

Bag limits are set for a six-minute hunt. They are not real regulations.

## Controls

| | Desktop | Touch |
|---|---|---|
| Walk | WASD or arrows, Shift to hurry | Left thumb |
| Look | Mouse | Drag the right side, or turn on Tilt to aim |
| Fire | Click or Space | Fire button (keep dragging to swing) |
| Focus | Hold right-click | Automatic |
| Reload | R | Reload button |
| Dog | F | Dog button: Cast, Flush or Fetch |
| Call ducks or geese | C | Call button |
| Pause | Esc | Pause button |

**Tilt to aim** is an on/off switch on the Region tab and in Settings, shown on touch devices. Turn and tilt the phone to swing the gun; dragging still works. iPhones ask for motion access the first time. Browsers only share motion data with `https` pages, so tilt works on GitHub Pages but not over a plain `http` address on your Wi-Fi.

Relaxed slows the birds and shows where to aim. Field helps a little. Purist uses full flight speeds with no help.

## Code

Plain JavaScript with no dependencies. Every model, texture and sound is generated in code, so there are no asset files.

| File | What it does |
|---|---|
| `src/data.js` | Birds, guns, ammo, dogs, regions. Start here to add or tune something |
| `src/ballistics.js` | Load calculations |
| `src/gl.js` | WebGL helpers, mesh builder, organic shape mesher |
| `src/models.js` | Plants, birds, dogs, guns, hands |
| `src/world.js` | Terrain and plant placement |
| `src/render.js` | Shaders and drawing |
| `src/dog.js` | Dog behaviour and animation |
| `src/game.js` | Player, bird flight, shooting, scoring |
| `src/audio.js` | Synthesised sound |
| `src/tilt.js` | Tilt aiming |
| `src/ui.js` | Menus, HUD, input |
