// Run with Node 24. This uses the game sim and the ring scheduler on an ideal 60 Hz display clock.
import { MeridianOrbit, OrbitSystem, PRESETS } from "../src/vendor/meridian-orbit-kit.js";
import { parseArgs } from "node:util";

const HZ = 60;
const SECONDS = 60;
const { values } = parseArgs({ options: { at: { type: "string", default: "2" }, json: { type: "boolean" } } });
const inputTime = Number(values.at);
const INPUT_FRAME = Math.round(inputTime * HZ);
if (!values.at.trim() || !Number.isFinite(inputTime) || inputTime < 0 || INPUT_FRAME >= HZ * SECONDS) {
  throw new Error("--at needs a flight time from 0 to the last input frame before 60 seconds.");
}
const NUDGE_FRAMES = 0.3 * HZ;

// Only sound generation and the background rhythm are silent. update() still handles launch,
// the live beat origin, ring-to-grid scheduling, duplicate suppression and the arpeggio cooldown.
class RingCounter extends MeridianOrbit {
  _fm() {}
  _voices() {}
  _expression() {}
  _escapeMix() {} // The analysis clock has no output filter or gain nodes.
  _cleanCoda() {}
  _homeNote() {}
  _noise() {}
  _pump() {}
  _launchCue() {}
  _crashCue() {}
  _lostCue() {}
}

const gestures = ["Coast", "Nudge right", "Boost"];

function compare(preset, gesture) {
  const system = new OrbitSystem(preset);
  const audio = new RingCounter(system.music);
  const clock = { currentTime: 0 };
  audio.ctx = clock;
  const cues = [];
  let crossings = 0;
  let end = "still flying";
  audio.on(event => {
    if (event.type !== "note") return;
    cues.push({ when: event.when, voice: event.kind });
  });

  system.launch();
  for (let frame = 0; frame < HZ * SECONDS && system.mode === "flight"; frame++) {
    const nudging = frame >= INPUT_FRAME && frame < INPUT_FRAME + NUDGE_FRAMES;
    system.setThrust(gesture === "Nudge right" && nudging ? 1 : 0);
    if (gesture === "Boost" && frame === INPUT_FRAME) system.boost();
    const events = system.step(1 / HZ);
    clock.currentTime = (frame + 1) / HZ;
    audio.update(system, events);
    for (const event of events) {
      if (event.type === "ring") crossings++;
      if (event.type === "crash") end = "caught by " + system.planets[event.planet].type;
      if (event.type === "lost") end = "left field";
    }
  }

  cues.sort((a, b) => a.when - b.when);
  const entrances = new Map();
  for (const cue of cues) {
    if (!entrances.has(cue.voice)) entrances.set(cue.voice, Number(cue.when.toFixed(2)));
  }
  return {
    map: preset.name, gesture, inputAt: gesture === "Coast" ? null : INPUT_FRAME / HZ,
    seconds: Number(system.t.toFixed(2)), end,
    crossings, cues: cues.length, firstCue: cues.length ? Number(cues[0].when.toFixed(2)) : null,
    entrances: Object.fromEntries(entrances),
  };
}

const runs = PRESETS.flatMap(preset => gestures.map(gesture => compare(preset, gesture)));
if (values.json) {
  console.log(JSON.stringify(runs, null, 2));
} else {
  console.log("| Map | Input | Flight (s) | End at 60 s or earlier | Rings crossed | Ring cues | First cue (s) | Voices in entrance order |");
  console.log("| --- | --- | ---: | --- | ---: | ---: | ---: | --- |");
  for (const r of runs) {
    console.log(`| ${r.map} | ${r.gesture} | ${r.seconds.toFixed(2)} | ${r.end} | ${r.crossings} | ${r.cues} | ${r.firstCue ?? "—"} | ${Object.keys(r.entrances).join(", ")} |`);
  }
}
