import assert from 'node:assert/strict';
import test from 'node:test';
import { HomeRun, homeGates, homePreset } from '../src/game/home-course.js';
import { OrbitSystem, PRESETS } from '../src/vendor/meridian-orbit-kit.js';

function fly(pulses, rate) {
  const system = new OrbitSystem(homePreset);
  system.launch();
  const events = [];
  let skimSpeed = 0;
  for (let frame = 0; frame < rate * 16 && system.mode === 'flight'; frame++) {
    const t = frame / rate;
    const pulse = pulses.find(([start, duration]) => t >= start && t < start + duration);
    system.setThrust(pulse?.[2] ?? 0);
    events.push(...system.step(1 / rate));
    if (t >= 2.5 && t <= 4.5) skimSpeed = Math.max(skimSpeed, system.rocket.speed);
  }
  return { system, events, skimSpeed };
}

test('a wide pass and a close pass both finish with independent steering-time variation', () => {
  const routes = [
    [[2.6, 0.10, -1], [4.15, 0.25, 1]],
    [[2.2, 0.20, 1], [4.15, 0.40, 1]],
  ];
  for (const [index, pulses] of routes.entries()) {
    for (const rate of [30, 60, 120]) for (const first of [-0.15, 0, 0.15]) for (const second of [-0.15, 0, 0.15]) {
      const offsets = [first, second];
      const shifted = pulses.map(([t, hold, steer], i) => [t + offsets[i], hold, steer]);
      const {system, events, skimSpeed} = fly(shifted, rate);
      assert.equal(system.mode, 'arrived', JSON.stringify({index, rate, first, second}));
      assert.deepEqual(events.filter(e => e.type === 'homeGate').map(e => e.number), [1, 2, 3, 4]);
      assert(index === 0 ? skimSpeed < 62 : skimSpeed > 72);
      assert.deepEqual(system.step(0.1), []);
      system.launch();
      assert.equal(system.home.next, 0);
      assert.equal(system.home.lastMiss, null);
    }
  }
});

test('coasting teaches the first two gates and a single inward correction can bring the ship home', () => {
  const coast = fly([], 60);
  assert.equal(coast.system.home.next, 2);
  assert(coast.events.some(e => e.type === 'homePost' && e.side < 0));
  const guided = fly([[4.2, 0.27, 1]], 60);
  assert.equal(guided.system.mode, 'arrived');
});

test('ordered, forward crossings count, either post has feedback, and misses can be retried', () => {
  const run = new HomeRun(), events = [];
  function cross(gate, offset = 0, direction = 1, t = 1) {
    const x = gate.x - gate.nz * offset, z = gate.z + gate.nx * offset;
    run.advance(x - direction * gate.nx, z - direction * gate.nz,
      {x: x + direction * gate.nx, z: z + direction * gate.nz, t}, events);
  }
  cross(homeGates[2]);
  cross(homeGates[0], 0, -1);
  cross(homeGates[0], homeGates[0].width + 7);
  assert.equal(events.length, 0);
  for (const [i, gate] of homeGates.entries()) {
    for (const side of [-1, 1]) {
      cross(gate, side * (gate.width + 0.5));
      assert.deepEqual(events.at(-1), {type: 'homePost', side});
      assert.equal(run.next, i);
      assert.equal(run.recentMiss(1.1).side, side);
      assert.equal(run.recentMiss(3), null);
    }
    cross(gate, gate.width);
    assert.deepEqual(events.at(-1), {type:'homeGate', number:i + 1});
    assert.equal(run.lastMiss, null);
  }
  const total = events.length;
  cross(homeGates[3]);
  assert.equal(events.length, total);
});

test('route scoring is confined to its own preset', () => {
  for (const preset of PRESETS) {
    const system = new OrbitSystem(preset).launch();
    assert.equal(!!system.home, preset.id === homePreset.id);
    system.reset();
    assert.equal(system.home, null);
  }
});
