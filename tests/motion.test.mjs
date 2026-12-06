import assert from "node:assert/strict";
import { test } from "node:test";
import { OrbitSystem, PRESETS, STEP, pathPosition } from "../src/vendor/meridian-orbit-kit.js";

test("drift reverses over a bounded, directed segment with a repeatable phase", () => {
  const path = { kind: "drift", cx: 3, cz: -2, rx: 10, period: 20, phase: 0, bearing: 90 };
  for (const [time, z] of [[0,-2], [5,8], [10,-2], [15,-12], [20,-2]]) {
    const position = pathPosition(path, time);
    assert.ok(Math.abs(position.x - 3) < 1e-10);
    assert.ok(Math.abs(position.z - z) < 1e-10);
  }
  assert.deepEqual(pathPosition({ ...path, period: -20 }, 5), pathPosition(path, -5));
  assert.deepEqual(pathPosition({ ...path, period: 0 }, 123), { x: 3, z: -2 });
  assert.deepEqual(pathPosition({ ...path, kind: "fixed" }, 123), { x: 3, z: -2 });
});

test("predicted mixed drift and ellipse flight matches actual positions and ring crossings", () => {
  const preset = structuredClone(PRESETS[2]);
  Object.assign(preset.planets[0].path, { kind: "drift", bearing: -25, period: 18 });
  preset.planets[1].path.rz *= 0.4;
  const system = new OrbitSystem(preset);
  const preview = system.predict(12, 1);
  system.launch();
  const rings = [];
  for (const point of preview.points.slice(1)) {
    for (const event of system.step(STEP)) if (event.type === "ring") rings.push(event);
    assert.ok(Math.hypot(system.rocket.x - point.x, system.rocket.z - point.z) < 1e-8);
  }
  const coordinates = events => events.map(({ t, planet, ring }) => [t, planet, ring]);
  assert.ok(rings.length > 0);
  assert.deepEqual(coordinates(rings), coordinates(preview.rings));
});
