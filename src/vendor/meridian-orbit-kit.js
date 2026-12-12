import { DinerRadio } from "../game/diner-radio.js";
import { InterstateRun, suppers, validNight, openIds, openPreset, roadTarget, interstateId, driftId, highwayPreset, roadChords, boundaryAngle, boundarySpeed, coastPhase, throughExit } from "../game/interstate.js";
import { HomeRun, homeGates, homePreset } from "../game/home-course.js";
import { courseId, NeedleRun } from "../game/needle.js";
// @ts-nocheck
/* eslint-disable */
/* Meridian orbit kit. Sound by Meridian (github.com/CharlesMish/meridian, engine bundled unchanged) with an orbit, clock and pluck layer. Built from src/ by build.mjs. */
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/physics.js
var WORLD_RADIUS = 100;
var BOUNDS = 1.45 * WORLD_RADIUS;
var G = 1e4;
var SOFTENING = 4;
var STEP = 1 / 240;
var THRUST = 24;
// One forward burn over half a second. With no gravity this adds 5% to flight speed.
const BURN_STEPS = Math.round(0.5 / STEP);
const BURN_GAIN = 1.05 ** (1 / BURN_STEPS);
var RING_DEBOUNCE = 0.12;
var PLANET_TYPES = {
  giant: { name: "Chord Giant", mass: 2.2, radius: 9, rings: [2.2, 3.4, 4.8], color: "#F2A65A" },
  arp: { name: "Ringed Arp World", mass: 1.1, radius: 6, rings: [2.4, 3.7, 5.2], color: "#7FD1B9" },
  chime: { name: "Chime Moon", mass: 0.45, radius: 3.5, rings: [3, 5], color: "#C9B8FF" },
  bass: { name: "Bass Star", mass: 2.8, radius: 7.5, rings: [2.6, 4.2], color: "#FF6B8B" }
};
var TYPE_ORDER = ["giant", "arp", "chime", "bass"];
var TAU = Math.PI * 2;
var rad = (d) => d * Math.PI / 180;
var clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function pathPosition(path, t) {
  const cx = path.cx ?? 0, cz = path.cz ?? 0;
  if (!path.kind || path.kind === "fixed" || !path.period) return { x: cx, z: cz };
  const th = rad(path.phase || 0) + TAU * t / path.period;
  if (path.kind === "drift") {
    // A smooth pass between two endpoints. Bearing is measured from +X toward +Z.
    const offset = path.rx * Math.sin(th), bearing = rad(path.bearing ?? 0);
    return { x: cx + offset * Math.cos(bearing), z: cz + offset * Math.sin(bearing) };
  }
  if (path.kind === "eight") return { x: cx + path.rx * Math.sin(th), z: cz + path.rz * Math.sin(th) * Math.cos(th) };
  return { x: cx + path.rx * Math.cos(th), z: cz + (path.rz ?? path.rx) * Math.sin(th) };
}
var ringRadii = (p) => (PLANET_TYPES[p.type] || PLANET_TYPES.arp).rings.map((k) => k * p.radius);
function setMass(p, mass) {
  const T = PLANET_TYPES[p.type] || PLANET_TYPES.arp;
  p.mass = clamp(mass, 0.1, 6.25);
  p.radius = T.radius * Math.cbrt(p.mass / T.mass);
  return p;
}
function setType(p, type) {
  const T = PLANET_TYPES[type];
  if (!T) return p;
  p.type = type;
  p.mass = T.mass;
  p.radius = T.radius;
  return p;
}
function makePlanet(type, path, over = {}) {
  const T = PLANET_TYPES[type];
  return { type, mass: T.mass, radius: T.radius, path: { kind: "fixed", cx: 0, cz: 0, rx: 0, rz: 0, period: 0, phase: 0, ...path }, ...over };
}
function accel(planets, pos, x, z, out) {
  let ax = 0, az = 0;
  for (let i = 0; i < planets.length; i++) {
    const dx = pos[i].x - x, dz = pos[i].z - z, d2 = dx * dx + dz * dz + SOFTENING * SOFTENING;
    const inv = G * planets[i].mass / (d2 * Math.sqrt(d2));
    ax += dx * inv;
    az += dz * inv;
  }
  out.ax = ax;
  out.az = az;
}
var Flight = class _Flight {
  constructor(planets, x, z, vx, vz, t = 0, bounds = BOUNDS) {
    this.bounds = bounds;
    this.planets = planets;
    this.x = x;
    this.z = z;
    this.vx = vx;
    this.vz = vz;
    this.t = t;
    this.rings = planets.map(ringRadii);
    this.lastRing = planets.map((r) => ringRadii(r).map(() => -1));
    this.pos = planets.map((p) => pathPosition(p.path, t));
    this.a = { ax: 0, az: 0 };
    accel(planets, this.pos, x, z, this.a);
    this.thrust = 0;
    this.done = null;
    this.boostReady = true;
    this.burnSteps = 0;
    this.closePass = planets.map(() => false);
  }
  clone() {
    const f = new _Flight(this.planets, this.x, this.z, this.vx, this.vz, this.t, this.bounds);
    f.lastRing = this.lastRing.map((r) => r.slice());
    f.thrust = 0;
    f.boostReady = this.boostReady;
    f.burnSteps = this.burnSteps;
    f.closePass = this.closePass.slice();
    return f;
  }
  // Velocity Verlet in a field that moves with time.
  substep(events) {
    const h = STEP, P = this.planets;
    const prev = this.pos.map((p, i) => Math.hypot(this.x - p.x, this.z - p.z));
    if (this.thrust) {
      // Half a gravity kick, then follow the circular arc made by a lateral thruster.
      // Rotating velocity preserves speed even when the pilot holds a turn for minutes.
      this.vx += 0.5 * this.a.ax * h;
      this.vz += 0.5 * this.a.az * h;
      const speed = Math.hypot(this.vx, this.vz);
      if (speed > 0) {
        const halfAngle = 0.5 * h * THRUST * this.thrust / speed;
        const sin = Math.sin(halfAngle), cos = Math.cos(halfAngle);
        const midX = this.vx * cos - this.vz * sin;
        const midZ = this.vx * sin + this.vz * cos;
        const chordTime = h * (halfAngle === 0 ? 1 : sin / halfAngle);
        this.x += midX * chordTime;
        this.z += midZ * chordTime;
        this.vx = midX * cos - midZ * sin;
        this.vz = midX * sin + midZ * cos;
      }
    } else {
      this.x += this.vx * h + 0.5 * this.a.ax * h * h;
      this.z += this.vz * h + 0.5 * this.a.az * h * h;
    }
    this.t += h;
    this.pos = P.map((p) => pathPosition(p.path, this.t));
    const a1 = { ax: 0, az: 0 };
    accel(P, this.pos, this.x, this.z, a1);
    if (this.thrust) {
      this.vx += 0.5 * a1.ax * h;
      this.vz += 0.5 * a1.az * h;
    } else {
      this.vx += 0.5 * (this.a.ax + a1.ax) * h;
      this.vz += 0.5 * (this.a.az + a1.az) * h;
    }
    this.a = a1;
    if (this.burnSteps > 0) {
      this.vx *= BURN_GAIN;
      this.vz *= BURN_GAIN;
      this.burnSteps--;
    }
    for (let i = 0; i < P.length; i++) {
      const d = Math.hypot(this.x - this.pos[i].x, this.z - this.pos[i].z);
      if (d < P[i].radius) {
        this.done = "crash";
        events.push({ type: "crash", planet: i, t: this.t, x: this.x, z: this.z });
        return;
      }
      const R = this.rings[i];
      // Refill by surviving a crossing into and back out of the same planet's inner ring.
      if (!this.boostReady) {
        if (prev[i] >= R[0] && d < R[0]) this.closePass[i] = true;
        if (this.closePass[i] && d >= R[0]) {
          this.boostReady = true;
          this.closePass.fill(false);
        }
      }
      for (let k = 0; k < R.length; k++) {
        if ((prev[i] - R[k]) * (d - R[k]) < 0 && this.t - this.lastRing[i][k] > RING_DEBOUNCE) {
          this.lastRing[i][k] = this.t;
          events.push({ type: "ring", planet: i, ring: k, inward: d < prev[i], t: this.t, x: this.x, z: this.z });
        }
      }
    }
    if (Math.hypot(this.x, this.z) > this.bounds) {
      this.done = "lost";
      events.push({ type: "lost", t: this.t, x: this.x, z: this.z });
    }
  }
};
var OrbitSystem = class {
  constructor(preset) {
    this.load(preset || { planets: [], pad: { x: 0, z: 90, angle: -90, speed: 40 } });
  }
  /** Load a preset (deep-copied, so edits never change the preset itself). */
  load(preset) {
    const c = JSON.parse(JSON.stringify(preset));
    this.isNeedle = c.id === courseId;
    this.isHome = c.id === homePreset.id;
    this.extra = c.id === openIds[0] ? 10 : c.id === openIds[1] ? 15 : 0;
    this.supper = false;
    this.night = 0;
    this.highway = !!this.extra || c.id === interstateId || c.id === driftId;
    this.moving = !!this.extra || c.id === driftId;
    this.name = c.name || "Custom";
    this.planets = (c.planets || []).slice(0, 4).map((p) => ({ ...makePlanet(p.type, p.path), ...p, path: { ...makePlanet(p.type, p.path).path, ...p.path } }));
    this.pad = { x: 0, z: 90, angle: -90, speed: 40, ...c.pad || {} };
    this.music = { bpm: c.bpm ?? 100, scale: c.scale ?? "lydian", meter: c.meter ?? 4, sound: c.sound ?? "orbit" };
    this.reset();
    return this;
  }
  get bounds() { return this.supper ? suppers[this.night].radius : BOUNDS; }
  setSupper(enabled, night = this.night) {
    if (!this.extra || this.mode !== "edit" || !validNight(night)) return;
    this.night = night;
    this.supper = !!enabled;
    this.reset();
  }
  /** Back to the edit state: the rocket on its pad, the clock at 0. The layout is kept. */
  reset() {
    this.mode = "edit";
    this.needle = null;
    this.home = null;
    this.interstate = this.highway ? new InterstateRun(this.moving, this.pad.speed, this.extra, this.supper, this.night) : null;
    this.flight = null;
    this.acc = 0;
    this.t = 0;
    this.events = [];
    this.thrust = 0;
    return this;
  }
  /** Everything needed to rebuild this layout (save it, or turn it into a preset). */
  toPreset() {
    return { name: this.name, ...this.music, planets: JSON.parse(JSON.stringify(this.planets)), pad: { ...this.pad } };
  }
  padVelocity() {
    const a = rad(this.pad.angle);
    return { vx: Math.cos(a) * this.pad.speed, vz: Math.sin(a) * this.pad.speed };
  }
  _newFlight() {
    const v = this.padVelocity();
    return new Flight(this.planets, this.pad.x, this.pad.z, v.vx, v.vz, 0, this.bounds);
  }
  /** Fire the rocket from the pad. */
  launch() {
    this.flight = this._newFlight();
    this.interstate = this.highway ? new InterstateRun(this.moving, this.pad.speed, this.extra, this.supper, this.night) : null;
    this.home = this.isHome ? new HomeRun() : null;
    this.needle = this.isNeedle ? new NeedleRun(this.pad.x, this.pad.z) : null;
    this.mode = "flight";
    this.acc = 0;
    this.t = 0;
    return this;
  }
  get usingReserve() {
    return this.interstate?.reserve === 1 && this.flight?.boostReady === false;
  }
  get boostState() {
    if (!this.flight) return "ready";
    if (this.flight.burnSteps > 0) return "burning";
    if (this.flight.boostReady || this.interstate?.reserve === 1) return "ready";
    return this.flight.closePass.includes(true) ? "inside" : "spent";
  }
  boost() {
    if (this.mode !== "flight" || this.boostState !== "ready") return false;
    if (this.usingReserve) this.interstate.reserve = 0;
    this.flight.boostReady = false;
    this.flight.burnSteps = BURN_STEPS;
    return true;
  }
  /** Side thrusters: -1 (left), 0, +1 (right), relative to the rocket's heading. */
  setThrust(v) {
    this.thrust = clamp(v || 0, -1, 1);
  }
  /**
   * Advance the flight by dt seconds of real time (whole STEPs; the remainder carries over).
   * Returns the events that happened: { type: 'ring', planet, ring, inward } | { type: 'crash', planet } | { type: 'lost' | 'escaped' }.
   */
  step(dt) {
    const events = [];
    if (this.mode !== "flight" || !this.flight) return events;
    this.acc += Math.min(Math.max(dt, 0), 0.1);
    const f = this.flight;
    f.thrust = this.thrust;
    while (this.acc >= STEP && !f.done) {
      if (this.needle && this.needle.next < 2) {
        const x = f.x, z = f.z, speed = Math.hypot(f.vx, f.vz);
        f.substep(events);
        if (!f.done) this.needle.advance(x, z, speed, f, events);
      } else if (this.home) {
        const x = f.x, z = f.z;
        f.substep(events);
        if (!f.done) {
          this.home.advance(x, z, f, events);
          if (this.home.next === homeGates.length) {
            this.mode = "arrived";
            break;
          }
        }
      } else if (this.interstate) {
        const x = f.x, z = f.z, speed = Math.hypot(f.vx, f.vz);
        const burning = f.burnSteps > 0;
        f.substep(events);
        const goal = this.speedGoal && this.extra && this.interstate.peak < roadTarget;
        this.interstate.advance(x, z, speed, f, f.bounds, burning);
        if (goal && !f.done && this.interstate.peak >= roadTarget) {
          events.push({ type: "speedGoal", t: f.t });
        }
        if (this.supper && this.interstate.angle != null) {
          // End the visible trail and the saved flight at the exact same
          // intersection as the scanner. Keep the integrated velocity.
          const edge = events[events.length - 1];
          edge.x = f.x = f.bounds * Math.sin(this.interstate.angle);
          edge.z = f.z = -f.bounds * Math.cos(this.interstate.angle);
        }
        if (this.interstate.escaped) {
          f.done = "escaped";
          events[events.length - 1].type = "escaped";
        }
      } else f.substep(events);
      this.acc -= STEP;
    }
    this.t = f.t;
    if (f.done === "escaped") this.mode = "arrived";
    else if (f.done) this.mode = f.done === "crash" ? "crashed" : "lost";
    return events;
  }
  /** Planet positions now (edit mode shows t = 0, where the flight will begin). */
  planetPositions(t = this.t) {
    return this.planets.map((p) => pathPosition(p.path, t));
  }
  /** Rocket state for drawing: position, velocity, heading (degrees), and how hard it is turning (for banking). */
  get rocket() {
    const f = this.flight;
    if (!f) {
      const v = this.padVelocity();
      return { x: this.pad.x, z: this.pad.z, vx: v.vx, vz: v.vz, speed: this.pad.speed, heading: this.pad.angle, turn: 0, pull: this.pullAt(this.pad.x, this.pad.z, 0) };
    }
    const sp = Math.hypot(f.vx, f.vz) || 1, lat = (f.a.ax * -f.vz + f.a.az * f.vx) / sp;
    return { x: f.x, z: f.z, vx: f.vx, vz: f.vz, speed: sp, heading: Math.atan2(f.vz, f.vx) * 180 / Math.PI, turn: lat, pull: this.pullAt(f.x, f.z, f.t) };
  }
  /** Each planet's pull on a point (units/s²), and the total. */
  pullAt(x, z, t = this.t) {
    const pos = this.planetPositions(t);
    const each = this.planets.map((p, i) => {
      const d2 = (pos[i].x - x) ** 2 + (pos[i].z - z) ** 2 + SOFTENING * SOFTENING;
      return G * p.mass / d2;
    });
    return { each, total: each.reduce((a, b) => a + b, 0) };
  }
  /**
   * The predicted path: from the pad in edit mode, from the rocket in flight (without thrust).
   * Returns { points: [{x, z, t}], rings: [ring events ahead, with x/z/t], end: 'crash' | 'lost' | 'escaped' | null }.
   * `seconds` of flight; a point every `every` steps.
   */
  predict(seconds = 6, every = 6) {
    const f = this.mode === "flight" && this.flight ? this.flight.clone() : this._newFlight();
    const t0 = f.t, points = [{ x: f.x, z: f.z, t: f.t }], rings = [], ev = [];
    let phase = this.interstate?.phase, exitSpeed = null, exitAngle = null;
    const n = Math.round(seconds / STEP);
    for (let k = 1; k <= n && !f.done; k++) {
      ev.length = 0;
      const x = f.x, z = f.z, vx = f.vx, vz = f.vz, burning = f.burnSteps > 0;
      f.substep(ev);
      if (this.extra) phase = coastPhase(phase, f, burning);
      if (this.interstate && f.done === "lost") {
        exitAngle = boundaryAngle(x, z, f, f.bounds);
        if (throughExit(exitAngle, f.bounds)) {
          f.done = "escaped";
          exitSpeed = boundarySpeed(x, z, Math.hypot(vx, vz), f, f.bounds);
        }
        // Draw the actual crossing, not the last integration point beyond it.
        f.x = f.bounds * Math.sin(exitAngle);
        f.z = -f.bounds * Math.cos(exitAngle);
      }
      for (const e of ev) if (e.type === "ring") rings.push(e);
      if (k % every === 0 || f.done) points.push({ x: f.x, z: f.z, t: f.t });
    }
    return { points, rings, end: f.done, from: t0, exitSpeed, exitAngle, cleanBreak: phase === "coast" && f.done === "escaped" };
  }
  /** Index and distance of the planet nearest the rocket (for the flyby camera). */
  nearest() {
    const r = this.rocket, pos = this.planetPositions();
    let best = -1, bd = Infinity;
    pos.forEach((p, i) => {
      const d = Math.hypot(p.x - r.x, p.z - r.z) - this.planets[i].radius;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return { index: best, distance: bd };
  }
};

// src/presets.js
var PRESETS = [
  {
    id: "four-poles",
    name: "Four Poles",
    blurb: "Meridian's own layout: four voices drifting around their homes. The starter system.",
    bpm: 100,
    scale: "lydian",
    meter: 4,
    sound: "voyage",
    planets: [
      { type: "giant", path: { kind: "ellipse", cx: -32, cz: -6, rx: 7, rz: 7, period: 14, phase: 10 } },
      { type: "arp", path: { kind: "ellipse", cx: 30, cz: -26, rx: 10, rz: 10, period: 9, phase: 100 } },
      { type: "bass", path: { kind: "ellipse", cx: -14, cz: 36, rx: 5, rz: 5, period: 16, phase: 175 } },
      { type: "chime", path: { kind: "ellipse", cx: 38, cz: 22, rx: 13, rz: 13, period: -6, phase: 258 } }
    ],
    pad: { x: 6, z: 92, angle: -95.75, speed: 34.5 }
  },
  {
    id: "figure-eight-waltz",
    name: "Figure-Eight Waltz",
    blurb: "Two heavy bodies, a moon weaving a figure eight around both, and the tune in three.",
    bpm: 90,
    scale: "pentatonic",
    meter: 3,
    sound: "orbit",
    planets: [
      { type: "giant", path: { kind: "ellipse", cx: -34, cz: 0, rx: 3, rz: 3, period: 12, phase: 0 } },
      { type: "bass", path: { kind: "ellipse", cx: 34, cz: 0, rx: 3, rz: 3, period: 12, phase: 180 } },
      { type: "chime", path: { kind: "eight", cx: 0, cz: 0, rx: 62, rz: 44, period: 16, phase: 0 } },
      { type: "arp", path: { kind: "ellipse", cx: 0, cz: -62, rx: 8, rz: 4, period: 10, phase: 0 } }
    ],
    pad: { x: 0, z: 88, angle: -33.25, speed: 31.5 }
  },
  {
    id: "slingshot-cascade",
    name: "Slingshot Cascade",
    blurb: "Four planets in a chain, each swinging on a tight fast circle, so every flyby throws the rocket on.",
    bpm: 120,
    scale: "dorian",
    meter: 4,
    sound: "voyage",
    planets: [
      { type: "chime", path: { kind: "ellipse", cx: -52, cz: 40, rx: 9, rz: 9, period: 4, phase: 0 } },
      { type: "arp", path: { kind: "ellipse", cx: -18, cz: 12, rx: 11, rz: 11, period: -5, phase: 90 } },
      { type: "giant", path: { kind: "ellipse", cx: 18, cz: -16, rx: 12, rz: 12, period: 6, phase: 180 } },
      { type: "bass", path: { kind: "ellipse", cx: 52, cz: -44, rx: 9, rz: 9, period: -7, phase: 270 } }
    ],
    pad: { x: -80, z: 60, angle: -64, speed: 16.5 }
  },
  {
    id: "binary-orbit",
    name: "Binary Orbit",
    blurb: "A Chord Giant and a Bass Star circling each other, with two moons further out. Orbit the pair.",
    bpm: 100,
    scale: "pentatonic",
    meter: 4,
    sound: "orbit",
    planets: [
      { type: "giant", path: { kind: "ellipse", cx: 0, cz: 0, rx: 18, rz: 18, period: 8, phase: 0 } },
      { type: "bass", path: { kind: "ellipse", cx: 0, cz: 0, rx: 18, rz: 18, period: 8, phase: 180 } },
      { type: "arp", path: { kind: "ellipse", cx: 0, cz: 0, rx: 62, rz: 62, period: 22, phase: 45 } },
      { type: "chime", path: { kind: "ellipse", cx: 0, cz: 0, rx: 80, rz: 80, period: -15, phase: 200 } }
    ],
    pad: { x: -46, z: 79.7, angle: 345, speed: 16 }
  },
  {
    id: "long-tide",
    name: "Long Tide",
    blurb: "Three slow ellipses and a Chime Moon drifting across the middle. A small turn after launch brings the bass in early.",
    bpm: 80,
    scale: "dorian",
    meter: 4,
    sound: "voyage",
    planets: [
      { type: "giant", path: { kind: "ellipse", cx: -26, cz: 27, rx: 15, rz: 4, period: 35, phase: 130 } },
      { type: "chime", path: { kind: "drift", cx: 0, cz: 0, rx: 17, bearing: -32, period: 28, phase: 15 } },
      { type: "arp", path: { kind: "ellipse", cx: 31, cz: -28, rx: 7, rz: 13, period: -24, phase: 80 } },
      { type: "bass", path: { kind: "ellipse", cx: 36, cz: 28, rx: 9, rz: 4, period: 31, phase: 140 } }
    ],
    pad: { x: -82, z: 60, angle: 10.5, speed: 21 }
  }
];
PRESETS.unshift({
  "name": "Heavy Tide",
  "bpm": 80,
  "scale": "dorian",
  "meter": 4,
  "sound": "voyage-reed",
  "planets": [
    {
      "type": "giant",
      "mass": 5,
      "radius": 11.832911524481828,
      "path": {
        "kind": "ellipse",
        "cx": -26,
        "cz": 27,
        "rx": 15,
        "rz": 4,
        "period": 35,
        "phase": 130
      }
    },
    {
      "type": "chime",
      "mass": 0.45,
      "radius": 3.5,
      "path": {
        "kind": "drift",
        "cx": 0,
        "cz": 0,
        "rx": 17,
        "rz": 0,
        "period": 28,
        "phase": 15,
        "bearing": -32
      }
    },
    {
      "type": "arp",
      "mass": 5,
      "radius": 9.939022874158859,
      "path": {
        "kind": "ellipse",
        "cx": 31,
        "cz": -28,
        "rx": 7,
        "rz": 13,
        "period": -24,
        "phase": 80
      }
    },
    {
      "type": "bass",
      "mass": 5,
      "radius": 9.099103137009699,
      "path": {
        "kind": "ellipse",
        "cx": 36,
        "cz": 28,
        "rx": 9,
        "rz": 4,
        "period": 31,
        "phase": 140
      }
    }
  ],
  "pad": {
    "x": -82,
    "z": 60,
    "angle": 7.3,
    "speed": 23.1
  },
  "blurb": "80 BPM. Launch and coast, or steer to play another line.",
  "id": "heavy-tide"
});
PRESETS.push({
  "name": "Thread the Needle",
  "id": "thread-the-needle",
  "sound": "voyage-reed",
  "bpm": 110,
  "meter": 4,
  "scale": "dorian",
  "blurb": "Skim the Bass Star. Clear the amber arch, then the mint arch. Your speed at the second gate scores.",
  "planets": [
    {
      "type": "chime",
      "mass": 0.45,
      "radius": 3.5,
      "path": {
        "kind": "ellipse",
        "cx": -60,
        "cz": 48,
        "rx": 5,
        "rz": 5,
        "period": 16,
        "phase": 20
      }
    },
    {
      "type": "arp",
      "mass": 1.1,
      "radius": 6,
      "path": {
        "kind": "ellipse",
        "cx": -36,
        "cz": -42,
        "rx": 7,
        "rz": 7,
        "period": 16,
        "phase": 45
      }
    },
    {
      "type": "giant",
      "mass": 2.2,
      "radius": 9,
      "path": {
        "kind": "ellipse",
        "cx": 45,
        "cz": 58,
        "rx": 5,
        "rz": 5,
        "period": 18,
        "phase": 30
      }
    },
    {
      "type": "bass",
      "mass": 6.15,
      "radius": 9.74915461816497,
      "path": {
        "kind": "ellipse",
        "cx": 2,
        "cz": -4,
        "rx": 12,
        "rz": 12,
        "period": 5,
        "phase": 180
      }
    }
  ],
  "pad": {
    "x": -90,
    "z": 8,
    "angle": -31,
    "speed": 21
  }
});
PRESETS.push(homePreset);
PRESETS.push(highwayPreset(false, makePlanet, setMass), highwayPreset(true, makePlanet, setMass));
PRESETS.push(openPreset(10, makePlanet, setMass), openPreset(15, makePlanet, setMass));
var DEFAULT_PRESET = PRESETS[0];

// meridian/browser-hygiene.ts
function primeAudioSession() {
  if (typeof navigator === "undefined") return;
  try {
    const session = navigator.audioSession;
    if (session && session.type !== "playback") session.type = "playback";
  } catch {
  }
}
function resumeAudio(ctx) {
  if (!ctx || !(ctx instanceof AudioContext)) return Promise.resolve();
  primeAudioSession();
  const state = ctx.state;
  if (state === "suspended" || state === "interrupted") {
    return ctx.resume().catch(() => void 0);
  }
  return Promise.resolve();
}
function installAudioUnlock(getCtx) {
  if (typeof window === "undefined") return () => {
  };
  const handler = () => {
    void resumeAudio(getCtx());
  };
  const events = ["pointerup", "touchend", "click", "keydown"];
  for (const e of events) window.addEventListener(e, handler, { capture: true, passive: true });
  const onVisible = () => {
    if (document.visibilityState === "visible") handler();
  };
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("pageshow", handler);
  return () => {
    for (const e of events) window.removeEventListener(e, handler, { capture: true });
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("pageshow", handler);
  };
}

// meridian/modulate.ts
var SHARED_RATE = 0.08;
var DIST_NORM = 1.7;
var AXIS_NORM = 1.2;
var BRIGHTNESS_TRACK_ONSET = 72;
function clamp2(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}
function clampDisc(x, y, r = 0.94) {
  const m = Math.hypot(x, y);
  if (m <= r || m === 0) return { x, y };
  const s = r / m;
  return { x: x * s, y: y * s };
}
function signalsFrom(voiceX, voiceY, stoneX, stoneY) {
  const dx = stoneX - voiceX;
  const dy = voiceY - stoneY;
  return {
    distance: clamp2(Math.hypot(dx, dy) / DIST_NORM, 0, 1),
    across: clamp2(dx / AXIS_NORM, -1, 1),
    height: clamp2(dy / AXIS_NORM, -1, 1),
    angle: Math.atan2(dy, dx) / Math.PI
  };
}
function sourceRaw(source, sig, invert) {
  let raw;
  if (source === "distance") raw = sig.distance;
  else if (source === "height") raw = (sig.height + 1) / 2;
  else if (source === "across") raw = (sig.across + 1) / 2;
  else raw = (sig.angle + 1) / 2;
  return invert ? 1 - raw : raw;
}
function brightnessTrackScale(midi, amount) {
  if (!Number.isFinite(amount) || amount === 0 || !Number.isFinite(midi)) return 1;
  if (midi <= BRIGHTNESS_TRACK_ONSET) return 1;
  return 2 ** ((midi - BRIGHTNESS_TRACK_ONSET) / 12 * amount);
}
function applyBinding(binding, sig) {
  const raw = sourceRaw(binding.source, sig, binding.invert);
  return 0.5 + (raw - 0.5) * clamp2(binding.depth, 0, 1);
}
function motionOffset(layer, t, drift, independence) {
  const d = clamp2(drift, 0, 1);
  const ind = clamp2(independence, 0, 1);
  const indAng = t * layer.orbitRate * Math.PI * 2 + layer.orbitPhase;
  const syncAng = t * SHARED_RATE * Math.PI * 2;
  const ix = Math.cos(indAng) * layer.orbit * d;
  const iy = Math.sin(indAng) * layer.orbit * d;
  const sx = Math.cos(syncAng) * 0.18 * d;
  const sy = Math.sin(syncAng) * 0.18 * d;
  return {
    x: sx * (1 - ind) + ix * ind,
    y: sy * (1 - ind) + iy * ind
  };
}
function layerPosition(homeX, homeY, layer, t, drift, independence) {
  const off = motionOffset(layer, t, drift, independence);
  return clampDisc(homeX + off.x, homeY + off.y, 0.94);
}
function voiceParams(layer, edit, sig) {
  const brightness = applyBinding(edit.brightness, sig);
  const complexity = applyBinding(edit.complexity, sig);
  const stereo = applyBinding(edit.stereo, sig);
  const track = edit.ratio / Math.max(0.01, layer.ratio);
  const cutoff = clamp2(layer.cutoff * track * Math.pow(2, (brightness - 0.5) * 3.4), 90, 14e3);
  const index = clamp2(layer.index * Math.pow(2, (complexity - 0.5) * 3.2), 0, 14);
  const drive = clamp2(layer.drive + (complexity - 0.5) * edit.complexity.depth * 1.15, 0.04, 1.55);
  const pan = clamp2(
    layer.pan * (1 - edit.stereo.depth) + (stereo * 2 - 1) * edit.stereo.depth,
    -1,
    1
  );
  return {
    cutoff,
    index,
    drive,
    pan,
    q: layer.q,
    level: edit.level,
    ratio: edit.ratio,
    modRatio: edit.modRatio,
    detune: layer.detune,
    brightness,
    complexity,
    stereo,
    // Filled in by loudnessLift(), which needs all four voices at once.
    lift: 0
  };
}
var LOUDNESS_RANGE_DB = 11;
var PROXIMITY_WIDTH = 0.5 / DIST_NORM;
function loudnessReading(binding, sig) {
  if (binding.source === "distance") {
    const near = Math.exp(-((sig.distance / PROXIMITY_WIDTH) ** 2));
    return binding.invert ? near : 1 - near;
  }
  return sourceRaw(binding.source, sig, binding.invert);
}
function lowpassCoeffs(cutoff, q, sampleRate) {
  const w0 = 2 * Math.PI * Math.min(Math.max(cutoff, 10), sampleRate * 0.45) / sampleRate;
  const alpha = Math.sin(w0) / (2 * Math.max(0.05, q));
  const cos = Math.cos(w0);
  const b0 = (1 - cos) / 2;
  const b1 = 1 - cos;
  const b2 = (1 - cos) / 2;
  const a0 = 1 + alpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: -2 * cos / a0, a2: (1 - alpha) / a0 };
}
function shaperMakeup(drive) {
  const predicted = Math.tanh(2.4 * Math.min(drive, 1.25)) / Math.tanh(2.4);
  return 0.58 / Math.max(0.08, predicted);
}
function voiceBodyPower(layer, midi, sampleRate, brightnessTrack = 0) {
  const rate = Number.isFinite(sampleRate) && sampleRate > 8e3 ? sampleRate : 48e3;
  const ceiling = rate * 0.45;
  const freq = Math.min(
    ceiling,
    440 * Math.pow(2, (midi - 69) / 12) * layer.ratio * Math.pow(2, layer.detune / 1200)
  );
  const modFreq = Math.min(ceiling, freq * layer.modRatio);
  const index = Math.min(layer.index, Math.max(0, (ceiling - freq) / Math.max(1, modFreq) - 1));
  const dev = index * modFreq;
  const k = 2.4;
  const norm = Math.tanh(k);
  const makeup = shaperMakeup(layer.drive);
  const scale = brightnessTrackScale(midi, brightnessTrack);
  const cutoff = scale === 1 ? layer.cutoff : clamp2(layer.cutoff * scale, 90, 14e3);
  const { b0, b1, b2, a1, a2 } = lowpassCoeffs(cutoff, layer.q, rate);
  const dMod = 2 * Math.PI * modFreq / rate;
  let phaseC = 0;
  let phaseM = 0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  const warmup = 512;
  const n = 2048;
  let power = 0;
  for (let i = 0; i < warmup + n; i += 1) {
    const f = freq + dev * Math.sin(phaseM);
    phaseM += dMod;
    phaseC += 2 * Math.PI * f / rate;
    let s = Math.sin(phaseC) * layer.drive;
    s = Math.tanh(k * s) / norm * makeup;
    const y = b0 * s + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = s;
    y2 = y1;
    y1 = y;
    if (i >= warmup) power += y * y;
  }
  return power / n;
}
function loudnessWeights(patchId, layers2, notes, sampleRate, brightnessTrack = 0) {
  const shaped = patchId === "reed" && notes.length > 0;
  return layers2.map((layer) => {
    const base = layer.level * pitchTilt(layer.ratio);
    if (!shaped || !Number.isFinite(base) || base === 0) return base;
    let power = 0;
    for (const midi of notes) power += voiceBodyPower(layer, midi, sampleRate, brightnessTrack);
    return base * Math.sqrt(power);
  });
}
function loudnessLift(bindings, sigs, weights) {
  const depth = bindings.map((binding) => clamp2(binding.depth, 0, 1) || 0);
  if (depth.every((d) => d === 0)) return depth.map(() => 0);
  const tilt = bindings.map(
    (binding, i) => -LOUDNESS_RANGE_DB * (1 - loudnessReading(binding, sigs[i]))
  );
  let num = 0;
  let den = 0;
  weights.forEach((weight, i) => {
    const power = Number.isFinite(weight) ? weight * weight : 0;
    num += power * Math.pow(10, tilt[i] / 10);
    den += power;
  });
  const centre = num > 0 && den > 0 ? 10 * Math.log10(num / den) : 0;
  return depth.map((d, i) => d === 0 ? 0 : d * (tilt[i] - centre));
}

// meridian/engine.ts
var VOICE_SCALE = 0.155;
var STEAL_FADE = 0.02;
var MIX_SLOTS = 80;
function midiHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
function makeCurve() {
  const n = 2048;
  const k = 2.4;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i += 1) {
    const x = i / (n - 1) * 2 - 1;
    curve[i] = Math.tanh(k * x) / norm;
  }
  return curve;
}
function holdAt(param, now) {
  const raw = param.value;
  const start = Number.isFinite(raw) && raw > 0 ? raw : 1e-4;
  param.cancelScheduledValues(now);
  param.setValueAtTime(start, now);
}
function makeSafetyCurve() {
  const n = 4096;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i += 1) {
    const x = (i / (n - 1) * 2 - 1) * 2;
    const a = Math.abs(x);
    const y = a < 0.8 ? a : 0.8 + 0.09 * Math.tanh((a - 0.8) / 0.09);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}
