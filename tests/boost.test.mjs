import assert from 'node:assert/strict';
import test from 'node:test';
import { OrbitSystem, STEP } from '../src/vendor/meridian-orbit-kit.js';

function runway(altitude = 0, planets = []) {
  return new OrbitSystem({ planets, pad: { x: -23, z: altitude, angle: 0, speed: 20 } });
}

function advance(system, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) system.step(STEP);
}

test('one request burns for half a second, and vacant space cannot refill it', () => {
  const system = runway();
  assert.equal(system.boost(), false);
  system.launch();
  assert.equal(system.boost(), true);
  assert.equal(system.boost(), false);
  advance(system, 0.25);
  assert.equal(system.boostState, 'burning');
  assert.ok(system.rocket.speed > 20 && system.rocket.speed < 21);
  advance(system, 0.25);
  assert.equal(system.boostState, 'spent');
  assert.ok(Math.abs(system.rocket.speed - 21) < 1e-10);
  const coastingSpeed = system.rocket.speed;
  advance(system, 1);
  assert.equal(system.rocket.speed, coastingSpeed);
  assert.equal(system.boost(), false);
  system.reset();
  assert.equal(system.boost(), false);
  system.launch();
  assert.equal(system.rocket.speed, 20);
  assert.equal(system.boost(), true);
});

test('the preview includes exactly the remaining burn and does not spend it', () => {
  const system = runway();
  system.launch();
  system.boost();
  advance(system, 0.125);
  const preview = system.predict(1, 1);
  assert.equal(system.boostState, 'burning');
  for (const point of preview.points.slice(1)) {
    system.step(STEP);
    assert.ok(Math.hypot(system.rocket.x - point.x, system.rocket.z - point.z) < 1e-8);
  }
});

test('refill requires an inward and outward crossing of the same innermost ring', () => {
  // Negligible gravity keeps the test course straight. The chime's rings are at 6 and 10.
  const moon = { type: 'chime', mass: 0, radius: 2, path: { kind: 'fixed', cx: 0, cz: 0 } };
  const safe = runway(5, [moon]), distant = runway(7, [moon]), collision = runway(0, [moon]);
  for (const s of [safe, distant, collision]) {
    s.launch();
    s.boost();
    advance(s, 1.05);
  }
  assert.equal(safe.boostState, 'inside');
  assert.equal(safe.boost(), false);
  advance(safe, 0.5);
  assert.equal(safe.boostState, 'ready');
  assert.equal(safe.boost(), true);
  advance(distant, 0.5);
  assert.equal(distant.boostState, 'spent');
  advance(collision, 0.5);
  assert.equal(collision.mode, 'crashed');
  assert.equal(collision.boost(), false);
});
