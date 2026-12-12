// Equal controls for both masses on all five nights. Count each flight
// in the actual engine. This measures two lines, not player skill.
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { fastCues, openIds, suppers } from '../src/game/interstate.js';

function sample(preset, night) {
  const s = new OrbitSystem(preset);
  s.setSupper(true, night);
  const [one, turn, three, release] = fastCues[s.extra];
  function fly(left, start, end, boosts, seconds) {
    s.reset().launch();
    for (let i=0; i<seconds*60 && s.mode==='flight'; i++) {
      s.setThrust(i < left ? -1 : i>=start && i<end ? 1 : 0);
      if (boosts.includes(i)) s.boost();
      s.step(1/60);
    }
    return Number(s.mode==='arrived');
  }
  let short = 0, timed = 0;
  for (let l=28; l<=42; l++) for (let b=70; b<=150; b+=5) {
    for (const gap of [0,36,55,72]) short += fly(l, 0, 0, [b,b+gap], 9);
  }
  // Independently shift each of five actions by -5, 0 or +5 frames.
  for (let j=0; j<243; j++) {
    const [a,b,c,d,e] = [one,turn,turn,three,release].map((t,i) =>
      Math.round(t*60) + (Math.floor(j / 3**i) % 3 - 1)*5);
    timed += fly(0,b,e,[a,c,d],18);
  }
  const [a,b,c,d] = [one,turn,three,release].map(t=>Math.round(t*60));
  if (!fly(0,b,d,[a,b,c],18) || !s.interstate.cleanBreak) throw Error('Fast exit unavailable');
  const speed = s.interstate.exitSpeed.toFixed(1);
  return { mass:s.extra, radius:s.bounds, 'short / 1020':short, 'timed / 243':timed, speed };
}
for (const id of openIds) {
  const p=PRESETS.find(p=>p.id===id);
  console.table(suppers.map((_,i)=>sample(p,i)));
}