function pitchTilt(ratio) {
  return Math.min(1, Math.pow(Math.max(ratio, 0.01), -0.25));
}
function makeupFor(drive) {
  const predicted = Math.tanh(2.4 * Math.min(drive, 1.25)) / Math.tanh(2.4);
  return 0.58 / Math.max(0.08, predicted);
}
var REVERB_IMPULSE_SECONDS = 2.5;
function makeImpulse(ctx, random = Math.random) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * REVERB_IMPULSE_SECONDS);
  const buffer = ctx.createBuffer(2, length, rate);
  const taps = [0.013, 0.027, 0.041, 0.059, 0.079, 0.103];
  const gains = [0.55, 0.42, 0.34, 0.26, 0.18, 0.12];
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let low = 0;
    for (let i = 0; i < length; i += 1) {
      const n = random() * 2 - 1;
      low += 0.18 * (n - low);
      const decay = Math.pow(1 - i / length, 2.6);
      data[i] = low * decay * (channel === 0 ? 1 : 0.92);
    }
    for (let t = 0; t < taps.length; t += 1) {
      const at = Math.floor((taps[t] + channel * 3e-3) * rate);
      if (at < length) data[at] += gains[t] * (channel === 0 ? 1 : 0.8);
    }
  }
  return buffer;
}
var MeridianEngine = class {
  constructor(random) {
    __publicField(this, "ctx", null);
    __publicField(this, "voiceCount", 0);
    __publicField(this, "outputLevel", 0);
    __publicField(this, "curve", null);
    __publicField(this, "dry", null);
    __publicField(this, "send", null);
    __publicField(this, "wet", null);
    __publicField(this, "master", null);
    __publicField(this, "convolver", null);
    __publicField(this, "analyser", null);
    __publicField(this, "time", new Uint8Array(512));
    __publicField(this, "voices", []);
    __publicField(this, "attack", 0.02);
    __publicField(this, "release", 0.4);
    __publicField(this, "lastMaster", -1);
    __publicField(this, "lastMix", -1);
    __publicField(this, "brightnessTrack", 0);
    __publicField(this, "failure", null);
    __publicField(this, "mixSlots", []);
    __publicField(this, "slotFree", []);
    /** Live contexts keep Math.random. Offline export passes a seeded stream. */
    __publicField(this, "random", Math.random);
    if (random) this.random = random;
  }
  get state() {
    return this.failure ?? this.ctx?.state ?? "pending";
  }
  async resume() {
    if (typeof window === "undefined") return;
    try {
      if (this.ctx?.state === "closed") this.dispose();
      if (!this.ctx) this.build();
      this.failure = null;
    } catch {
      this.failure = "unavailable";
      return;
    }
    await resumeAudio(this.ctx);
  }
  sync(notes, layers2, patch, master, brightnessTrack = 0, gainFor) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.attack = patch.attack;
    this.release = patch.release;
    this.updateMix(patch, master, brightnessTrack, now);
    this.reconcile(notes.slice(0, 5), now);
    if (gainFor) {
      for (const voice of this.voices) if (!voice.releasing) voice.keyGain = gainFor(voice.midi);
    }
    this.push(layers2, now);
    this.voiceCount = this.voices.length;
    this.readLevel();
  }
  /** Offline automation between chord changes. The voice graph stays connected until audio reaches its release boundary. */
  automateAt(time, layers2, patch, master, brightnessTrack) {
    this.updateMix(patch, master, brightnessTrack, time);
    this.push(layers2, time);
  }
  needsReleaseCleanup(time) {
    return this.voices.some((voice) => voice.releasing && time > voice.releaseAt);
  }
  updateMix(patch, master, brightnessTrack, now) {
    this.brightnessTrack = Number.isFinite(brightnessTrack) ? brightnessTrack : 0;
    this.setMix(patch.reverb, now);
    const m = Math.max(0, Math.min(1, master));
    if (Math.abs(m - this.lastMaster) > 1e-3) {
      if (this.lastMaster < 0) this.master?.gain.setValueAtTime(m, now);
      else this.master?.gain.setTargetAtTime(m, now, 0.04);
      this.lastMaster = m;
    }
  }
  /** Schedule note-offs even while requestAnimationFrame is paused in a hidden tab. */
  releaseAbsentNotes(notes) {
    if (!this.ctx) return;
    const keep = new Set(notes);
    const now = this.ctx.currentTime;
    for (const voice of this.voices) {
      if (!keep.has(voice.midi) && !voice.releasing) this.releaseVoice(voice, now);
    }
  }
  /**
   * Build the same graph in a context the caller owns (an OfflineAudioContext).
   * `random` fills the reverb impulse. Omit it to keep the current stream.
   */
  mount(ctx, random) {
    if (random) this.random = random;
    this.install(ctx);
  }
  /** Replace the reverb impulse. Live playback calls this when a stored seed is in use. */
  reseed(random) {
    this.random = random;
    if (this.convolver && this.ctx) this.convolver.buffer = makeImpulse(this.ctx, this.random);
  }
  dispose() {
    const now = this.ctx?.currentTime ?? 0;
    for (const voice of this.voices) this.disposeVoice(voice, now);
    this.voices = [];
    const ctx = this.ctx;
    if (ctx && ctx.state !== "closed" && typeof ctx.close === "function") {
      void ctx.close().catch(() => void 0);
    }
    this.ctx = null;
    this.voiceCount = 0;
    this.outputLevel = 0;
    this.lastMaster = -1;
    this.lastMix = -1;
    this.analyser = null;
    this.master = null;
    this.dry = null;
    this.wet = null;
    this.send = null;
    this.convolver = null;
    this.mixSlots = [];
    this.slotFree = [];
  }
  build() {
    this.install(new AudioContext());
  }
  install(ctx) {
    this.ctx = ctx;
    this.curve = makeCurve();
    const dry = ctx.createGain();
    const send = ctx.createGain();
    const wet = ctx.createGain();
    const sum = ctx.createGain();
    const hip = ctx.createBiquadFilter();
    hip.type = "highpass";
    hip.frequency.value = 28;
    hip.Q.value = 0.7;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 8e-3;
    comp.release.value = 0.2;
    const master = ctx.createGain();
    master.gain.value = 0.8;
    const colour = ctx.createBiquadFilter();
    colour.type = "lowpass";
    colour.frequency.value = 7200;
    const convolver = ctx.createConvolver();
    convolver.normalize = true;
    convolver.buffer = makeImpulse(ctx, this.random);
    const safetyIn = ctx.createGain();
    safetyIn.gain.value = 0.5;
    const safety = ctx.createWaveShaper();
    safety.curve = makeSafetyCurve();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.65;
    dry.gain.value = 1;
    wet.gain.value = 0;
    send.gain.value = 0.9;
    dry.connect(sum);
    send.connect(colour);
    colour.connect(convolver);
    convolver.connect(wet);
    wet.connect(sum);
    sum.connect(hip);
    hip.connect(comp);
    comp.connect(master);
    master.connect(safetyIn);
    safetyIn.connect(safety);
    safety.connect(analyser);
    analyser.connect(ctx.destination);
    this.mixSlots = [];
    this.slotFree = [];
    let previous = null;
    for (let i = 0; i < MIX_SLOTS; i += 1) {
      const slot = ctx.createGain();
      slot.gain.value = 1;
      if (previous) previous.connect(slot);
      this.mixSlots.push(slot);
      this.slotFree.push(true);
      previous = slot;
    }
    previous?.connect(dry);
    previous?.connect(send);
    this.dry = dry;
    this.send = send;
    this.wet = wet;
    this.master = master;
    this.convolver = convolver;
    this.analyser = analyser;
  }
  setMix(mix, now) {
    const m = Math.max(0, Math.min(1, mix));
    if (Math.abs(m - this.lastMix) < 1e-3) return;
    this.lastMix = m;
    this.dry?.gain.setTargetAtTime(Math.cos(m * Math.PI / 2), now, 0.06);
    this.wet?.gain.setTargetAtTime(Math.sin(m * Math.PI / 2), now, 0.06);
  }
  reconcile(notes, now) {
    const want = new Set(notes);
    for (const voice of this.voices) {
      if (!want.has(voice.midi) && !voice.releasing) this.releaseVoice(voice, now);
      if (want.has(voice.midi) && voice.releasing) this.reattack(voice, now);
    }
    for (const midi of notes) {
      for (let layer = 0; layer < 4; layer += 1) {
        const exists = this.voices.some((voice) => voice.midi === midi && voice.layer === layer);
        if (!exists) this.spawn(midi, layer, now);
      }
    }
    this.voices = this.voices.filter((voice) => {
      if (voice.releasing && now > voice.releaseAt) {
        this.disposeVoice(voice, now);
        return false;
      }
      return true;
    });
    if (this.voices.length > 40) {
      const extras = this.voices.filter((voice) => voice.releasing).slice(0, this.voices.length - 40);
      for (const voice of extras) this.disposeVoice(voice, now, STEAL_FADE);
      this.voices = this.voices.filter((voice) => !extras.includes(voice));
    }
  }
  spawn(midi, layer, now) {
    const ctx = this.ctx;
    if (!ctx || !this.curve || !this.dry || !this.send) return;
    const carrier = ctx.createOscillator();
    const mod = ctx.createOscillator();
    carrier.type = "sine";
    mod.type = "sine";
    const modGain = ctx.createGain();
    modGain.gain.value = 0;
    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    const drive = ctx.createGain();
    drive.gain.value = 0;
    const shaper = ctx.createWaveShaper();
    shaper.curve = this.curve;
    shaper.oversample = "2x";
    const makeup = ctx.createGain();
    carrier.connect(drive);
    drive.connect(shaper);
    shaper.connect(makeup);
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    makeup.connect(filter);
    const panner = ctx.createStereoPanner();
    filter.connect(panner);
    const env = ctx.createGain();
    env.gain.value = 1e-4;
    const level = ctx.createGain();
    level.gain.value = 0;
    panner.connect(env);
    env.connect(level);
    const slot = this.takeSlot();
    if (slot) level.connect(slot);
    const freq = midiHz(midi);
    carrier.frequency.setValueAtTime(freq, now);
    mod.frequency.setValueAtTime(freq, now);
    carrier.start(now);
    mod.start(now);
    const attack = Math.max(4e-3, this.attack);
    env.gain.setValueAtTime(1e-4, now);
    env.gain.exponentialRampToValueAtTime(1, now + attack);
    this.voices.push({
      midi,
      keyGain: 1,
      layer,
      carrier,
      mod,
      modGain,
      drive,
      shaper,
      makeup,
      filter,
      panner,
      env,
      level,
      slot,
      releasing: false,
      releaseAt: 0,
      last: {}
    });
  }
  reattack(voice, now) {
    voice.releasing = false;
    const env = voice.env.gain;
    holdAt(env, now);
    env.exponentialRampToValueAtTime(1, now + Math.max(4e-3, this.attack));
  }
  releaseVoice(voice, now) {
    voice.releasing = true;
    const rel = Math.max(0.03, this.release);
    voice.releaseAt = now + rel + 0.04;
    const env = voice.env.gain;
    holdAt(env, now);
    env.exponentialRampToValueAtTime(1e-4, now + rel);
  }
  /** Stop a voice. With `fade` > 0 it ramps to silence first (used when stealing over the cap). */
  disposeVoice(voice, now, fade = 0) {
    const end = now + fade;
    const cut = () => {
      voice.carrier.onended = null;
      this.freeSlot(voice.slot);
      voice.slot = null;
      for (const node of [
        voice.carrier,
        voice.mod,
        voice.modGain,
        voice.drive,
        voice.shaper,
        voice.makeup,
        voice.filter,
        voice.panner,
        voice.env,
        voice.level
      ])
        node.disconnect();
    };
    if (fade > 0) {
      holdAt(voice.env.gain, now);
      voice.env.gain.linearRampToValueAtTime(0, end);
    }
    try {
      voice.carrier.stop(end);
      voice.mod.stop(end);
      if (fade === 0) cut();
      else voice.carrier.onended = cut;
    } catch {
      cut();
    }
  }
  takeSlot() {
    const index = this.slotFree.indexOf(true);
    if (index >= 0) {
      this.slotFree[index] = false;
      return this.mixSlots[index];
    }
    const ctx = this.ctx;
    const tail = this.mixSlots[this.mixSlots.length - 1];
    const prev = this.mixSlots[this.mixSlots.length - 2];
    if (!ctx || !tail || !prev) return null;
    const slot = ctx.createGain();
    slot.gain.value = 1;
    prev.disconnect(tail);
    prev.connect(slot);
    slot.connect(tail);
    this.mixSlots.splice(this.mixSlots.length - 1, 0, slot);
    this.slotFree.splice(this.slotFree.length - 1, 0, false);
    return slot;
  }
  freeSlot(slot) {
    if (!slot) return;
    const index = this.mixSlots.indexOf(slot);
    if (index >= 0) this.slotFree[index] = true;
  }
  push(layers2, now) {
    for (const voice of this.voices) {
      const layer = layers2[voice.layer];
      if (!layer) continue;
      const ceiling = (this.ctx?.sampleRate ?? 44100) * 0.45;
      const freq = Math.min(
        ceiling,
        midiHz(voice.midi) * layer.ratio * Math.pow(2, layer.detune / 1200)
      );
      const modFreq = Math.min(ceiling, freq * layer.modRatio);
      this.approach(voice, "freq", voice.carrier.frequency, freq, now, 0.03, 0.4);
      this.approach(voice, "mod", voice.mod.frequency, modFreq, now, 0.03, 0.4);
      const index = Math.min(layer.index, Math.max(0, (ceiling - freq) / Math.max(1, modFreq) - 1));
      this.approach(voice, "idx", voice.modGain.gain, index * modFreq, now, 0.045, 0.5);
      this.approach(voice, "drv", voice.drive.gain, layer.drive, now, 0.04, 8e-3);
      this.approach(voice, "mk", voice.makeup.gain, makeupFor(layer.drive), now, 0.04, 0.01);
      const scale = brightnessTrackScale(voice.midi, this.brightnessTrack);
      const cutoff = scale === 1 ? layer.cutoff : clamp2(layer.cutoff * scale, 90, 14e3);
      this.approach(voice, "cut", voice.filter.frequency, cutoff, now, 0.04, 4);
      this.approach(voice, "q", voice.filter.Q, layer.q, now, 0.05, 0.02);
      this.approach(voice, "pan", voice.panner.pan, layer.pan, now, 0.04, 0.01);
      this.approach(
        voice,
        "lvl",
        voice.level.gain,
        layer.level * pitchTilt(layer.ratio) * VOICE_SCALE * voice.keyGain,
        now,
        0.05,
        2e-3
      );
    }
  }
  approach(voice, key, param, value, now, tau, eps) {
    if (!Number.isFinite(value)) return;
    const prev = voice.last[key];
    if (prev !== void 0 && Math.abs(prev - value) < eps) return;
    voice.last[key] = value;
    if (prev === void 0) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, tau);
  }
  readLevel() {
    if (!this.analyser) return;
    this.analyser.getByteTimeDomainData(this.time);
    let sum = 0;
    for (let i = 0; i < this.time.length; i += 1) {
      const v = (this.time[i] - 128) / 128;
      sum += v * v;
    }
    const rms = Math.sqrt(sum / this.time.length);
    this.outputLevel = this.outputLevel * 0.75 + rms * 0.25;
  }
};

