// A single nudge followed by coasting. End the observation after one minute.
// All cases go through OrbitSystem, including the moving bodies and collisions.
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { driftId, openIds } from '../src/game/interstate.js';

function probe(id) {
  const preset = PRESETS.find(p => p.id === id);
  let starts = 0, lasted12 = 0, lasted12AndHit120 = 0, fullReserve = 0;
  let longest = 0, opening;
  for (const direction of [-1, 1]) for (const start of [0,.25,.5,.75,1,1.25,1.5,1.75]) {
    for (const duration of [.1,.2,.35,.5,.7,1]) {
      const s = new OrbitSystem(preset).launch();
      for (let frame = 0; frame < 3600 && s.mode === 'flight'; frame++) {
        const turning = frame >= Math.round(start * 60) && frame < Math.round((start + duration) * 60);
        s.setThrust(turning ? direction : 0);
        s.step(1/60);
      }
      starts++;
      if (s.t >= 12) {
        lasted12++;
        if (s.interstate.peak >= 120) lasted12AndHit120++;
      }
      if (s.interstate.reserve === 1) fullReserve++;
      if (s.t > longest) {
        longest = s.t;
        opening = (direction < 0 ? 'Left' : 'Right') + ' at ' + start + 's for ' + duration + 's';
      }
    }
  }
  return {layout: preset.name, starts, lasted12, lasted12AndHit120,
    fullReserve: id === driftId ? 'n/a' : fullReserve, longest: longest.toFixed(2), opening};
}

console.table([driftId,...openIds].map(probe));
