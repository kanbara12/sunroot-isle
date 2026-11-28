# Sunroot Isle

A small voxel sandbox you can finish in one sitting, built from scratch for
make.fun's "Make Minecraft (with a twist!)" bounty.

You wake on a 64 × 64 block island floating in a peach sunset. Warm soil,
blue-grey basalt, a single glowing ore, and a meadow of sunroots that grow if
you give them ground to grow in. The island is not patient: every 30 seconds a
ring of its rim crumbles into the sky, and the ring moves inward. Sixteen
Sunstones is all you need to bring the isle into bloom — but the island is
losing ground faster than it looks.

![The garden](screenshots/02-garden.jpg)

## The twist

Two systems push against each other, and that tension is the game:

- **The rim crumbles.** On a 30-second cycle, the outermost living ring of the
  island is queued, cracks, and falls away block by block, taking whatever was
  growing on it. The next cycle starts one ring further in. A countdown in the
  HUD warns you, and the last 6 seconds turn red. Anything you build past the
  current edge leaves with it.
- **Seeds grow in three stages.** Planting a seed on Turf grows a Seedling, then
  a Stalk, then a Sunbloom, roughly 3–4 seconds per stage. A Sunbloom is worth
  one Sunstone, two seeds and two Driftplanks when harvested — so every bloom
  both scores and restocks the next round of planting. Growth needs ground under
  it: if the rim takes the Turf, the plant goes with it.

Garden inward, expand outward, and don't get caught standing on the ring that
is about to fall.

## How to play

Reach **12 Sunstones** before the island runs out of usable ground. Harvesting
Sunblooms is the only way to score; mining Emberheart scatters extra seeds;
Driftplanks are for building out (carefully) or bridging back from a bad jump.

You lose if the island shrinks below a living minimum, or if you fall off the
edge — there is no bottom, only sky.

| Goal | 12 Sunstones |
| --- | --- |
| Crumble cycle | every 30 s, from the rim inward |
| Growing | Seedling → Stalk → Sunbloom, ~3–4 s per stage |
| Screens | Title → playing → win ("The isle is in bloom") or lose ("The isle gave way") |

## Controls

| Input | Action |
| --- | --- |
| `W` `A` `S` `D` | Walk |
| Mouse | Look (click the game to capture the pointer, `Esc` to release) |
| `Shift` | Sprint |
| `Space` | Jump |
| Left click | Mine the targeted block into your inventory (plants are harvested, not mined) |
| Right click | Place the selected block, or plant a seed on Turf |
| `1`–`5` | Choose hotbar slot: Turf, Soil, Basalt, Driftplank, seeds |
| `R` | Restart after a run ends |
| `Esc` | Pause / release the pointer |

## Running it

No install and no network at runtime — the game is plain ES modules plus a
vendored copy of three.js in `game/vendor/`.

```sh
node serve.ts                  # http://localhost:8080
node serve.ts --port 9000      # or another port
```

Then open <http://localhost:8080> and click **Step onto the isle**.

To rebuild the hand-in folder (`out/`, or `$MAKEFUN_OUTPUT_DIR`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

```
main.ts                  hand-in builder: copies game/ + screenshots, writes dossier.json
serve.ts                 tiny static server for local play (Node 22, stdlib only)
game/index.html          canvas, HUD and the title/win/lose screens
game/src/config.js       block set, hotbar, tuning
game/src/world.js        island shape, terrain noise, rim ring bookkeeping
game/src/mesher.js       chunk meshing
game/src/interaction.js  DDA raycast, mining, placing, harvesting
game/src/crumble.js      rim waves, debris, callbacks
game/src/garden.js       seed growth through its stages
game/src/player.js       gravity, jump, swept AABB collision
game/src/hud.js          score, seed counts, countdown, hotbar, end screens
game/src/shots.js        staged scenes used for the screenshots
game/vendor/             three.js (vendored, no CDN)
screenshots/             the four hand-in stills
```

## Notes

Every file here was written for this project in the sessions that built it:
the textures are painted procedurally onto an atlas at load time, the sounds are
synthesised with WebAudio, and the island, mesher, physics, raycast and HUD are
all hand-written on top of three.js. `vendor/makefun-game.ts` is the kit's
unmodified helper used by `main.ts`.

MIT licensed — see [LICENSE](LICENSE).
