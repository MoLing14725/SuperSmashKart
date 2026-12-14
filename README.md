# SuperSmashKart

**English** · [简体中文](README.zh-CN.md)

SuperSmashKart is a 3D browser kart racer built with Three.js. Pick a driver, drift around Palm Cove Circuit, and grab items to fight for first place. Race against the CPU in single-player mode or join friends online on ShortGame.

[Play on ShortGame](https://shortgame.ai/g/supersmashkart)

![A kart drifting around a corner on Palm Cove Circuit](docs/screenshots/drift-sparks.png)

## Gameplay

- Choose from **eight racers** and three engine classes at 50cc, 100cc, and 150cc. Each racer has different speed, acceleration, handling, and weight. Both manual and Smart Steer modes give you control over acceleration, drift direction, and items.
- Hold the drift button while turning, then release it to get a **mini-turbo** based on how much charge you built. Time your acceleration near the end of the countdown for a rocket start. Press the drift button while airborne off a ramp to perform a trick and boost on landing.
- Carry up to **two items**. Hold the item button to trail a banana, green shell, or red shell behind your kart and block incoming items. Release the button to use the item.
- Race against seven CPU drivers in single-player mode. Sign in to ShortGame to create a private room, join a friend with a room code, or use Quick Match to find racers in the same engine class and steering mode. **Online races support up to eight racers.** Once a private room fills, the host starts the race.
- The first racer to finish starts a **10-second finish countdown**. Anyone who misses the deadline is marked DNF.

The game runs in a 16:9 landscape layout in desktop browsers and supports keyboards and standard gamepads. The interface selects Simplified Chinese or English based on your browser language.

## Controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate | W / ↑ | A / RT |
| Brake or reverse | S / ↓ | B / LT |
| Steer | A and D / ← and → | Left stick |
| Drift or perform an aerial trick | Space / Right Shift | RB / X |
| Use item | E / X / Left Shift | LB / Y |
| Look back | C | Press either stick |
| Pause a single-player race | Esc / P | Start |

| Racer selection | Race results |
| --- | --- |
| ![Racer selection screen](docs/screenshots/racer-selection.png) | ![Race results and final standings](docs/screenshots/race-results.png) |

## Run locally

Install Node.js, then start a static server from the repository root. The browser loads Three.js 0.170.0 from jsDelivr.

```bash
git clone https://github.com/MoLing14725/SuperSmashKart.git
cd SuperSmashKart
npx --yes http-server@14.1.1 -a 127.0.0.1 -p 8080 -c-1
```

Open the game in your browser to play a single-player race. [Local game](http://127.0.0.1:8080/)

## Developer docs

- Race flow, rendering, and online synchronization. [Project architecture in Chinese](ARCHITECTURE.md)
- ShortGame export, local multiplayer previews, and test commands. [Multiplayer development guide in Chinese](server/README.md)

## Credits and license

SuperSmashKart is based on BridgeMind's Turbo Kart Rally. [Upstream project](https://github.com/bridge-mind/turbo-kart-rally) · [MIT license and original copyright notice](LICENSE)

See the bundled font licenses and material credits. [Font licenses](assets/fonts) · [Material credits](assets/material-lab/ATTRIBUTION.md)
