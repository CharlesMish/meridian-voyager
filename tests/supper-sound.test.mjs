import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BowlMotion, LidMotion, StringPass, Departure } from "../src/game/supper-events.js";
import { RADIO, JUKEBOX, defaults, setRadio, loadSounds, saveSounds } from "../src/game/sound-settings.js";
import { DinerRadio } from "../src/game/diner-radio.js";

test("The first quiet bite moves the bowl once, even if the same result is reopened", () => {
  const run = {},
    bowl = new BowlMotion();
  assert.equal(bowl.update(run, 0.8, 0.8, true).contact, false);
  bowl.update(run, 1.8, 0.1, true);
  const start = bowl.update(run, 2.12, 0.69, true);
  assert.equal(start.contact, true);
  assert.equal(start.slide, 0);
  assert.equal(bowl.update(run, 2.5, 0.1, true).slide, 1);
  assert.equal(bowl.update(run, 3.8, 0.93, true).contact, false);
  bowl.update(null, -20, 0, true);
  assert.equal(bowl.update(run, 3.9, 0.9, true).contact, false);
  bowl.update(null, -20, 0, true);
  assert.equal(bowl.update({}, 2.25, 0.8, true).contact, true);
});

test("Silent and interrupted suppers cannot play a late nudge. A preview resets the bowl", () => {
  const bowl = new BowlMotion(),
    run = {};
  assert.equal(bowl.update(run, 0.15, 0, false).contact, false);
  assert.equal(bowl.update(run, 2.25, 0.8, true).contact, false);
  assert.equal(bowl.update(null, -20, 0, false, 0.34).slide, 1);
  assert.equal(bowl.update(null, -20, 0, false, 1).slide, 0);
  assert.equal(bowl.update({}, 6, 0.8, true).contact, false);
});

test("Lid settles once per approach after two easing pulses with room to coast", () => {
  const lid = new LidMotion();
  const coast = (time, opts = {}) => lid.coast({ time, lift: false, h: 3, vy: -2, vx: 1, ...opts });
  lid.brake(0, 0.8);
  assert.equal(coast(0.36), false);
  lid.brake(0.5, 0.26);
  assert.equal(coast(0.6), false);
  for (const stop of [{ lift: true }, { h: 0.2 }, { vx: -4 }, { vy: 3 }]) assert.equal(coast(0.8, stop), false);
  assert.equal(coast(0.8), true);
  assert.equal(coast(0.84), false);
  for (const [first, second, gap] of [
    [1, 0.2, 0.5],
    [0.3, 0.6, 0.5],
    [0.3, 0.2, 0.25],
    [0.28, 0.18, 1.2],
  ]) {
    lid.reset();
    lid.brake(0, first);
    lid.brake(gap, second);
    assert.equal(coast(gap + 0.3), false);
  }
  lid.reset();
  lid.brake(0, 0.35);
  lid.brake(0.7, 0.22);
  assert.equal(coast(2), false);
});

test("A string keeps its attack until the pilot pulls away from the same planet", () => {
  const p = new StringPass(2, 1.1, 0);
  assert.equal(p.update(2, 0.5, 0.3, false), "wait");
  assert.equal(p.update(2, 0.58, 0.4, false), "wait");
  assert.equal(p.update(2, 0.53, 0.46, false), "wait");
  assert.equal(p.update(2, 0.7, 0.49, false), "wait");
  assert.equal(p.update(2, 0.8, 0.6, true), "wait");
  assert.equal(p.update(2, 0.94, 0.7, false), "recede");
  assert.equal(p.update(1, 0.94, 0.7, false), "discard");
  assert.equal(p.update(2, 0.94, 4, false), "discard");
});

