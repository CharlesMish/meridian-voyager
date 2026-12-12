import test from 'node:test';
import assert from 'node:assert/strict';
import { BOUNDS, MeridianOrbit, OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';
import { driftId, interstateId, InterstateRun, exitHalfAngle, saveEscape } from '../src/game/interstate.js';

function launch(moving = false) {
  const preset = PRESETS.find(p => p.id === (moving ? driftId : interstateId));
  return new OrbitSystem(preset).launch();
}

// Only the player's controls. All motion, refills, collisions and scoring run in the kit.
function fly(moving, rate, changes = {}) {
  const s = launch(moving), events = [], burns = [];
  const turn = moving ? 7.45 : 6.85;
  const frame = seconds => Math.round((seconds + (changes.delay ?? 0)) * rate);
  const first = frame(1.9 + (changes.first ?? 0));
  const start = frame(turn + (changes.start ?? 0));
  const second = frame(turn + 0.40 + (changes.second ?? 0));
  const release = frame(turn + 0.75 + (changes.release ?? 0));
  let forecast;
  for (let i = 0; i < 30 * rate && s.mode === 'flight'; i++) {
    if (i === first || (i === second && !changes.skip)) burns.push(s.boost());
    s.setThrust(!changes.straight && i >= start && i < release ? 1 : 0);
    if (i === release) forecast = s.predict(6);
    events.push(...s.step(1 / rate));
  }
  return { s, events, burns, forecast };
}

test('Fixed coasts back to the launch point every 8.3 s before the unstable orbit opens up', () => {
  const s = launch();
  for (let lap = 1; lap <= 8; lap++) {
    for (let frame = 1; frame <= 498; frame++) s.step(1 / 60);
    assert(Math.hypot(s.rocket.x - s.pad.x, s.rocket.z - s.pad.z) < 0.01);
    assert.equal(s.interstate.lobe, 0);
    assert.equal(s.interstate.escaped, false);
  }
  const afterLap = fly(false, 60, { delay: 8.3 }).s;
  assert.equal(afterLap.mode, 'arrived');
  assert(Math.abs(afterLap.t - 18.94) < 0.02);
});

test('Drift moves only the right pair, then returns both to their initial phases on retry', () => {
  const s = launch(true), initial = s.planetPositions();
  for (let i = 0; i < 60; i++) s.step(1 / 60);
  const positions = s.planetPositions();
  assert.deepEqual(positions.slice(2), initial.slice(2));
  for (const i of [0,1]) assert.notDeepEqual(positions[i], initial[i]);
  assert(Math.abs(positions[0].x + positions[1].x - 64) < 1e-8);
  assert(Math.abs(positions[0].z + positions[1].z) < 1e-8);
  s.launch();
  assert.deepEqual(s.planetPositions(), initial);
});

test('both routes recharge and escape at multiple frame rates with the forecast matching the exit', () => {
  for (const moving of [false, true]) for (const rate of [30,60,120,240]) {
    const { s, events, burns, forecast } = fly(moving, rate);
    assert.deepEqual(burns, [true, true]);
    assert.equal(s.mode, 'arrived');
    assert.equal(forecast.end, 'escaped');
    assert.equal(events.at(-1).type, 'escaped');
    assert(Math.abs(forecast.points.at(-1).t - s.t) < 0.005);
    assert(Math.abs(s.interstate.angle) <= exitHalfAngle);
    assert(s.interstate.crossing > 100);
    assert(s.interstate.peak > s.interstate.crossing);
    assert.deepEqual(s.step(0.1), []);
    s.launch();
    assert.equal(s.interstate.escaped, false);
    assert.equal(s.interstate.crossing, null);
    assert.equal(s.interstate.peak, s.pad.speed);
  }
});

test('timing cues tolerate independent early and late inputs on either route', () => {
  const shifts = [-0.05, 0, 0.05];
  for (const moving of [false,true]) for (const first of shifts) for (const start of shifts)
    for (const second of shifts) for (const release of shifts) {
      const offsets = {first, start, second, release};
      const { s } = fly(moving, 60, offsets);
      assert.equal(s.mode, 'arrived', JSON.stringify({moving, ...offsets}));
    }
});

test('a missing burn or steering input can cost the escape and a faster miss never earns a record', () => {
  const won = fly(false, 60).s, short = fly(false, 60, {skip:true}).s;
  const records = saveEscape(won.interstate, won.t, {});
  assert.equal(short.mode, 'crashed');
  assert(short.interstate.peak > records.peak);
  assert.deepEqual(saveEscape(short.interstate, short.t, records), records);
  const wide = fly(true, 60, {straight:true}).s;
  assert.equal(wide.mode, 'lost');
  assert(Math.abs(wide.interstate.angle) > exitHalfAngle);
});

test('the actual boundary crossing decides a close call, in both directions', () => {
  for (const side of [-1,1]) for (const inside of [true,false]) {
    const run = new InterstateRun(false, 34);
    const angle = side * (exitHalfAngle + (inside ? -0.0001 : 0.0001));
    const x = BOUNDS * Math.sin(angle), z = -BOUNDS * Math.cos(angle);
    const dx = (inside ? 0.18 : -0.18) * side;
    run.advance(x - dx, z + 0.2, 60, {x:x + dx,z:z - 0.2,vx:dx*240,vz:-48,done:'lost'}, BOUNDS);
    assert.equal(run.escaped, inside);
  }
});

test('the lobe switches only the bass and leaves the shared D, F sharp and B in place', () => {
  const a = new MeridianOrbit({ scale:'highway' }), run = new InterstateRun(false, 35);
  for (const [x, bass] of [[-7,43],[1,43],[6,38],[-1,38],[-6,43]]) {
    run.advance(0, 0, 35, {x,z:1,vx:1,vz:35}, BOUNDS);
    a.roadLobe = run.lobe;
    assert.deepEqual(a.chord(), [bass,50,54,59]);
  }
  for (const p of PRESETS) {
    const s = new OrbitSystem(p).launch();
    assert.equal(!!s.interstate, p.id === interstateId || p.id === driftId || ['open-road', 'open-road-15'].includes(p.id));
  }
});