// meridian/patches.ts
function bind(source, depth, invert = false) {
  return { source, depth, invert };
}
var ORBIT = [
  { orbit: 0.13, orbitRate: 0.06, orbitPhase: 0.2 },
  { orbit: 0.2, orbitRate: 0.13, orbitPhase: 1.7 },
  { orbit: 0.16, orbitRate: 0.09, orbitPhase: 3.05 },
  { orbit: 0.24, orbitRate: 0.17, orbitPhase: 4.5 }
];
function layers(seeds, brightness, complexity, stereo) {
  const names = ["I", "II", "III", "IV"];
  return seeds.map((seed, i) => ({
    name: names[i],
    ...seed,
    modRatio: seed.modRatio ?? 1,
    ...ORBIT[i],
    brightness: { ...brightness },
    complexity: { ...complexity },
    stereo: { ...stereo },
    // The stone -> level binding ships off in every patch so existing sound is unchanged.
    loudness: bind("distance", 0, true)
  }));
}
var PATCHES = [
  {
    id: "still",
    name: "Still",
    blurb: "Dry harmonic series, polite at rest. Bring the stone to a voice to open its partial; higher is richer.",
    attack: 0.02,
    // Seconds to the -80 dB floor. At 0.9 s the note is about -8.9 dB after 100 ms.
    release: 0.9,
    reverb: 0,
    drift: 0,
    independence: 0,
    brightnessTrack: 0,
    layers: layers(
      [
        // Cutoffs sit near the upper partials and the bindings are deeper than before, so the
        // stone audibly opens/closes the top of the stack (it used to sweep a filter over pure sines).
        {
          ratio: 1,
          index: 0.5,
          drive: 0.05,
          cutoff: 700,
          q: 0.6,
          pan: -0.08,
          level: 1,
          detune: -1,
          homeX: -0.28,
          homeY: -0.06
        },
        {
          ratio: 2,
          index: 0.4,
          drive: 0.045,
          cutoff: 760,
          q: 0.6,
          pan: 0.02,
          level: 0.72,
          detune: 1,
          homeX: 0.26,
          homeY: -0.22
        },
        {
          ratio: 3,
          index: 0.3,
          drive: 0.04,
          cutoff: 950,
          q: 0.55,
          pan: -0.02,
          level: 0.55,
          detune: -2,
          homeX: -0.14,
          homeY: 0.32
        },
        {
          ratio: 4,
          index: 0.24,
          drive: 0.04,
          cutoff: 1100,
          q: 0.5,
          pan: 0.12,
          level: 0.42,
          detune: 2,
          homeX: 0.34,
          homeY: 0.18
        }
      ],
      bind("distance", 0.75, true),
      bind("height", 0.65, false),
      bind("across", 0.45, false)
    )
  },
  {
    id: "quartet",
    name: "Quartet",
    blurb: "Consonant four-part. Nearer is brighter, higher is richer, and sideways motion moves the image.",
    attack: 0.05,
    release: 1.05,
    reverb: 0.2,
    drift: 0.16,
    independence: 0.18,
    brightnessTrack: 0,
    layers: layers(
      [
        {
          ratio: 1,
          index: 0.48,
          drive: 0.1,
          cutoff: 900,
          q: 0.7,
          pan: -0.2,
          level: 0.95,
          detune: -4,
          homeX: -0.46,
          homeY: -0.34
        },
        {
          ratio: 1.5,
          index: 0.36,
          drive: 0.08,
          cutoff: 1200,
          q: 0.7,
          pan: 0.15,
          level: 0.8,
          detune: 3,
          homeX: 0.46,
          homeY: -0.34
        },
        {
          ratio: 2,
          index: 0.42,
          drive: 0.09,
          cutoff: 1500,
          q: 0.65,
          pan: -0.12,
          level: 0.66,
          detune: -2,
          homeX: -0.4,
          homeY: 0.38
        },
        {
          ratio: 3,
          index: 0.22,
          drive: 0.06,
          cutoff: 2e3,
          q: 0.6,
          pan: 0.18,
          level: 0.5,
          detune: 5,
          homeX: 0.4,
          homeY: 0.36
        }
      ],
      bind("distance", 0.82, true),
      bind("height", 0.75, false),
      bind("across", 0.8, false)
    )
  },
  {
    id: "reed",
    name: "Reed",
    blurb: "Waveshaping forward. Approach a voice and it grows a reed; step back and it thins toward a sine.",
    attack: 8e-3,
    // Seconds to the -80 dB floor. At 0.8 s the note is -10 dB after 100 ms.
    release: 0.8,
    reverb: 0.07,
    drift: 0,
    independence: 0,
    // Half an octave of filter per octave above C5. Reed's cutoffs sit near 1 kHz, so a high
    // chord otherwise falls through the filter and what remains is a thin bright residue.
    brightnessTrack: 0.5,
    layers: layers(
      [
        {
          ratio: 1,
          index: 1.05,
          drive: 0.62,
          cutoff: 640,
          q: 1.35,
          pan: -0.35,
          level: 0.82,
          detune: -2,
          homeX: -0.62,
          homeY: 0.08
        },
        {
          ratio: 2,
          index: 1.35,
          drive: 0.85,
          cutoff: 820,
          q: 1.4,
          pan: -0.1,
          level: 0.86,
          detune: 2,
          homeX: -0.22,
          homeY: -0.08
        },
        {
          ratio: 3,
          index: 0.85,
          drive: 0.5,
          cutoff: 760,
          q: 1.25,
          pan: 0.12,
          level: 0.74,
          detune: -6,
          homeX: 0.18,
          homeY: 0.06
        },
        {
          ratio: 1,
          index: 1.6,
          drive: 0.95,
          cutoff: 980,
          q: 1.45,
          pan: 0.36,
          level: 0.7,
          detune: 6,
          homeX: 0.58,
          homeY: -0.1
        }
      ],
      bind("height", 0.55, false),
      bind("distance", 0.95, true),
      bind("across", 0.45, false)
    )
  },
  {
    id: "bell",
    name: "Bell",
    blurb: "Harmonic bell for a chord or a line. The stone still opens the upper partials.",
    attack: 4e-3,
    release: 2.6,
    reverb: 0.3,
    drift: 0.4,
    independence: 0.35,
    // Half an octave darker per octave above C5. Hymn's cutoffs sit on the low
    // partials; the darkening keeps a high chord from opening them all the way.
    brightnessTrack: -0.5,
    layers: layers(
      [
        // Hymn. Carriers 1–2–3–4 and modulators at 1, so the partials stay on the
        // harmonic series. Detune, drive, Q, pan and the angle/across bindings are
        // the ones Jingle inherits; changing them would change Jingle.
        {
          ratio: 1,
          modRatio: 1,
          index: 0.9,
          drive: 0.12,
          cutoff: 1500,
          q: 0.85,
          pan: 0,
          level: 0.9,
          detune: 0,
          homeX: -0.18,
          homeY: 0.06
        },
        {
          ratio: 2,
          modRatio: 1,
          index: 0.55,
          drive: 0.14,
          cutoff: 2100,
          q: 0.8,
          pan: -0.25,
          level: 0.58,
          detune: 4,
          homeX: 0.26,
          homeY: -0.16
        },
        {
          ratio: 3,
          modRatio: 1,
          index: 0.32,
          drive: 0.1,
          cutoff: 2700,
          q: 0.75,
          pan: 0.22,
          level: 0.36,
          detune: -3,
          homeX: -0.34,
          homeY: -0.4
        },
        {
          ratio: 4,
          modRatio: 1,
          index: 0.2,
          drive: 0.1,
          cutoff: 3300,
          q: 0.7,
          pan: 0.05,
          level: 0.22,
          detune: 6,
          homeX: 0.16,
          homeY: 0.46
        }
      ],
      bind("distance", 0.5, true),
      bind("angle", 0.9, false),
      bind("across", 0.85, false)
    )
  },
  {
    id: "current",
    name: "Current",
    blurb: "Dark and already free. Each voice drifts on its own clock; pull independence back to lock the figure.",
    attack: 0.22,
    release: 3.2,
    reverb: 0.5,
    drift: 0.72,
    independence: 0.88,
    brightnessTrack: 0,
    layers: layers(
      [
        {
          ratio: 1,
          index: 0.35,
          drive: 0.08,
          cutoff: 420,
          q: 0.55,
          pan: -0.15,
          level: 0.95,
          detune: 0,
          homeX: -0.5,
          homeY: -0.42
        },
        {
          ratio: 2.01,
          index: 0.55,
          drive: 0.12,
          cutoff: 700,
          q: 0.5,
          pan: 0.2,
          level: 0.8,
          detune: 7,
          homeX: 0.52,
          homeY: -0.38
        },
        {
          ratio: 0.5,
          index: 0.4,
          drive: 0.1,
          cutoff: 560,
          q: 0.55,
          pan: -0.28,
          level: 0.85,
          detune: -5,
          homeX: -0.48,
          homeY: 0.46
        },
        {
          ratio: 3,
          index: 0.3,
          drive: 0.08,
          cutoff: 880,
          q: 0.5,
          pan: 0.3,
          level: 0.55,
          detune: 3,
          homeX: 0.48,
          homeY: 0.4
        }
      ],
      bind("distance", 0.6, true),
      bind("height", 0.5, false),
      bind("across", 0.95, false)
    )
  },
  {
    id: "glass",
    name: "Glass",
    blurb: "Even harmonics above the note, a clear bowl. Bring the stone close and the upper partials open.",
    attack: 0.03,
    release: 1.7,
    reverb: 0.3,
    drift: 0.14,
    independence: 0.26,
    brightnessTrack: 0,
    // No voice on the held note. The four sit on the octave, the double octave,
    // the fifth above that, and the triple octave, all harmonic (modulator at 1).
    // Cutoffs rest on those partials, so the stone's distance actually opens the bowl
    // instead of sweeping a filter that was already out of the way.
    layers: layers(
      [
        {
          ratio: 2,
          index: 0.18,
          drive: 0.05,
          cutoff: 760,
          q: 0.72,
          pan: -0.12,
          level: 1,
          detune: -2,
          homeX: -0.2,
          homeY: -0.06
        },
        {
          ratio: 4,
          index: 0.24,
          drive: 0.045,
          cutoff: 1320,
          q: 0.68,
          pan: 0.2,
          level: 0.82,
          detune: 3,
          homeX: 0.52,
          homeY: -0.24
        },
        {
          ratio: 6,
          index: 0.16,
          drive: 0.04,
          cutoff: 1760,
          q: 0.62,
          pan: -0.24,
          level: 0.58,
          detune: -3,
          homeX: -0.5,
          homeY: 0.28
        },
        {
          ratio: 8,
          index: 0.1,
          drive: 0.04,
          cutoff: 2300,
          q: 0.58,
          pan: 0.08,
          level: 0.4,
          detune: 4,
          homeX: 0.14,
          homeY: 0.54
        }
      ],
      bind("distance", 0.9, true),
      bind("distance", 0.62, true),
      bind("across", 0.74, false)
    )
  }
];
var RELEASE_LIMITS = { min: 0.05, max: 4 };
function clampRelease(value, fallback) {
  const raw = Number.isFinite(value) ? value : fallback;
  return Math.min(RELEASE_LIMITS.max, Math.max(RELEASE_LIMITS.min, raw));
}
function getPatch(id) {
  return PATCHES.find((patch) => patch.id === id) ?? PATCHES[0];
}
function editsFromPatch(patch) {
  return {
    drift: patch.drift,
    independence: patch.independence,
    brightnessTrack: patch.brightnessTrack,
    release: patch.release,
    layers: patch.layers.map((layer) => ({
      homeX: layer.homeX,
      homeY: layer.homeY,
      ratio: layer.ratio,
      modRatio: layer.modRatio,
      level: layer.level,
      brightness: { ...layer.brightness },
      complexity: { ...layer.complexity },
      stereo: { ...layer.stereo },
      loudness: { ...layer.loudness }
    }))
  };
}

