// The six independent Night Shift experiments. Read flight state only.
import { resonance, wire, recede, goodbye } from "./side-b";
import { StringPass, Departure } from "./supper-events.js";
import { STRINGS, GOODBYE } from "./sound-settings.js";
import { soundAt } from "./sound-bank";
import { previewReception } from "./diner-radio.js";
import type { Signal } from "./hail";

export const fieldRows = [
  {
    name: "Clementine’s purr",
    modes: ["On", "Off"],
    desc: "Stay to pet her. A soft B joins her purr.",
    length: 5.6,
  },
  {
    name: "Planet strings",
    modes: ["On", "Off"],
    desc: "Close passes set a wire in the hull ringing.",
    length: 3.4,
  },
  {
    name: "Boost recharge",
    modes: ["On", "Off"],
    desc: "Wind on entry. Click when boost returns.",
    length: 1.74,
  },
  {
    name: "Shooting star",
    modes: ["On", "Off"],
    desc: "Coast in the outer dark to catch a star.",
    length: 2.51,
  },
  {
    name: "Weightless",
    modes: ["On", "Off"],
    desc: "After a fast pass, a loose button floats free.",
    length: 2.88,
  },
  {
    name: "Radio spill",
    modes: ["On", "Off"],
    desc: "The diner comes into tune as you fly closer.",
    length: 4.14,
  },
] as const;
function mute(g: GainNode) {
  const t = g.context.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setTargetAtTime(0, t, 0.052);
  if (!(g.context instanceof OfflineAudioContext)) setTimeout(() => g.disconnect(), 390);
}
function purring(g: GainNode, delay: number, duration: number) {
  // The heartbeat stays irregular. The wire, tuned from D3 to B2, supplies the harmony.
  const voice = soundAt(g, "rumble", 0, 1, -0.07, delay, 2400);
  voice.src.loop = true;
  const a = g.context.currentTime + delay;
  const level = voice.gain.gain;
  level.setValueAtTime(0, a);
  level.linearRampToValueAtTime(0.29, a + 0.68);
  level.setValueAtTime(0.29, a + duration - 0.9);
  level.linearRampToValueAtTime(0, a + duration);
  voice.src.stop(a + duration + 0.05);
  const w = soundAt(g, "wire", 0, 2 ** (-3 / 12), 0.17, delay + 0.92, 680);
  w.gain.gain.setValueAtTime(0, a + 0.92);
  w.gain.gain.linearRampToValueAtTime(0.061, a + 1.92);
  return voice;
}
function crank(g: GainNode, at = 0) {
  soundAt(g, "wind", 0.197, 1.72, 0.13, at, 6100);
}
function ready(g: GainNode, at = 0) {
  soundAt(g, "catch", 0.167, 1.21, 0.13, at, 5200);
  soundAt(g, "ring", 0.088, 1.08, -0.13, at + 0.053, 5000);
}
function loose(g: GainNode, at = 0) {
  soundAt(g, "button", 0.155, 0.94, -0.33, at + 0.22, 6200);
  soundAt(g, "button", 0.051, 0.73, 0.45, at + 0.705, 3900);
}
function star(g: GainNode, dir: number) {
  const a = g.context.currentTime;
  const v = soundAt(g, "stardust", 0.085, 1.04, -0.84 * dir, 0.04, 7500);
  v.stereo.pan.setValueAtTime(-0.84 * dir, a + 0.04);
  v.stereo.pan.linearRampToValueAtTime(0.84 * dir, a + 1.3);
  soundAt(g, "pearl", 0.103, 1, 0.48 * dir, 0.79, 5300);
  soundAt(g, "pearl", 0.062, 1.4983, 0.71 * dir, 1.035, 5100);
}
export class Encounters {
  private pass?: { motion: StringPass; filter: BiquadFilterNode };
  private departure = new Departure();
  private trail?: GainNode;

  launch() {
    this.pass = undefined;
    this.departure = new Departure();
    this.trail = undefined;
  }