test("The goodbye follows a recent radio pitch at the edge of reception. A second crossing is silent", () => {
  const notes = [],
    levels = [],
    cutoff = [],
    pan = [];
  const node = () => ({
    connect(next) {
      return next;
    },
  });
  const radio = new DinerRadio({
    ctx: {
      createGain: () => ({ ...node(), gain: { setTargetAtTime: (v) => levels.push(v) } }),
      createBiquadFilter: () => ({ ...node(), Q: {}, frequency: { setTargetAtTime: (v) => cutoff.push(v) } }),
      createStereoPanner: () => ({ ...node(), pan: { setTargetAtTime: (v) => pan.push(v) } }),
    },
    scale: "highway",
    secondsPerBeat: 0.5,
    _fm(t, n) {
      notes.push([t, n]);
    },
  });
  const sys = {
    interstate: { extra: 1, supper: true },
    mode: "flight",
    radio: true,
    rocket: { x: 0, z: 0, heading: 0 },
    pad: { x: 0, z: 0 },
  };
  radio.update(sys, 0);
  sys.rocket.z = 55;
  radio.update(sys, 0.7);
  const pluck = radio.lastPluck;
  assert.deepEqual([pluck.time, pluck.note], notes.at(-2));
  assert.ok(cutoff[0] > cutoff[1] && pan[1] < 0 && levels[1] > 0);
  const depart = new Departure();
  assert.equal(depart.update(55, 0.7, pluck, true), null);
  sys.rocket.z = 70;
  radio.update(sys, 1);
  assert.equal(levels.at(-1), 0);
  assert.equal(depart.update(70, 1, pluck, true), pluck.note);
  depart.update(62, 1.2, pluck, true);
  assert.equal(depart.update(73, 1.35, pluck, true), null);
  for (const [t, voice, clear] of [
    [1, pluck, false],
    [4, pluck, true],
    [1, null, true],
  ]) {
    const muted = new Departure();
    muted.update(65, 0.87, voice, clear);
    assert.equal(muted.update(70, t, voice, clear), null);
  }
  sys.radio = false;
  radio.update(sys, 1.5);
  assert.equal(radio.lastPluck, undefined);
});

test("Jukebox and radio share an opt-in preference. Invalid or unavailable session data is safe", (t) => {
  const state = defaults();
  assert.equal(state[RADIO], 1);
  assert.equal(state[JUKEBOX], 1);
  assert.equal(state[2], 1);
  const rows = state.map(() => ({ modes: ["On", "Off"] }));
  const old = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  let value;
  Object.defineProperty(globalThis, "sessionStorage", {
    configurable: true,
    value: { getItem: () => value, setItem: (_, v) => (value = v) },
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, "sessionStorage", old);
    else delete globalThis.sessionStorage;
  });
  setRadio(state, true);
  saveSounds(state);
  const saved = loadSounds(rows);
  assert.equal(saved[JUKEBOX], 0);
  assert.equal(saved[RADIO], 0);
  value = "[0,0]";
  assert.deepEqual(loadSounds(rows), defaults());
  Object.defineProperty(globalThis, "sessionStorage", {
    get() {
      throw Error("private");
    },
  });
  assert.deepEqual(loadSounds(rows), defaults());
});

test("All inlined audio clips have the mono PCM header that the Web Audio loader expects", () => {
  const path = new URL("../src/game/audio/", import.meta.url);
  const clips = readdirSync(path).filter((name) => name.endsWith(".wav"));
  assert.ok(clips.includes("bowlSlide.wav") && clips.includes("press08.wav"));
  for (const name of clips) {
    const bytes = readFileSync(new URL(name, path));
    const u16 = (i) => bytes.readUInt16LE(i),
      u32 = (i) => bytes.readUInt32LE(i);
    assert.equal(bytes.toString("ascii", 8, 16), "WAVEfmt ", name);
    assert.deepEqual([u32(16), u16(20), u16(22), u32(24), u16(34)], [16, 1, 1, 24000, 16], name);
    assert.equal(bytes.toString("ascii", 36, 40), "data", name);
    assert.equal(u32(40), bytes.length - 44, name);
  }
});