// meridian/presets.ts
var across = (depth) => ({ source: "across", depth, invert: false });
var distance = (depth, invert = true) => ({
  source: "distance",
  depth,
  invert
});
var PRESETS2 = {
  still: [
    { id: "series", name: "Series", role: "Factory. Dry harmonic series.", factory: true },
    {
      id: "soft",
      name: "Soft",
      role: "Cleaner, fewer partials.",
      voices: [
        { index: 0.2, cutoff: 480, level: 0.95 },
        { index: 0.14, cutoff: 520, level: 0.5 },
        { index: 0.1, cutoff: 640, level: 0.32 },
        { index: 0.08, cutoff: 720, level: 0.2 }
      ]
    },
    {
      id: "wide",
      name: "Wide",
      role: "Same tone, voices spread out.",
      bindings: { stereo: across(0.95) },
      voices: [
        { homeX: -0.74, homeY: -0.2 },
        { homeX: 0.74, homeY: -0.4 },
        { homeX: -0.55, homeY: 0.68 },
        { homeX: 0.68, homeY: 0.52 }
      ]
    }
  ],
  quartet: [
    { id: "parts", name: "Parts", role: "Factory four-part.", factory: true },
    {
      id: "clean",
      name: "Clean",
      role: "Less FM, a little darker.",
      voices: [
        { index: 0.22, cutoff: 700, level: 0.9 },
        { index: 0.16, cutoff: 900, level: 0.7 },
        { index: 0.18, cutoff: 1100, level: 0.55 },
        { index: 0.1, cutoff: 1400, level: 0.38 }
      ]
    },
    {
      id: "wide",
      name: "Wide",
      role: "Voices out at the rim.",
      bindings: { stereo: across(1) },
      voices: [
        { homeX: -0.72, homeY: -0.48 },
        { homeX: 0.72, homeY: -0.48 },
        { homeX: -0.66, homeY: 0.55 },
        { homeX: 0.66, homeY: 0.52 }
      ]
    }
  ],
  reed: [
    { id: "cane", name: "Cane", role: "Factory reed.", factory: true },
    {
      id: "dark",
      name: "Dark",
      role: "Duller, lower filters.",
      voices: [
        { index: 0.7, cutoff: 360, level: 0.78 },
        { index: 0.85, cutoff: 460, level: 0.8 },
        { index: 0.5, cutoff: 400, level: 0.64 },
        { index: 0.95, cutoff: 520, level: 0.58 }
      ]
    },
    {
      id: "bright",
      name: "Bright",
      role: "More edge.",
      voices: [
        { index: 1.25, cutoff: 1500, level: 0.62 },
        { index: 1.5, cutoff: 1900, level: 0.64 },
        { index: 1, cutoff: 1700, level: 0.52 },
        { index: 1.7, cutoff: 2300, level: 0.48 }
      ]
    }
  ],
  bell: [
    {
      id: "hymn",
      name: "Hymn",
      role: "Factory. Harmonic series for chords and a line.",
      factory: true
    },
    {
      id: "jingle",
      name: "Jingle",
      role: "Brighter, higher partials.",
      bindings: { brightness: distance(0.85) },
      voices: [
        { ratio: 1, modRatio: 2.52, index: 2.1, cutoff: 5200, level: 0.72, homeX: 0.04, homeY: -0.02 },
        { ratio: 3, modRatio: 2.01, index: 2.6, cutoff: 7800, level: 0.5, homeX: -0.62, homeY: -0.5 },
        { ratio: 4, modRatio: 3, index: 1.8, cutoff: 9600, level: 0.36, homeX: 0.66, homeY: -0.22 },
        { ratio: 6, modRatio: 1, index: 1.15, cutoff: 12e3, level: 0.22, homeX: 0.02, homeY: 0.68 }
      ]
    }
  ],
  current: [
    { id: "flow", name: "Flow", role: "Factory drift.", factory: true },
    {
      id: "deep",
      name: "Deep",
      role: "Darker and quieter.",
      voices: [
        { index: 0.18, cutoff: 220, level: 0.85 },
        { index: 0.28, cutoff: 340, level: 0.65 },
        { index: 0.2, cutoff: 260, level: 0.75 },
        { index: 0.14, cutoff: 420, level: 0.35 }
      ]
    },
    {
      id: "wide",
      name: "Wide",
      role: "Same drift, wider image.",
      bindings: { stereo: across(1) },
      voices: [
        { homeX: -0.68, homeY: -0.55 },
        { homeX: 0.7, homeY: -0.52 },
        { homeX: -0.64, homeY: 0.58 },
        { homeX: 0.66, homeY: 0.55 }
      ]
    }
  ],
  glass: [
    { id: "bowl", name: "Bowl", role: "Factory. Even harmonics above the note.", factory: true },
    {
      id: "pale",
      name: "Pale",
      role: "Duller, the bowl almost closed.",
      voices: [
        { index: 0.08, cutoff: 480, level: 0.92 },
        { index: 0.1, cutoff: 820, level: 0.58 },
        { index: 0.06, cutoff: 1100, level: 0.34 },
        { index: 0.04, cutoff: 1400, level: 0.2 }
      ]
    },
    {
      id: "rim",
      name: "Rim",
      role: "Same tone, voices out at the rim.",
      bindings: { stereo: across(1) },
      voices: [
        { homeX: -0.62, homeY: -0.2 },
        { homeX: 0.7, homeY: -0.4 },
        { homeX: -0.68, homeY: 0.38 },
        { homeX: 0.4, homeY: 0.66 }
      ]
    }
  ]
};
var cache = /* @__PURE__ */ new Map();
function presetsFor(patchId) {
  return PRESETS2[patchId] ?? PRESETS2[getPatch(patchId).id] ?? PRESETS2.still;
}
function activePreset(patchId, presetId) {
  const list = presetsFor(patchId);
  if (!presetId) return list[0];
  return list.find((preset) => preset.id === presetId) ?? list[0];
}
var VOICE_NUMBERS = [
  "ratio",
  "modRatio",
  "index",
  "level",
  "cutoff",
  "homeX",
  "homeY",
  "detune",
  "drive",
  "q",
  "pan"
];
var BINDINGS = ["brightness", "complexity", "stereo", "loudness"];
function overlayLayers(patch, preset) {
  const layers2 = patch.layers.map((layer, index) => {
    const voice = preset.voices?.[index];
    const next = {
      ...layer,
      brightness: { ...preset.bindings?.brightness ?? layer.brightness },
      complexity: { ...preset.bindings?.complexity ?? layer.complexity },
      stereo: { ...preset.bindings?.stereo ?? layer.stereo },
      loudness: { ...preset.bindings?.loudness ?? layer.loudness }
    };
    if (!voice) return next;
    for (const key of VOICE_NUMBERS) {
      const value = voice[key];
      if (value !== void 0) next[key] = value;
    }
    for (const key of BINDINGS) {
      const value = voice[key];
      if (value) next[key] = { ...value };
    }
    return next;
  });
  return layers2;
}
function soundingLayers(patch, presetId) {
  const preset = activePreset(patch.id, presetId);
  if (preset.factory || preset === presetsFor(patch.id)[0]) return patch.layers;
  const key = `${patch.id}:${preset.id}`;
  let layers2 = cache.get(key);
  if (!layers2) {
    layers2 = overlayLayers(patch, preset);
    cache.set(key, layers2);
  }
  return layers2;
}