  private lastStar = -60;
  private direction = -1;
  private lastWire = -60;
  private lastDrift = -60;
  private fastUntil = -1;
  private winding = false;
  private leftReady = true;
  private lastClick = -60;
  private sung = -1;
  private cat?: GainNode;
  private renewal = -30;
  private starTime = -60;
  private starDir = 1;
  stillUntil = -10;
  get glint() {
    return this.starTime;
  }
  private sparkle(g: GainNode, dir: number) {
    star(g, dir);
    this.starTime = g.context.currentTime;
    this.starDir = dir;
  }
  frame(now: number) {
    const age = now - this.starTime;
    if (age < 0 || age > 2.26) return;
    return { home: false, age, dir: this.starDir, wait: 0, wild: true };
  }
  preview(g: GainNode, i: number, sound: any) {
    if (i === 5) purring(g, 0.055, 5.12);
    if (i === 6) {
      resonance(g, 50, -0.39, 0.107);
      resonance(g, 54, 0.39, 0.108, 0.94);
      resonance(g, 59, 0.04, 0.082, 1.76);
    }
    if (i === 7) {
      crank(g);
      ready(g, 0.67);
    }
    if (i === 8) this.sparkle(g, 1);
    if (i === 9) {
      const v = soundAt(g, "shell", 0.129, 2, 0);
      const t = g.context.currentTime;
      v.gain.gain.setValueAtTime(0.129, t + 0.43);
      v.gain.gain.linearRampToValueAtTime(0, t + 0.73);
      loose(g, 0.9);
    }
    if (i === 10) {
      soundAt(g, "tuning", 0.077, 1, -0.47, 0.03, 4600);
      previewReception(sound, g);
    }
  }
  pet(sound: any, enabled: boolean) {
    if (!enabled || !sound.ready) return;
    const now = sound.now();
    if (this.cat && now - this.renewal < 4.3) return;
    const more = !!this.cat;
    this.endPet();
    this.renewal = now;
    const g = (this.cat = sound.ctx.createGain());
    g.connect(sound.out);
    purring(g, more ? 0.05 : 1.34, 7.4);
  }
  endPet() {
    if (this.cat) mute(this.cat);
    this.cat = undefined;
    this.renewal = -30;
  }
  stopStars() {
    this.starTime = -60;
  }
  stop() {
    this.endPet();
    this.stopStars();
    this.winding = false;
    this.leftReady = true;
    this.fastUntil = this.stillUntil = -10;
    this.lastWire = this.lastDrift = this.lastStar = this.lastClick = -60;
    this.sung = -1;
  }
  fly(g: GainNode, sys: any, settings: number[], events: any[], signal: Signal, sound: any) {
    const t = sys.t,
      r = sys.rocket,
      near = sys.nearest();
    const planet = sys.planets[near.index],
      gap = near.distance / planet.radius;
    const dt = t - this.lastWire;
    if (gap > 1.49 || this.sung !== near.index) this.sung = -1;
    if (settings[6] === 0 && gap < 1.14 && dt > 1.18 && this.sung !== near.index) {
      this.sung = near.index;
      const p = sys.planetPositions()[near.index],
        a = (r.heading * Math.PI) / 180;
      const side = Math.sign(-(p.x - r.x) * Math.sin(a) + (p.z - r.z) * Math.cos(a));
      const chord = sound.chord();
      const pitch =
        sound.scale === "highway"
          ? (({ bass: 47, arp: 54, giant: 50, chime: 59 } as Record<string, number>)[planet.type] ?? 50)
          : chord[near.index % chord.length];
      const volume = 0.096 + 0.053 * (1 - gap / 1.14);
      if (settings[STRINGS] === 0) {
        this.pass = { motion: new StringPass(near.index, gap, t), filter: wire(g, pitch, side * 0.48, volume) };
      } else resonance(g, pitch, side * 0.48, volume);
      this.lastWire = t;
    }
    const charge = !!sys.flight.boostReady;
    if (settings[7] === 0) {
      const entered = events.some((e) => e.type === "ring" && e.ring === 0 && e.inward);
      if (!this.winding && !charge && (sys.flight.closePass.some(Boolean) || entered)) {
        this.winding = true;
        crank(g);
      }
      if (!this.leftReady && charge && t - this.lastClick > 0.3) {
        ready(g);
        this.lastClick = t;
        this.winding = false;
      }
    }
    this.leftReady = charge;
    if (r.speed > 103 && gap < 1.1) this.fastUntil = t + 1.55;
    if (
      settings[9] === 0 &&
      t < this.fastUntil &&
      gap > 1.08 &&
      sys.boostState !== "burning" &&
      t - this.lastDrift > 5.5
    ) {
      this.lastDrift = t;
      this.stillUntil = t + 1.18;
      this.fastUntil = -1;
      loose(g);
    }
    if (
      settings[8] === 0 &&
      t > 4.35 &&
      t - this.lastStar > 23 &&
      r.speed < 45 &&
      Math.hypot(r.x, r.z) > 113 &&
      r.z > -82 &&
      Math.abs(sys.thrust) < 0.1 &&
      !signal.busy(sound)
    ) {
      this.direction *= -1;
      this.lastStar = t;
      this.sparkle(g, this.direction);
    }
    const now = g.context.currentTime;
    const burning = sys.boostState === "burning";
    const quiet = t < this.stillUntil || Math.hypot(r.x, r.z + sys.bounds) < 57;
    if (this.pass) {
      const state = quiet ? "discard" : this.pass.motion.update(near.index, gap, t, burning);
      if (state === "recede") recede(this.pass.filter, now);
      if (state !== "wait") this.pass = undefined;
    }
    // Never stack the goodbye on a boost, star, hail, planet or recharge.
    const busy =
      burning ||
      quiet ||
      signal.busy(sound) ||
      t - this.lastStar < 1.4 ||
      t - this.lastWire < 0.48 ||
      t - this.lastClick < 0.31;
    const clear = settings[GOODBYE] === 0 && sys.radio && !busy;
    if (this.trail && !clear) {
      this.trail.gain.cancelScheduledValues(now);
      this.trail.gain.setTargetAtTime(0, now, 0.036);
      this.trail = undefined;
    }
    const dx = sys.pad.x - r.x,
      dz = sys.pad.z - r.z;
    const distance = Math.hypot(dx, dz);
    const note = this.departure.update(distance, now, sound.radio?.lastPluck, clear);
    if (note !== null) {
      const angle = (r.heading * Math.PI) / 180;
      const side = (-dx * Math.sin(angle) + dz * Math.cos(angle)) / distance;
      this.trail = goodbye(g, note, side * 0.73);
    }
  }
}
