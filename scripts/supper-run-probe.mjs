// A fixed family of short launches, not an estimate of human difficulty.
// Hold left from the pad, let go, attempt one or two boosts, then coast.
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { openIds } from '../src/game/interstate.js';

function measure(preset, supper) {
  const s = new OrbitSystem(preset);
  s.setSupper(supper);
  let tries = 0, arrived = 0, bestTime = Infinity;
  for (let left = 28; left <= 42; left++) {
    for (let burn = 70; burn <= 150; burn += 5) {
      for (const gap of [0, 36, 55, 72]) {
        s.reset().launch();
        tries++;
        for (let i = 0; i < 9 * 60 && s.mode === 'flight'; i++) {
          s.setThrust(i < left ? -1 : 0);
          if (i === burn || (gap && i === burn + gap)) s.boost();
          s.step(1/60);
        }
        if (s.mode === 'arrived') {
          arrived++;
          bestTime = Math.min(bestTime, s.t);
        }
      }
    }
  }
  return { extra: s.extra, radius: s.bounds, tries, arrived, fastest: bestTime.toFixed(2) };
}

console.table(openIds.flatMap(id => {
  const preset = PRESETS.find(p => p.id === id);
  return [measure(preset, false), measure(preset, true)];
}));
