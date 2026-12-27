# Pahadi Taxi

A 3D driving game on Indian mountain roads, made with three.js. It runs in the browser on a computer or a phone.

[![Download the game](docs/download.svg)](https://github.com/gsrkas101/pahadi-taxi/releases/latest/download/Pahadi-Taxi.html)

One file, about 1.4 MB. Open it when it has downloaded and the game starts in your browser. Nothing to install, and it works offline.

![The main menu, with an Ambassador taxi in Ladakh](docs/menu.jpg)

- 64 roads in 8 regions, from Kullu to Ladakh, plus a road of the day and a road maker
- An endless road: every tunnel comes out in another region
- 8 vehicles: Ambassador, auto-rickshaw, hatchback, motorbike, jeep, tempo traveller, bus and truck
- 7 ways to play: taxi, bus service, goods, time trial, yatra, endless and free drive
- Rain, fog, snow, storms and night, with cows, sheep, yaks and one elephant with right of way
- Every vehicle has its own weight, gears, tyres and springs: a loaded bus leans, dives and needs room to stop
- A crash never ends the drive: the car goes back on the road and you carry on
- The picture adjusts itself to the speed of your computer or phone. Settings can fix it at sharp, balanced or fast

## Controls

| Action | Keyboard | Phone |
| --- | --- | --- |
| Steer | Left and right arrows, or A and D | Turn the wheel, or slide from its middle |
| Go, brake | Up and down arrows, or W and S | Go, Brake |
| Handbrake | Space (the car may slide while it is held) | |
| Horn | H | Middle of the wheel |
| Camera | C | Camera |
| Back on the road | R | Pause, then Back on the road |
| Photo mode | F | Pause, then Photo mode |
| Pause | Esc or P | Pause |
| Choose a road | Arrows, then Enter. Esc goes back | Tap |

Driving help is on from the start. The car follows the road, and left and right move it across: a tap by a third of a metre, a held key by a whole lane in less than a second. It slows down before bends, rocks, cows and traffic, and it cannot be steered into a wall or over an edge. Settings turns it off, which leaves the bare physics.

A standard gamepad works too: triggers to go and brake, left stick to steer, A for the handbrake, X for the horn, Y for the camera, B to get back on the road, Start to pause. It has been tested with a simulated gamepad, not yet with a real one.

On a phone the game plays sideways, even with rotation locked. "Turn screen" in the menu changes that.

![Driving on a phone, with the steering wheel on screen](docs/phone.jpg)

## Change the game

Edit the files in `src/`, then run:

```
python build.py
```

This joins them into `index.html`, which you can open to try the change. It loads three.js and the fonts from the internet. Do not edit `index.html` by hand, because the next build overwrites it.

| File | What is in it |
| --- | --- |
| `00_head.html` | Page, menus and styles |
| `10_core.js` | Renderer, sky, weather |
| `20_car.js` | The Ambassador |
| `25_regions.js` | Regions and their roads |
| `29_relief.js` | The carved shape of the mountains (written by `tools/relief.mjs`) |
| `30_world.js`, `31_flora.js` | Road survey, terrain, trees |
| `35_props.js`, `36_landmarks.js`, `37_tunnel.js` | Walls, signs, villages, bridges, tunnels |
| `40_traffic.js`, `41_vehicles.js` | Traffic and the other vehicles |
| `50_fx.js`, `60_audio.js` | Picture effects and sound |
| `65_career.js` | Jobs, saved game, badges, endless road |
| `68_physics.js` | Tyres, engine and gears, springs, crashes, falling |
| `70_game.js`, `80_ui.js` | Driving, rules, input, menus |

The surfaces of rock, grass, scree and forest are the pictures in `assets/`, painted by `tools/surfaces.py`.

To make the one-file download again, run `npm install` once, then:

```
npm run release
```

This writes `dist/Pahadi-Taxi.html`, with three.js and the fonts inside.

The saved game is kept in the browser's local storage.

## Made with

[three.js](https://threejs.org) (MIT licence), and the fonts Mukta and Yatra One (SIL Open Font License).
