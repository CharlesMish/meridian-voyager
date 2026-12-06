# Comparing flights

Try **Long Tide** twice with its stock launch. Coast through the first four bars. The Chord Giant opens the flight, the moon chimes near the end of bar one, and the bass waits until 9.83 s. On the second flight, hold right briefly at 2 s. The bass comes in at 2.70 s, just before the chime. Both paths visit all four voices. The moon drifts along a line while the other bodies travel on ellipses, so timing the passage through the middle changes the phrase.

## One-minute comparisons

Each cell gives **seconds flown / scheduled ring cues**. The plus sign means the ship was still flying when the one-minute observation ended. The nudge holds right from 2.00 to 2.30 seconds. The boost fires once at 2.00 seconds. Each trial starts from the same stock pad with the same initial planet phases.

| Map | Coast | Nudge right | Boost |
| --- | ---: | ---: | ---: |
| Four Poles | 60.00+ / 21 | 13.12 / 10 | 7.82 / 9 |
| Figure-Eight Waltz | 59.27 / 55 | 24.59 / 24 | 22.47 / 16 |
| Slingshot Cascade | 45.59 / 49 | 4.53 / 7 | 11.30 / 16 |
| Binary Orbit | 60.00+ / 37 | 7.89 / 11 | 17.89 / 22 |
| Long Tide | 53.44 / 46 | 30.17 / 25 | 3.08 / 7 |

On Long Tide the 2.00-second burn takes the ship into the moon. Delay that burn half a second and the route lasts 51.44 seconds, scheduling 36 cues before the ship reaches the arpeggio planet. These are two reproducible timings to try by ear.

## Returning from a wide turn

The dotted flight preview shows where the ship will coast if you release the steering control. Its colored markers show the musical rings that coast will cross in the next six seconds. While holding a turn far from the planets, watch for one of those markers, then release to take that path. Boost acts along the direction of travel and can widen a turn.

To reproduce a quiet orbit on **Four Poles**, coast for six seconds and then hold right. In the fixed-step simulation the ship can stay outside all the musical rings for at least another 90 seconds. In a second run with the same start, release right at 16 seconds. The ship crosses a ring about 2.1 seconds later without using boost.

## Rerun

```sh
node scripts/compare-maps.mjs
node scripts/compare-maps.mjs --at=2.5
node scripts/compare-maps.mjs --json
```

The script drives the game's physics at 240 steps per second and calls its music scheduler on a steady 60 Hz display clock. It counts each ring crossing reported by physics and each musical cue scheduled from those crossings. Two crossings can share a grid slot, and an arpeggio can already be busy. A chord or arpeggio counts as one cue. Background voices, launch and landing sounds are outside this count. The JSON output includes the scheduled time of each voice's first cue. A real display and a human input can shift these timings.
