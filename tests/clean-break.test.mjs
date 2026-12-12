import test from 'node:test';
import assert from 'node:assert/strict';
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { coastPhase, coastRadius, fastCues, openIds, readRecords, saveEscape } from '../src/game/interstate.js';

const launch = (id = openIds[1]) => new OrbitSystem(PRESETS.find(p => p.id === id)).launch();

test('the diner is outside the line, and returning inside gives a new attempt', () => {
  const s = launch(), f = s.flight;
  assert(Math.hypot(f.x, f.z) > coastRadius);
  assert.equal(coastPhase('launch', f, false), 'launch');
  const inside = {x:0,z:-coastRadius + .01,thrust:1};
  const outside = {x:0,z:-coastRadius - .01,thrust:0};
  assert.equal(coastPhase('launch', inside, true), 'inside');
  assert.equal(coastPhase('inside', outside, false), 'coast');
  assert.equal(coastPhase('inside', {...outside, thrust:-1}, false), 'steered');
  for (const spent of ['steered','boosted']) {
    assert.equal(coastPhase(spent, outside, false), spent);
    assert.equal(coastPhase(spent, inside, false), 'inside');
  }
});

test('the final boost step counts, even when the burn counter reaches zero at the line', () => {
  const s = launch(), f = s.flight;
  Object.assign(f, {x:0,z:-coastRadius + .001,vx:0,vz:-80,burnSteps:1});
  s.interstate.phase = 'inside';
  const forecast = s.predict();
  assert.equal(forecast.end, 'escaped');
  assert.equal(forecast.cleanBreak, false);
  assert.equal(f.burnSteps, 1);
  s.step(1/240);
  assert.equal(f.burnSteps, 0);
  assert.equal(s.interstate.phase, 'boosted');
});

function fastExit(id, rate, extraInput, holdLastBoost = false) {
  const s = launch(id);
  const [first, turn, third, release] = fastCues[s.extra].map(t => Math.round(t*rate));
  let forecast;
  for (let i=0; i<16*rate && s.mode==='flight'; i++) {
    if (i===first || i===turn || (i===third && !holdLastBoost)) assert(s.boost());
    s.setThrust(i>=turn && i<release ? 1 : 0);
    if (i===release) {
      const {phase,peak,reserve} = s.interstate;
      forecast = s.predict();
      assert.equal(forecast.end,'escaped');
      assert.equal(forecast.cleanBreak,true);
      assert.equal(s.interstate.phase,phase);
      assert.equal(s.interstate.peak,peak);
      assert.equal(s.interstate.reserve,reserve);
    }
    extraInput?.(s,i);
    s.step(1/rate);
  }
  assert.equal(s.mode,'arrived');
  return {s,forecast};
}

test('Fast exit coasts through both arcs at the forecast speed across frame rates', () => {
  for (const id of openIds) for (const rate of [30,60,120,240]) {
    const {s,forecast} = fastExit(id,rate);
    assert.equal(s.interstate.cleanBreak,true);
    assert(s.interstate.exitSpeed > 40);
    assert.equal(forecast.exitSpeed,s.interstate.exitSpeed);
    s.launch();
    assert.equal(s.interstate.phase,'launch');
    assert.equal(s.interstate.cleanBreak,false);
  }
});

test('a single correction or late burn preserves the win and loses the clean distinction', () => {
  for (const phase of ['steered','boosted']) {
    let checked = false, fired = false;
    const {s} = fastExit(openIds[1],60,(s,i) => {
      if (i >= 636 && !fired && s.interstate.phase === 'coast') {
        fired = true;
        if (phase==='steered') s.setThrust(-1);
        else assert(s.boost());
      }
      else if (fired && !checked) {
        const prediction = s.predict();
        assert.equal(prediction.end,'escaped');
        assert.equal(prediction.cleanBreak,false);
        checked = true;
      }
    },phase==='boosted');
    assert(checked);
    assert.equal(s.interstate.phase,phase);
    assert.equal(s.interstate.cleanBreak,false);
  }
});

test('steering along the rim is a regular escape, a short slingshot can still be clean', () => {
  const rim = launch();
  let turn = 0;
  for (let i=0; i<30*60 && rim.mode==='flight'; i++) {
    if (i===81) assert(rim.boost());
    if (i<732) turn = i<24 ? -1 : 0;
    else if (i%15===0) {
      const {x,z,vx,vz} = rim.flight;
      const r = Math.hypot(x,z), radial = (x*vx+z*vz)/r;
      turn = Math.atan2(x,-z)>=0 ? -1 : r+radial*.7>143 ? 1 : -1;
    }
    rim.setThrust(turn);
    rim.step(1/60);
  }
  assert.equal(rim.mode,'arrived');
  assert.equal(rim.interstate.cleanBreak,false);
  assert.equal(rim.interstate.phase,'steered');

  const short = launch();
  for (let i=0; i<5*60 && short.mode==='flight'; i++) {
    short.setThrust(i<35 ? -1 : 0);
    if (i===83 || i===133) assert(short.boost());
    short.step(1/60);
  }
  assert.equal(short.mode,'arrived');
  assert.equal(short.interstate.cleanBreak,true);
  assert(short.t<4.6);
});

test('old records stay intact, each mass gets an independent clean best, and misses never count', t => {
  const key = 'meridian.interstate.v1.open-15';
  const storage = new Map([[key,JSON.stringify({peak:139.8,time:4.6,exitSpeed:40.6,crossing:109.6})]]);
  const descriptor = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)
  }});
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  });
  let best = readRecords(15);
  assert.equal(best.cleanExit,null);
  const {s} = fastExit(openIds[1],60);
  best = saveEscape(s.interstate,s.t,best);
  assert.equal(best.cleanExit,s.interstate.exitSpeed);
  assert.equal(best.time,4.6);
  assert.equal(best.peak,139.8);
  assert.equal(best.crossing,109.6);
  assert.deepEqual(readRecords(15),best);
  assert.equal(readRecords(10).cleanExit,null);
  best = saveEscape({...s.interstate, cleanBreak:false, exitSpeed:51},10,best);
  assert.equal(best.exitSpeed,51);
  assert.equal(best.cleanExit,s.interstate.exitSpeed);
  assert.equal(saveEscape({...s.interstate,escaped:false,exitSpeed:72},1,best),best);
  assert.deepEqual(readRecords(15),best);
});
