import assert from 'node:assert/strict';
import test from 'node:test';
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { courseId, NeedleRun } from '../src/game/needle.js';

test('the wide and close passes score consistently at different frame rates', () => {
  for (const rate of [60, 120, 240]) for (const steer of [false,true]) {
    const system = new OrbitSystem(PRESETS.find(p => p.id === courseId));
    system.launch();
    const gates = [];
    for (let frame = 0; frame < rate * 3; frame++) {
      system.setThrust(steer && frame >= 1.4 * rate && frame < 1.65 * rate ? 1 : 0);
      for (const event of system.step(1/rate)) if (event.type === 'gate') gates.push(event.number);
    }
    assert.deepEqual(gates,[1,2]);
    assert.equal(system.needle.score, steer ? 87.5 : 75.5);
    assert.equal(system.needle.line.at(-1)[0],36);
    system.launch();
    assert.equal(system.needle.score,0);
  }
});

test('misses, reverse passes and the second gate on its own never score', () => {
  const run = new NeedleRun(0,0), events = [];
  const point = (x,z) => ({x,z,t:1,vx:80,vz:0});
  run.advance(38,-18,80,point(12,-24),events);
  run.advance(24,-18,80,point(40,-18),events);
  run.advance(12,0,80,point(20,0),events);
  assert.equal(run.next,0);
  assert.equal(run.missed,true);
  run.advance(12,-25,80,point(46,-15),events);
  run.advance(12,-25,80,point(46,-15),events);
  assert.equal(run.score,80);
  assert.deepEqual(events.map(e=>e.number),[1,2]);
});

test('free flight has no gate events or course recording', () => {
  const system = new OrbitSystem(PRESETS[0]);
  system.launch();
  assert.equal(system.needle,null);
  assert.equal(system.step(1/60).some(e=>e.type==='gate'),false);
});
