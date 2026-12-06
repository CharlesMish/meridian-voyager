import assert from 'node:assert/strict';
import test from 'node:test';
import { OrbitSystem } from '../src/vendor/meridian-orbit-kit.js';

test('a sustained lateral burn in empty space follows a circle without adding speed', () => {
  const speed = 35;
  const radius = speed ** 2 / 24;
  for (const direction of [-1, 1]) {
    const system = new OrbitSystem({ planets: [], pad: { x: 0, z: 0, angle: 0, speed } });
    system.launch();
    system.setThrust(direction);
    for (let second = 1; second <= 90; second++) {
      for (let frame = 0; frame < 60; frame++) system.step(1 / 60);
      const { x, z, speed: actualSpeed } = system.rocket;
      assert.equal(system.mode, 'flight');
      assert.ok(Math.abs(actualSpeed - speed) < 1e-8);
      assert.ok(Math.abs(Math.hypot(x, z - direction * radius) - radius) < 1e-8);
    }
    system.setThrust(0);
    const { x, z, vx, vz } = system.rocket;
    for (let frame = 0; frame < 30; frame++) system.step(1 / 60);
    assert.ok(Math.hypot(system.rocket.x - x - vx / 2, system.rocket.z - z - vz / 2) < 1e-8);
  }
});
