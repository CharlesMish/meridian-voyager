import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { driftId, openIds, roadCues, isOpenTake, isHighwayTake, roadTarget } from '../src/game/interstate.js';
import { DinerRadio } from '../src/game/diner-radio.js';

const preset = id => PRESETS.find(p => p.id === id);
const launch = id => new OrbitSystem(preset(id)).launch();

function fly(id, seconds, rate, goal=false) {
  const [first, right, second, release] = seconds.map(t => Math.round(t * rate));
  const s = launch(id);
  s.speedGoal = goal;
  let forecast, signals = 0;
  for (let i = 0; s.mode === 'flight' && i < 24 * rate; i++) {
    if (i === first || i === second) assert(s.boost());
    s.setThrust(i >= right && i < release ? 1 : 0);
    if (i === release) forecast = s.predict(6);
    signals += s.step(1 / rate).filter(e => e.type === 'speedGoal').length;
  }
  return {s, forecast, signals};
}

test('the wide courses have a wider throat, distinct records and recognisable replay names', () => {
  const original = preset(driftId);
  for (const id of openIds) {
    const s = launch(id), run = s.interstate;
    const factor = 1 + run.extra / 100;
    assert.equal(run.slot, run.extra);
    assert(isOpenTake(s.name) && isHighwayTake(s.name));
    assert.equal(s.pad.x, original.pad.x * 1.16);
    for (const [i,planet] of s.planets.entries()) {
      const old = original.planets[i];
      assert.equal(planet.mass, old.mass * factor);
      assert.equal(planet.radius, old.radius * Math.cbrt(factor));
      assert.equal(planet.path.cx, old.path.cx * 1.16);
      assert.equal(planet.path.cz, old.path.cz * 1.16);
      assert.equal(planet.path.kind, old.path.kind);
    }
    assert.notDeepEqual(s.planetPositions(1), s.planetPositions(0));
  }
  assert.equal(original.planets[0].mass, 6.25);
  assert.equal(launch(driftId).interstate.slot, 1);
});

test('cue lines escape below the optional target at 30, 60, 120 and 240 Hz', () => {
  for (const id of openIds) for (const rate of [30,60,120,240]) {
    const {s,forecast} = fly(id,roadCues[launch(id).extra],rate);
    assert.equal(forecast.end,'escaped');
    assert.equal(forecast.cleanBreak,true);
    assert.equal(s.interstate.cleanBreak,true);
    assert.equal(s.mode,'arrived');
    assert(s.interstate.peak < roadTarget);
    assert(s.interstate.peak > s.interstate.crossing);
    assert(s.interstate.crossing > s.interstate.exitSpeed);
    assert(Math.abs(s.interstate.exitSpeed - s.rocket.speed) < .1);
    assert(s.interstate.reserve > 0 && s.interstate.reserve < 1);
  }
});

test('cue lines tolerate independent shifts of a tenth of a second in each of four controls', () => {
  const offsets = [-.1,0,.1];
  for (const id of openIds) {
    const cues = roadCues[launch(id).extra];
    for (const a of offsets) for (const b of offsets) for (const c of offsets) for (const d of offsets) {
      const line = [a,b,c,d].map((v,i) => cues[i]+v);
      assert.equal(fly(id,line,60).s.mode, 'arrived', id+' '+line);
    }
  }
});

test('long returns can clear 130 and still escape both layouts', () => {
  const returns = [[3.1,8.4,8.8,9.15], [3,8.3,8.65,9.05]];
  for (const [i,id] of openIds.entries()) {
    const {s,signals} = fly(id,returns[i],60,true);
    assert.equal(signals,1);
    const free = fly(id,returns[i],60);
    assert.equal(free.signals,0);
    assert.equal(free.s.t,s.t);
    assert.equal(s.mode,'arrived');
    assert(s.interstate.peak > roadTarget);
    assert(s.t > 18);
  }
});

test('left off the pad, one safe skim gives two separate burns and a short escape', () => {
  for (const id of openIds) {
    const s = launch(id);
    for (let i = 0; i < 6*60 && s.mode === 'flight'; i++) {
      s.setThrust(i < 34 ? -1 : 0);
      if (i === 100) {
        s.predict(6);
        assert.equal(s.interstate.reserve,0);
        assert.equal(s.interstate.pending,1);
      }
      if (i === 112) {
        assert.equal(s.interstate.reserve,1);
        assert(s.boost());
        assert(!s.boost());
        assert.equal(s.interstate.reserve,1);
      }
      if (i === 150) {
        assert.equal(s.flight.boostReady,false);
        assert(s.usingReserve);
        assert.equal(s.boostState,'ready');
        assert(s.boost());
        assert.equal(s.interstate.reserve,0);
      }
      s.step(1/60);
    }
    assert.equal(s.mode,'arrived');
    assert(s.t < 5.2);
    s.launch();
    assert.equal(s.interstate.reserve,0);
    assert.equal(s.interstate.exitSpeed,null);
    assert.equal(s.boostState,'ready');
  }
});

test('radio follows distance, clock and key without playing queued notes on another course', () => {
  const notes = [], levels = [];
  const audio = {
    ctx: {
      createGain: () => ({gain:{setTargetAtTime: v => levels.push(v)},connect(){}}),
      createBiquadFilter: () => ({frequency:{setTargetAtTime(){}},Q:{},connect(){return this}}),
      createStereoPanner: () => ({pan:{setTargetAtTime(){}},connect(){return this}}),
    },
    scale:'highway', secondsPerBeat:.5,
    _fm(t,n) { notes.push([t,n]); },
  };
  const radio = new DinerRadio(audio);
  const s = new OrbitSystem(preset(openIds[0]));
  s.radio = true;
  for (let i=0; i<260; i++) radio.update(s,i/60);
  assert.deepEqual(levels,[1]);
  assert(notes.some(([t,n]) => t < .1 && n === 43));
  assert(notes.some(([t,n]) => t > 4 && n === 38));
  s.launch();
  for (let i=0; i<80; i++) {
    s.step(1/60);
    radio.update(s,(i+260)/60);
  }
  assert.equal(levels.at(-1),0);
  const count = notes.length;
  s.load(preset(driftId));
  for (let i=0; i<100; i++) radio.update(s,(i+340)/60);
  assert.equal(notes.length,count);
});