// meridian/lane.ts
function computeSound(args) {
  const { patch, edit, stoneX, stoneY, motionTime, notes, master, home } = args;
  const sampleRate = args.sampleRate;
  const soundLayers = soundingLayers(patch, edit.preset);
  const signalRow = [];
  const live = soundLayers.map((layer, index) => {
    const stored = edit.layers[index] ?? edit.layers[0];
    const homeX = home?.index === index ? home.x : stored.homeX;
    const homeY = home?.index === index ? home.y : stored.homeY;
    const placed = layerPosition(homeX, homeY, layer, motionTime, edit.drift, edit.independence);
    const signals = signalsFrom(placed.x, placed.y, stoneX, stoneY);
    signalRow.push(signals);
    const params = voiceParams(layer, { ...stored, homeX, homeY }, signals);
    return { x: placed.x, y: placed.y, homeX, homeY, ...params };
  });
  const loudnessBindings = edit.layers.map((layer) => layer.loudness);
  const release = clampRelease(edit.release, patch.release);
  const sounding = release === patch.release ? patch : { ...patch, release };
  const weighReed = patch.id === "reed" && loudnessBindings.some((binding) => binding.depth > 0);
  const lift = loudnessLift(
    loudnessBindings,
    signalRow,
    weighReed ? loudnessWeights("reed", live, notes, sampleRate, edit.brightnessTrack) : live.map((layer) => layer.level * pitchTilt(layer.ratio))
  );
  live.forEach((layer, index) => {
    if (lift[index] === 0) return;
    layer.lift = lift[index];
    layer.level *= Math.pow(10, lift[index] / 20);
  });
  return {
    live,
    layers: live.map(toEngine),
    patch: sounding,
    patchId: patch.id,
    attack: patch.attack,
    release,
    reverb: patch.reverb,
    brightnessTrack: edit.brightnessTrack,
    master,
    drift: edit.drift,
    independence: edit.independence,
    stoneX,
    stoneY
  };
}
function toEngine(layer) {
  return {
    cutoff: layer.cutoff,
    q: layer.q,
    index: layer.index,
    drive: layer.drive,
    pan: layer.pan,
    level: layer.level,
    ratio: layer.ratio,
    modRatio: layer.modRatio,
    detune: layer.detune
  };
}

