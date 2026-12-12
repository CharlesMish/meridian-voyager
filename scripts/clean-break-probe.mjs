// Perturb five inputs independently around the Fast exit line. The second
// boost and the start of the turn can land on different frames in practice.
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { fastCues, openIds } from '../src/game/interstate.js';

function probe(id, margin) {
  const preset = PRESETS.find(p => p.id === id);
  const [a,b,c,d] = fastCues[new OrbitSystem(preset).extra];
  const results = [];
  let threeBurns = 0;
  for (let trial = 0; trial < 3**5; trial++) {
    const [first,turn,second,third,release] = [a,b,b,c,d].map((time,i) => {
      const offset = Math.floor(trial / 3**i) % 3 - 1;
      return Math.round(time * 60) + offset * margin;
    });
    const s = new OrbitSystem(preset).launch();
    let burns = 0;
    for (let i=0; i<17*60 && s.mode==='flight'; i++) {
      if ((i===first || i===second || i===third) && s.boost()) burns++;
      s.setThrust(i>=turn && i<release ? 1 : 0);
      s.step(1/60);
    }
    if (s.interstate.cleanBreak) {
      results.push(s.interstate.exitSpeed);
      if (burns===3) threeBurns++;
    }
  }
  results.sort((x,y) => x-y);
  const mid = Math.floor(results.length/2);
  const median = results.length % 2 ? results[mid] : (results[mid-1]+results[mid])/2;
  return { layout:preset.name, marginMs:margin*1000/60, trials:3**5, clean:results.length,
    threeBurns, medianCleanSpeed:results.length ? median.toFixed(2) : '—',
    bestCleanSpeed:results.at(-1)?.toFixed(2) ?? '—' };
}

console.table(openIds.flatMap(id => [3,6].map(margin => probe(id,margin))));