// src/audio.js
var clamp3 = (v, a, b) => Math.max(a, Math.min(b, v));
var hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
var bind2 = (source, depth, invert = false) => ({ source, depth, invert });
var FIELD = 0.94 / WORLD_RADIUS;
var SCALES = {
  highway: { name: "Gmaj7 / D6", root: 55, steps: [0, 2, 4, 5, 7, 9, 11], chords: roadChords },
  lydian: {
    name: "Cosmic Lydian",
    root: 60,
    steps: [0, 2, 4, 6, 7, 9, 11],
    chords: [[48, 55, 59, 64, 66], [50, 54, 57, 62, 64], [47, 54, 57, 62, 66], [45, 52, 59, 64, 67]]
  },
  pentatonic: {
    name: "Dreamy Pentatonic",
    root: 60,
    steps: [0, 2, 4, 7, 9],
    chords: [[48, 52, 55, 57, 62], [45, 52, 55, 60, 64], [50, 55, 57, 62, 64], [43, 50, 55, 57, 62]]
  },
  dorian: {
    name: "Sci-Fi Dorian",
    root: 62,
    steps: [0, 2, 3, 5, 7, 9, 10],
    chords: [[50, 53, 57, 60, 64], [43, 50, 55, 59, 64], [41, 48, 53, 57, 64], [40, 47, 52, 55, 62]]
  }
};
var VOICES = {
  bass: {
    ratio: 0.5,
    modRatio: 1,
    index: 0.4,
    drive: 0.1,
    cutoff: 560,
    q: 0.55,
    pan: 0,
    level: 1,
    detune: 0,
    brightness: bind2("distance", 0.8, true),
    complexity: bind2("height", 0.35),
    stereo: bind2("across", 0.25),
    loudness: bind2("distance", 0.45, true)
  },
  giant: {
    ratio: 1,
    modRatio: 1,
    index: 0.48,
    drive: 0.1,
    cutoff: 900,
    q: 0.7,
    pan: -0.1,
    level: 1,
    detune: -1,
    brightness: bind2("distance", 1, true),
    complexity: bind2("height", 0.6),
    stereo: bind2("across", 0.7),
    loudness: bind2("distance", 0.9, true)
  },
  arp: {
    ratio: 2,
    modRatio: 1,
    index: 0.42,
    drive: 0.09,
    cutoff: 1500,
    q: 0.65,
    pan: 0.1,
    level: 0.55,
    detune: 1,
    brightness: bind2("distance", 0.85, true),
    complexity: bind2("angle", 0.6),
    stereo: bind2("across", 0.8),
    loudness: bind2("distance", 0.6, true)
  },
  chime: {
    ratio: 4,
    modRatio: 1.4142,
    index: 0.22,
    drive: 0.1,
    cutoff: 3300,
    q: 0.7,
    pan: 0.05,
    level: 0.32,
    detune: 2,
    brightness: bind2("distance", 0.6, true),
    complexity: bind2("angle", 0.9),
    stereo: bind2("across", 0.85),
    loudness: bind2("distance", 0.7, true)
  }
};
var ORBIT_PATCH_BASE = { id: "orbit", name: "Orbit", blurb: "Four planets, four Meridian voices.", attack: 0.18, release: 2.2, reverb: 0.35, drift: 0, independence: 0, brightnessTrack: 0 };
// Shared upper notes keep ringing across the bar line. Ring crossings
// use the original full chords and give these open voicings their melodic detail.
var VOYAGE_CHORDS = {
  lydian: [[48, 55, 62, 66], [50, 57, 62, 66], [47, 54, 62, 64], [45, 52, 59, 64]],
  pentatonic: [[48, 55, 62], [45, 52, 62], [50, 57, 62, 64], [43, 50, 57, 62]],
  dorian: [[50, 57, 64], [43, 50, 57, 64], [41, 48, 57, 64], [40, 47, 55, 64]]
};
var VOYAGE_PATCH = { ...ORBIT_PATCH_BASE, id: "voyage", name: "Voyage", attack: 1.05, release: 3.6, reverb: 0.53 };
var VOYAGE_VOICES = {
  bass: { ...VOICES.bass, cutoff: 380, index: 0.26, level: 0.93 },
  giant: { ...VOICES.giant, modRatio: 2, cutoff: 790, index: 1.05, detune: -4, complexity: bind2("distance", 0.75, true) },
  arp: { ...VOICES.arp, ratio: 1, modRatio: 3, cutoff: 1280, index: 0.72, detune: 5, level: 0.63, pan: 0.22 },
  chime: { ...VOICES.chime, ratio: 2, modRatio: 1.5, cutoff: 1950, index: 0.55, detune: 2, level: 0.31, loudness: bind2("distance", 0.95, true) }
};
var SOUNDS = ["voyage-reed", "voyage", "orbit", ...PATCHES.map((p) => p.id)];
var PLUCK = {
  giant: { grid: 8 },
  // a soft chord bloom
  arp: { grid: 16 },
  // a four-note arpeggio in 16ths
  chime: { grid: 16 },
  // a bell
  bass: { grid: 8 }
  // a sub thump
};
function shaperCurve() {
  const n = 2048, k = 2.4, c = new Float32Array(n), norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1) * 2 - 1;
    c[i] = Math.tanh(k * x) / norm;
  }
  return c;
}
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = Math.imul(s, 1664525) + 1013904223 >>> 0) / 4294967296;
}
function impulse(ctx, seconds = 2.5) {
  const rnd = seeded(7), rate = ctx.sampleRate, len = Math.floor(rate * seconds), b = ctx.createBuffer(2, len, rate);
  const taps = [0.013, 0.027, 0.041, 0.059, 0.079, 0.103], gains = [0.55, 0.42, 0.34, 0.26, 0.18, 0.12];
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let low = 0;
    for (let i = 0; i < len; i++) {
      low += 0.18 * (rnd() * 2 - 1 - low);
      d[i] = low * Math.pow(1 - i / len, 2.6) * (c ? 0.92 : 1);
    }
    taps.forEach((tp, k) => {
      const at = Math.floor((tp + c * 3e-3) * rate);
      if (at < len) d[at] += gains[k] * (c ? 0.8 : 1);
    });
  }
  return b;
}
function noiseBuf(ctx) {
  const rnd = seeded(99), n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = rnd() * 2 - 1;
  return b;
}
var MeridianOrbit = class {
  constructor(o = {}) {
    this.opts = o;
    this.bpm = clamp3(o.bpm ?? 100, 75, 135);
    this.scale = SCALES[o.scale] ? o.scale : "lydian";
    this.meter = o.meter === 3 ? 3 : 4;
    this.sound = SOUNDS.includes(o.sound) ? o.sound : "orbit";
    this.quantize = o.quantize ?? null;
    this._volume = o.volume ?? 0.8;
    this.idleLevel = o.idleLevel ?? 0.32;
    this.flightLevel = o.flightLevel ?? 0.64;
    this.muted = false;
    this.percussion = true;
    this.listeners = /* @__PURE__ */ new Set();
    this.ctx = null;
    this.mode = "edit";
    this._busy = {};
    this._patchKey = "";
    this._patch = null;
    this._edit = null;
    this._swell = null;
    this._chordIx = -1;
  }
  on(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  _emit(e) {
    for (const f of this.listeners) try {
      f(e);
    } catch (_) {
    }
  }
  get ready() {
    return !!this.ctx;
  }
  now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }
  /** Create or resume audio. Call from a click, tap or key handler. Pass { context } to the constructor to render offline. */
  async start() {
    if (!this.ctx) {
      primeAudioSession();
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      this.ctx = this.opts.context || new AC({ latencyHint: "interactive" });
      this.offline = typeof OfflineAudioContext !== "undefined" && this.ctx instanceof OfflineAudioContext;
      this._build();
      if (!this.offline) {
        this._unlock = installAudioUnlock(() => this.ctx);
        this._timer = setInterval(() => this._pump(), 25);
      }
    }
    if (!this.offline && this.ctx.state !== "running") await this.ctx.resume().catch(() => {
    });
    return this;
  }
  /** Stop everything and close the audio context. */
  dispose() {
    clearInterval(this._timer);
    this._unlock?.();
    if (this.planetSine) {
      this.planetSine.stop();
      this.planetSine.disconnect();
      this.planetGain.disconnect();
      this.starOvertones.stop();
      this.starOvertones.disconnect();
      this.starGain.disconnect();
      this.planetSine = null;
    }
    this.radio?.output.disconnect();
    this.radio = null;
    this.coda?.disconnect();
    this.coda = null;
    this.commonTone?.stop();
    this.engine?.dispose();
    this.ctx = null;
  }
  _build() {
    const ac = this.ctx;
    this.engine = new MeridianEngine(seeded(2309));
    this.engine.mount(ac, seeded(2309));
    const out = ac.createGain();
    out.gain.value = this._volume;
    const lim = ac.createDynamicsCompressor();
    lim.threshold.value = -3;
    lim.knee.value = 0;
    lim.ratio.value = 20;
    lim.attack.value = 2e-3;
    lim.release.value = 0.15;
    const sIn = ac.createGain();
    sIn.gain.value = 0.5;
    const safety = ac.createWaveShaper();
    safety.curve = makeSafetyCurve();
    out.connect(lim);
    lim.connect(sIn);
    sIn.connect(safety);
    safety.connect(ac.destination);
    this.recordingOutput = safety;
    this.out = out;
    // Keep the shared B3 on the same mute, limiter and recording path as the
    // instruments. The latter recede together, including their delays and tails.
    this.commonTone = ac.createOscillator();
    this.commonTone.frequency.value = hz(roadChords[0][3]);
    this.toneGain = ac.createGain();
    this.toneGain.gain.value = 0;
    this.commonTone.connect(this.toneGain).connect(out);
    this.commonTone.start();
    const mix = ac.createGain();
    // The dense, sustained four-planet voicing has a DC offset. Roll it
    // off below the lowest bass note. Zero cutoff passes other worlds through.
    this.roadFilter = ac.createBiquadFilter();
    this.roadFilter.type = "highpass";
    this.roadFilter.frequency.value = 0;
    this.roadFilter.Q.value = -3.01;
    mix.connect(this.roadFilter).connect(out);
    this.instrumentMix = mix;
    const tail = this.engine.analyser;
    tail.disconnect();
    tail.connect(mix);
    this.planetSine = ac.createOscillator();
    this.planetGain = ac.createGain();
    this.planetGain.gain.value = 0;
    this.lastPlanetLevel = 0;
    this.lastPlanetNote = null;
    this.planetSine.connect(this.planetGain);
    this.planetGain.connect(mix);
    // Share the root with the proximity sine. Only a Bass Star brings out
    // these two harmonics, so its approach has a recognizable pitched swell.
    this.starOvertones = ac.createOscillator();
    this.starOvertones.setPeriodicWave(ac.createPeriodicWave(
      new Float32Array(4), new Float32Array([0, 0, 0.68, 0.34]), { disableNormalization: true }
    ));
    this.starGain = ac.createGain();
    this.starGain.gain.value = 0;
    this.lastStarLevel = 0;
    this.starOvertones.connect(this.starGain);
    this.starGain.connect(mix);
    const startTime = ac.currentTime;
    this.planetSine.start(startTime);
    this.starOvertones.start(startTime);
    const bus = ac.createGain();
    bus.gain.value = 1;
    const dry = ac.createGain();
    dry.gain.value = 1;
    bus.connect(dry);
    dry.connect(mix);
    const dSend = ac.createGain();
    dSend.gain.value = 0.22;
    bus.connect(dSend);
    const dl = ac.createDelay(2), dr = ac.createDelay(2), fb = ac.createGain(), lp = ac.createBiquadFilter(), mL = ac.createStereoPanner(), mR = ac.createStereoPanner(), dWet = ac.createGain();
    lp.type = "lowpass";
    lp.frequency.value = 3600;
    fb.gain.value = 0.38;
    mL.pan.value = -0.7;
    mR.pan.value = 0.7;
    dWet.gain.value = 1;
    dSend.connect(dl);
    dl.connect(mL);
    dl.connect(dr);
    dr.connect(mR);
    dr.connect(lp);
    lp.connect(fb);
    fb.connect(dl);
    mL.connect(dWet);
    mR.connect(dWet);
    dWet.connect(mix);
    const rSend = ac.createGain();
    rSend.gain.value = 0.3;
    const conv = ac.createConvolver();
    conv.normalize = true;
    conv.buffer = impulse(ac);
    bus.connect(rSend);
    rSend.connect(conv);
    conv.connect(mix);
    dSend.connect(rSend);
    this.bus = bus;
    this.percussionBus = ac.createGain();
    this.percussionBus.gain.value = this.percussion ? 1 : 0;
    this.percussionBus.connect(bus);
    this._delay = { dl, dr, send: dSend };
    this._setDelayTime();
    this.curve = shaperCurve();
    this.noise = noiseBuf(ac);
    this.origin = ac.currentTime + 0.05;
    this.step = 0;
    this.nextStep = this.origin;
  }
  _setDelayTime() {
    if (!this._delay) return;
    const q = 60 / this.bpm, t = this.ctx.currentTime;
    this._delay.dl.delayTime.setTargetAtTime(q * 0.75, t, 0.05);
    this._delay.dr.delayTime.setTargetAtTime(q * 0.75, t, 0.05);
  }
  // ---- settings ----
  get volume() {
    return this._volume;
  }
  set volume(v) {
    this._volume = clamp3(+v, 0, 1.5);
    if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : this._volume, this.now(), 0.03);
  }
  setPercussion(enabled) {
    this.percussion = !!enabled;
    if (this.percussionBus) this.percussionBus.gain.setTargetAtTime(this.percussion ? 1 : 0, this.now(), 0.008);
  }
  setMuted(m) {
    this.muted = !!m;
    if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : this._volume, this.now(), 0.03);
  }
  /** 75 to 135. The beat stays continuous: the clock keeps its place in the bar. */
  setBpm(b) {
    b = clamp3(Math.round(b), 75, 135);
    if (!this.ctx) {
      this.bpm = b;
      return;
    }
    const now = this.now(), beat = (now - this.origin) / (60 / this.bpm);
    this.bpm = b;
    this.origin = now - beat * (60 / b);
    const s16 = 15 / b, k = Math.ceil((now - this.origin) / s16);
    this.step = k;
    this.nextStep = this.origin + k * s16;
    this._setDelayTime();
  }
  setScale(id) {
    if (SCALES[id]) {
      this.scale = id;
      this._chordIx = -1;
    }
  }
  setMeter(m) {
    this.meter = m === 3 ? 3 : 4;
  }
  /** The two planet soundscapes or one of Meridian's six factory patches. */
  setSound(id) {
    if (SOUNDS.includes(id)) {
      this.sound = id;
      this._patchKey = "";
    }
  }
  /** Apply a preset's music settings: { bpm, scale, meter, sound }. */
  setMusic(m = {}) {
    if (m.bpm) this.setBpm(m.bpm);
    if (m.scale) this.setScale(m.scale);
    if (m.meter) this.setMeter(m.meter);
    if (m.sound) this.setSound(m.sound);
  }
  // ---- the clock ----
  get secondsPerBeat() {
    return 60 / this.bpm;
  }
  /** Where the clock is: beat (from the launch), bar, beat in bar, and the fraction of the current beat. */
  position(t = this.now()) {
    const b = (t - this.origin) / this.secondsPerBeat;
    return { beat: b, bar: Math.floor(b / this.meter), inBar: (Math.floor(b) % this.meter + this.meter) % this.meter, phase: b - Math.floor(b) };
  }
  /** The audio time of the next 1/div grid line (div = 4, 8 or 16), at least `ahead` seconds from now. */
  nextGrid(div = 16, ahead = 0.012) {
    const g = 4 / div * this.secondsPerBeat, now = this.now() + ahead;
    return this.origin + Math.ceil((now - this.origin) / g - 1e-9) * g;
  }
  chord(t = this.now(), chords = SCALES[this.scale].chords) {
    if (this.scale === "highway") return roadChords[this.roadLobe ?? 0];
    const bar = this.mode === "flight" ? Math.max(0, this.position(t).bar) : 0;
    return chords[Math.floor(bar / 2) % chords.length];
  }
  // ---- every frame ----
  /**
   * Call once per frame after system.step(): pass the OrbitSystem and the events step() returned.
   * Keeps the four voices on the rocket, plays the ring crossings, and notices launch, crash and drift-away.
   */
  update(system, events = []) {
    if (!this.ctx) return;
    const now = this.now();
    this.roadLobe = system.interstate?.lobe ?? 0;
    if (system.mode !== this.mode) this._modeChange(this.mode, system.mode, system);
    this._escapeMix(system, now);
    if (system.radio && system.interstate?.extra) this.radio ??= new DinerRadio(this);
    this.radio?.update(system, now);
    for (const e of events) {
      if (e.type === "ring") this._ring(system, e);
      if (e.type === "speedGoal") {
        const notes = this.chord(now);
        this._fm(now + .01, notes[notes.length - 1] + 12, {
          modRatio: 1, index: .85, indexEnd: .05, attack: .016,
          level: .11, decay: 1.8, cutoff: 2200
        });
      }
      if (e.type === "gate") this._gate(e.number);
      if (e.type === "homeGate") this._homeNote(e.number);
      if (e.type === "homePost") this._noise(now + 0.006, {
        type: "bandpass", freq: 1400, q: 0.9, decay: 0.042, level: 0.34, pan: e.side * 0.62
      });
    }
    this._voices(system, now);
    this._expression(system);
    this._pump(system);
  }
  _escapeMix(system, now) {
    const cutoff = system.interstate ? 16 : 0;
    if (this.roadFilter.frequency.value !== cutoff) this.roadFilter.frequency.value = cutoff;
    const approaching = system.interstate && (this.mode === "flight" || system.interstate.escaped);
    const r = system.rocket;
    const north = clamp3((-r.z - 48) / 74, 0, 1);
    const corridor = clamp3((84 - Math.abs(r.x)) / 42, 0, 1);
    const fade = approaching ? north * north * (3 - 2 * north) * corridor : 0;
    const tone = approaching && this.mode === "flight" && this.scale === "highway" ? 0.027 + 0.064 * fade : 0;
    if (fade !== this._fade) {
      this.instrumentMix.gain.setTargetAtTime(1 - fade, now, 0.065);
      this._fade = fade;
    }
    if (tone !== this._tone) {
      this.toneGain.gain.setTargetAtTime(tone, now, system.interstate?.escaped ? 0.38 : 0.1);
      this._tone = tone;
    }
  }
  // Resolve the B that survives the departure fade with a quiet, open
  // voicing. Bypass the faded planet bus, but keep mute, limiting and capture.
  _cleanCoda() {
    const now = this.now();
    this.coda = this.ctx.createGain();
    this.coda.connect(this.out);
    const chord = this.chord(now);
    const notes = this.scale === "highway" ? [43, 50, 59, 66] :
      [chord[0], chord[1], chord[2], chord[0] + 12];
    notes.forEach((note, i) => {
      this._fm(now + [.012, .09, .23, .38][i], note, {
        modRatio: 1, index: .45, indexEnd: .06, indexTau: .34,
        attack: [.09,.14,.17,.10][i], decay: 1.87 - i * .1,
        level: [.115,.073,.054,.041][i], cutoff: 1850,
        pan: [0,-.38,.32,.48][i], dest: this.coda
      });
    });
  }
  _modeChange(from, to, system) {
    if (this.coda) {
      this.coda.gain.setTargetAtTime(0, this.now(), .018);
      this.coda = null;
    }
    if (to === "arrived" && system.interstate?.cleanBreak) this._cleanCoda();
    if (this.homeCueBus && (to === "flight" || to === "edit")) {
      this.homeCueBus.disconnect();
      this.homeCueBus = null;
    }
    this.mode = to;
    if (to === "flight") {
      const now = this.now();
      this.origin = now + 0.06;
      this.step = 0;
      this.nextStep = this.origin;
      this._busy = {};
      this._swell = null;
      this._launchCue(now);
      this._emit({ type: "launch", when: now });
    } else if (to === "crashed") {
      this._crashCue(system);
      this._emit({ type: "crash", when: this.now() });
    } else if (to === "lost") {
      this._lostCue();
      this._emit({ type: "lost", when: this.now() });
    } else if (to === "edit") this._ramp(this.idleLevel, 0.8);
  }
  _patchFor(system) {
    const key = this.sound + ":" + system.planets.map((p) => p.type).join(",");
    if (key === this._patchKey) return;
    this._patchKey = key;
    if (this.sound === "orbit" || (this.sound === "voyage" || this.sound === "voyage-reed")) {
      const voices = (this.sound === "voyage" || this.sound === "voyage-reed") ? VOYAGE_VOICES : VOICES;
      const layers2 = system.planets.map((p, i) => {
        const V = voices[p.type] || voices.arp;
        return { name: ["I", "II", "III", "IV"][i], ...V, homeX: 0, homeY: 0, orbit: 0, orbitRate: 0, orbitPhase: 0 };
      });
      while (layers2.length < 4) layers2.push({ ...layers2[layers2.length - 1] || { ...VOICES.arp, name: "IV", orbit: 0, orbitRate: 0, orbitPhase: 0 }, level: 0 });
      this._patch = { ...((this.sound === "voyage" || this.sound === "voyage-reed") ? VOYAGE_PATCH : ORBIT_PATCH_BASE), layers: layers2 };
    } else this._patch = getPatch(this.sound);
    this._edit = editsFromPatch(this._patch);
    this._edit.drift = 0;
    this._edit.independence = 0;
    this._baseLevel = this._edit.layers.map((l) => l.level);
  }
  _voices(system, now) {
    this._patchFor(system);
    const pos = system.planetPositions(), r = system.rocket, edit = this._edit;
    const ph = this.position(now).phase;
    const voyage = (this.sound === "voyage" || this.sound === "voyage-reed");
    edit.layers.forEach((L, i) => {
      const p = pos[i];
      L.homeX = p ? p.x * FIELD : 0;
      L.homeY = p ? p.z * FIELD : 0;
      let lv = this._baseLevel[i] * (system.planets[i] ? 1 : 0);
      if (this.mode === "flight" && system.planets[i]?.type === "bass") {
        const pulse = voyage ? 0.17 : 0.45;
        lv *= 1 - pulse + pulse * Math.exp(-3.2 * ph);
      }
      // The deep and plucked parts disappear before the held upper voices.
      // Turning back toward the planets brings them back in the reverse order.
      if (this._fade > 0) {
        const end = [0.45, 0.62, 0.82, 1][i] ?? 1;
        lv *= 1 - clamp3((this._fade - end + 0.4) / 0.4, 0, 1);
      }
      L.level = lv;
    });
    const notes = this.chord(now, voyage ? VOYAGE_CHORDS[this.scale] : SCALES[this.scale].chords);
    if (notes !== this._lastChord) {
      this._lastChord = notes;
      this._emit({ type: "chord", when: now, notes: notes.slice() });
    }
    let master = this.mode === "flight" ? this.flightLevel : this.idleLevel;
    if (this._swell) {
      const s = this._swell, k = clamp3((now - s.t0) / s.dur, 0, 1);
      master = s.fn(k);
      if (k >= 1) this._swell = null;
    }
    this._lastMaster = master;
    this._planetBass(system, pos, r, notes[0], master, now);
    const frame = computeSound({ patch: this._patch, edit, stoneX: r.x * FIELD, stoneY: r.z * FIELD, motionTime: 0, notes, sampleRate: this.ctx.sampleRate, master, home: null });
    this.engine.sync(notes, frame.layers, frame.patch, frame.master, frame.brightnessTrack);
    this.live = frame.live;
  }
  _planetBass(system, positions, rocket, root, master, now) {
    let amount = 0;
    let starPresence = 0;
    if (this.mode === "flight") {
      for (let i = 0; i < positions.length; i++) {
        const { radius, type } = system.planets[i];
        const size = clamp3((radius - 3.5) / 7, 0, 1);
        const rings = (PLANET_TYPES[type] || PLANET_TYPES.arp).rings;
        const outer = radius * rings[rings.length - 1];
        const distance = Math.hypot(rocket.x - positions[i].x, rocket.z - positions[i].z);
        const near = clamp3((outer - distance) / (outer - radius), 0, 1);
        // Overlapping planets share one fundamental, so the low end stays bounded.
        const proximity = near * near * (3 - 2 * near);
        amount = Math.max(amount, size * proximity);
        if (type === "bass") starPresence = Math.max(starPresence, (0.25 + 0.75 * size) * proximity);
      }
    }
    const bassNote = 27 + ((root - 27) % 12 + 12) % 12;
    if (bassNote !== this.lastPlanetNote) {
      const frequency = hz(bassNote);
      this.planetSine.frequency.setTargetAtTime(frequency, now, 0.045);
      this.starOvertones.frequency.setTargetAtTime(frequency, now, 0.045);
      this.lastPlanetNote = bassNote;
    }
    const starLevel = 0.29 * master * starPresence;
    if (starLevel !== this.lastStarLevel) {
      this.starGain.gain.setTargetAtTime(starLevel, now, 0.09);
      this.lastStarLevel = starLevel;
    }
    const level = master * (0.30 * amount + 0.095 * starPresence);
    if (level !== this.lastPlanetLevel) {
      this.planetGain.gain.setTargetAtTime(level, now, 0.09);
      this.lastPlanetLevel = level;
    }
  }
  // Gravity and speed beyond what Meridian already does: deep wells send more to the delay.
  _expression(system) {
    const r = system.rocket, pull = r.pull ? r.pull.total : 0, t = this.now();
    this._pullNorm = clamp3(pull / 60, 0, 1);
    this._speedNorm = clamp3(r.speed / 60, 0, 1);
    this._delay.send.gain.setTargetAtTime(0.16 + 0.26 * this._pullNorm, t, 0.2);
  }
  // ---- the rhythm layer ----
  _pump(system) {
    if (!this.ctx) return;
    if (system) this._sys = system;
    system = this._sys;
    const look = this.offline ? 0.05 : 0.12, s16 = 15 / this.bpm, horizon = this.now() + look;
    while (this.nextStep < horizon) {
      const t = this.nextStep, k = this.step;
      if (t >= this.now() - 0.01 && this.mode === "flight" && system) this._stepEvents(system, t, k);
      this.step++;
      this.nextStep = this.origin + this.step * s16;
    }
  }
  _stepEvents(system, t, k) {
    const perBeat = 4, beatInBar = Math.floor(k / perBeat) % this.meter, onBeat = k % perBeat === 0, onEighth = k % 2 === 0;
    if (onBeat) this._emit({ type: "beat", when: t, beat: k / perBeat, inBar: beatInBar, downbeat: beatInBar === 0 });
    const sp = this._speedNorm || 0;
    if (onEighth || sp > 0.55) this._hat(t, (onBeat ? 0.16 : onEighth ? 0.1 : 0.065) * (0.35 + 0.9 * sp), 6500 + 5e3 * sp, system.rocket.x / WORLD_RADIUS * 0.5);
    if (system.thrust) this._puff(t, system.thrust);
  }
  _homeNote(number) {
    const scale = SCALES[this.scale];
    if (!this.homeCueBus) {
      this.homeCueBus = this.ctx.createGain();
      this.homeCueBus.connect(this.bus);
    }
    // Root, fifth, third, root. Hold the first gate's key for the whole phrase.
    if (number === 1 || !this.homePitches) {
      this.homePitches = [0, 7, scale.steps[2], 0].map(interval => scale.root + interval);
    }
    const t = this.now() + 0.01;
    const pluck = (when, pitch, decay) => this._fm(when, pitch, {
      modRatio: 1, index: 1.05, indexEnd: 0.12, attack: 0.014, decay,
      level: 0.30, cutoff: 2600, dest: this.homeCueBus
    });
    pluck(t, this.homePitches[number - 1], 0.8);
    if (number === homeGates.length) {
      const spacing = Math.min(0.35, this.secondsPerBeat / 2);
      this.homePitches.forEach((pitch, i) => pluck(t + 0.38 + i * spacing, pitch, i === 3 ? 0.86 : 0.55));
    }
  }
  _gate(number) {
    const t = this.now() + 0.012;
    if (number === 1) this.gateRoot = this.chord(t)[0] + 12;
    const root = this.gateRoot ?? this.chord(t)[0] + 12;
    // Both cues share one tonal centre even if the flight crosses a bar line.
    const scale = SCALES[this.scale];
    const minor = scale.steps.includes(((root + 3 - scale.root) % 12 + 12) % 12);
    const notes = number === 1 ? [root + 7, root + 17] : [root, root + 7, root + (minor ? 15 : 16)];
    notes.forEach((note, i) => this._fm(t + i * 0.018, note, {
      modRatio: 2, index: 0.8, indexEnd: 0.18, attack: 0.022, decay: number === 1 ? 1.15 : 1.75,
      level: number === 1 ? 0.26 : 0.22, cutoff: 2350, pan: (i - 1) * 0.18
    }));
  }
  _ring(system, e) {
    const p = system.planets[e.planet];
    if (!p) return;
    const type = p.type, div = this.quantize || PLUCK[type].grid, when = this.nextGrid(div);
    const key = e.planet + ":" + when.toFixed(3);
    if (this._busy[key]) return;
    this._busy[key] = true;
    if (type === "arp" && this._busy["arp" + e.planet] > when) return;
    const pos = system.planetPositions()[e.planet], pan = clamp3(pos.x / WORLD_RADIUS, -1, 1) * 0.7;
    const S = SCALES[this.scale], ch = this.chord(when);
    const highway = this.scale === "highway";
    const vel = (0.6 + 0.4 * (this._pullNorm || 0)) * (highway ? 0.72 : 1);
    let notes = [];
    if (type === "giant") {
      const top = ch.slice(-3 - (e.ring === 0 ? 1 : 0)).map((m) => m + 12);
      notes = top;
      top.forEach((m, j) => this._fm(when + j * 0.012, m, { modRatio: 1, index: 1.3, indexEnd: 0.25, indexTau: 0.4, attack: 0.03, decay: 1.6, level: 0.2 * vel, cutoff: 2400, pan: pan + (j - 1) * 0.2 }));
    } else if (type === "arp") {
      const s16 = 15 / this.bpm, base = ch.slice(1).map((m) => m + 24 - 12 * Math.min(1, e.ring));
      const seq = e.inward ? base.slice(0, 4) : base.slice(0, 4).reverse();
      notes = seq;
      seq.forEach((m, j) => this._fm(when + j * s16, m, { modRatio: 2, index: 2, indexEnd: 0.3, indexTau: 0.06, attack: 2e-3, decay: 0.32, level: 0.56 * vel, cutoff: 5200, pan: pan + (j % 2 ? 0.15 : -0.15) }));
      this._busy["arp" + e.planet] = when + seq.length * s16;
    } else if (type === "chime") {
      const steps = S.steps, deg = [9, 7, 5, 4][e.ring] ?? 4;
      const m = highway ? ch[e.ring === 0 ? 3 : 2] + 12 : S.root + 12 + steps[deg % steps.length] + 12 * Math.floor(deg / steps.length);
      const chimeLevel = vel * 10 ** (-3 / 20);
      notes = [m];
      if (this.sound === "voyage-reed") {
        this._fm(when, m, { modRatio: 2, index: 0.85, indexEnd: 0.22, indexTau: 0.15, attack: 0.024, decay: 1.25, level: 0.562 * chimeLevel, cutoff: 2900, pan });
      } else {
        this._fm(when, m, { modRatio: 3.5, index: 3, indexEnd: 0.4, indexTau: 0.12, attack: 1e-3, decay: 1.8, level: 0.36 * chimeLevel, cutoff: 8e3, pan });
        this._fm(when, m + 12, { modRatio: 1, index: 0.3, indexEnd: 0, indexTau: 0.1, attack: 1e-3, decay: 0.9, level: 0.1 * chimeLevel, cutoff: 9e3, pan: -pan });
      }
    } else if (type === "bass") {
      const root = highway ? ch[0] - (e.ring === 0 ? 0 : 12) : ch[0] - 12 + (e.ring === 0 ? 7 : 0);
      notes = [root];
      this._fm(when, root, { modRatio: 1, index: 1.35, indexEnd: 0.38, indexTau: 0.18, attack: 0.012, decay: 1.15, level: 0.56 * vel, cutoff: 1050, pan: pan * 0.3, glide: 2, drive: 0.5 });
    }
    this._emit({ type: "note", planet: e.planet, ring: e.ring, kind: type, when, notes, inward: e.inward });
  }
  // One FM voice with a short envelope, built like a Meridian voice: sine carrier and modulator, a tanh
  // shaper, a lowpass, a panner. Used for every pluck, arp note, bell and cue.
  _fm(when, midi, o) {
    const ac = this.ctx, f = hz(midi) * (o.ratio || 1), mf = f * (o.modRatio || 1), atk = o.attack ?? 3e-3, dec = o.decay ?? 0.4;
    const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), drv = ac.createGain(), sh = ac.createWaveShaper(), mk = ac.createGain(), lp = ac.createBiquadFilter(), pan = ac.createStereoPanner(), env = ac.createGain();
    car.frequency.setValueAtTime(f, when);
    mod.frequency.setValueAtTime(mf, when);
    if (o.glide) {
      car.detune.setValueAtTime(o.glide * 100, when);
      car.detune.setTargetAtTime(0, when, 0.04);
    }
    if (o.glideTo != null) {
      car.frequency.exponentialRampToValueAtTime(hz(o.glideTo), when + (o.glideTime || dec));
      mod.frequency.exponentialRampToValueAtTime(hz(o.glideTo) * (o.modRatio || 1), when + (o.glideTime || dec));
    }
    mg.gain.setValueAtTime((o.index ?? 1) * mf, when);
    mg.gain.setTargetAtTime((o.indexEnd ?? 0.2) * mf, when + atk, o.indexTau ?? 0.15);
    mod.connect(mg);
    mg.connect(car.frequency);
    const d = o.drive ?? 0.25;
    drv.gain.value = d;
    sh.curve = this.curve;
    mk.gain.value = 0.58 / Math.max(0.08, Math.tanh(2.4 * Math.min(d, 1.25)) / Math.tanh(2.4));
    lp.type = "lowpass";
    lp.frequency.value = Math.min(o.cutoff ?? 4e3, ac.sampleRate * 0.45);
    lp.Q.value = 0.7;
    pan.pan.value = clamp3(o.pan || 0, -1, 1);
    car.connect(drv);
    drv.connect(sh);
    sh.connect(mk);
    mk.connect(lp);
    lp.connect(pan);
    pan.connect(env);
    env.connect(o.dest || this.bus);
    env.gain.setValueAtTime(1e-4, when);
    env.gain.linearRampToValueAtTime(o.level ?? 0.2, when + atk);
    env.gain.setTargetAtTime(1e-4, when + atk, dec / 6.9);
    const end = when + atk + dec + 0.1;
    car.start(when);
    mod.start(when);
    car.stop(end);
    mod.stop(end);
    car.onended = () => {
      for (const n of [car, mod, mg, drv, sh, mk, lp, pan, env]) try {
        n.disconnect();
      } catch (_) {
      }
    };
  }
  _noise(when, o) {
    const ac = this.ctx, src = ac.createBufferSource(), fl = ac.createBiquadFilter(), pan = ac.createStereoPanner(), env = ac.createGain();
    src.buffer = this.noise;
    src.loop = true;
    fl.type = o.type || "highpass";
    fl.frequency.setValueAtTime(o.freq || 7e3, when);
    fl.Q.value = o.q ?? 0.7;
    if (o.freqTo) fl.frequency.exponentialRampToValueAtTime(o.freqTo, when + (o.sweep || 0.5));
    pan.pan.value = clamp3(o.pan || 0, -1, 1);
    src.connect(fl);
    fl.connect(pan);
    pan.connect(env);
    env.connect(o.dest || this.bus);
    env.gain.setValueAtTime(0, when);
    env.gain.linearRampToValueAtTime(o.level, when + (o.attack || 1e-3));
    env.gain.setTargetAtTime(0, when + (o.attack || 1e-3) + (o.hold || 0), (o.decay || 0.04) / 4);
    const end = when + (o.attack || 1e-3) + (o.hold || 0) + (o.decay || 0.04) + 0.05;
    src.start(when, when * 7.31 % 0.9);
    src.stop(end);
    src.onended = () => {
      for (const n of [src, fl, pan, env]) try {
        n.disconnect();
      } catch (_) {
      }
    };
  }
  _hat(t, level, freq, pan) {
    if (this._fade >= 0.25) return;
    if (this._fade > 0) level *= 1 - this._fade * 4;
    this._noise(t, { type: "highpass", freq, q: 0.7, level, decay: 0.045, pan, dest: this.percussionBus });
  }
  _puff(t, side) {
    const ch = this.chord(t), m = side < 0 ? ch[1] + 12 : ch[ch.length - 1] + 12;
    this._noise(t, { type: "bandpass", freq: hz(m) * 2, q: 5, level: 0.22, attack: 4e-3, decay: 0.09, pan: side * 0.5 });
    this._fm(t, m, { modRatio: 1, index: 0.6, indexEnd: 0, attack: 3e-3, decay: 0.12, level: 0.045, cutoff: 3e3, pan: side * 0.5 });
  }
  // ---- cues ----
  _launchCue(t) {
    const ch = this.chord(t);
    this._noise(t, { type: "bandpass", freq: 260, freqTo: 2600, sweep: 0.7, q: 1.4, level: 0.35, attack: 0.15, hold: 0.25, decay: 0.6 });
    this._fm(t, ch[0] - 12, { modRatio: 1, index: 0.8, indexEnd: 0.2, attack: 0.08, decay: 0.9, level: 0.12, glideTo: ch[0] + 12, glideTime: 0.7, cutoff: 3e3 });
    this._ramp(this.flightLevel, 0.6);
  }
  // Glide the pad's master level to `to` over `dur` seconds, along `shape` (0..1 → 0..1).
  _ramp(to, dur, shape = (k) => k) {
    const from = this._lastMaster ?? this.idleLevel;
    this._swell = { t0: this.now(), dur, fn: (k) => from + (to - from) * shape(k) };
  }
  _crashCue(system) {
    const t = this.nextGrid(8, 5e-3), ch = this.chord(t), s8 = 30 / this.bpm;
    this._fm(t, ch[0] - 12, { modRatio: 1, index: 1.4, indexEnd: 0.1, attack: 4e-3, decay: 1.2, level: 0.24, cutoff: 700, glide: 7, drive: 0.6 });
    ch.slice().reverse().forEach((m, j) => this._fm(t + j * s8, m + 24, { modRatio: 3.5, index: 2.4, indexEnd: 0.3, indexTau: 0.15, attack: 1e-3, decay: 2.2, level: 0.1, cutoff: 7e3, pan: j % 2 ? 0.4 : -0.4 }));
    const now = this.now(), from = this._lastMaster ?? this.flightLevel;
    const peak = Math.min(1, from * 1.4), idle = this.idleLevel;
    this._swell = { t0: now, dur: 3.4, fn: (k) => k < 0.12 ? from + (peak - from) * (k / 0.12) : peak + (idle - peak) * Math.pow((k - 0.12) / 0.88, 0.7) };
  }
  _lostCue() {
    const t = this.nextGrid(8, 5e-3), S = SCALES[this.scale], s8 = 30 / this.bpm;
    [0, 2, 4, 5].forEach((d, j) => {
      const m = S.root + 24 + S.steps[d % S.steps.length];
      this._fm(t + j * s8, m, { modRatio: 3.5, index: 1.6, indexEnd: 0.2, attack: 2e-3, decay: 2, level: 0.06 * (1 - j * 0.18), cutoff: 8e3, pan: -0.5 + j * 0.33 });
    });
    this._ramp(this.idleLevel, 3.5, (k) => k * k);
  }
};
export {
  BOUNDS,
  DEFAULT_PRESET,
  G,
  MeridianOrbit,
  OrbitSystem,
  PLANET_TYPES,
  PRESETS,
  SCALES,
  SOFTENING,
  SOUNDS,
  STEP,
  THRUST,
  TYPE_ORDER,
  VOICES,
  WORLD_RADIUS,
  makePlanet,
  pathPosition,
  ringRadii,
  setMass,
  setType
};
