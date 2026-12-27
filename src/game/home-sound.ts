import { portal, type Cabin } from "./cabin";
import { soundAt, type Clip } from "./sound-bank";
import { LidMotion } from "./supper-events.js";
import { LID } from "./sound-settings.js";
import { wobble } from "./side-b";
const clamp = (x: number) => Math.max(0, Math.min(1, x));
// Keep the short return cues audible after the louder planet ensemble.
const returnLevel = 2.1;
export class HomeSound {
  private lid = new LidMotion();
  mode = 0;
  effects?: GainNode;
  music?: GainNode;
  reel?: ReturnType<typeof soundAt>;
  starting = true;
  lastClick = -10;
  lastBrake = -10;
  lastLift = -10;
  lateral = 0;
  vertical = 0;
  kick = 0;
  tilt = 0;
  age = 30;
  reply = -10;
  touchSpeed = 0;
  change() {
    this.mode = (this.mode + 1) % 3;
    this.levels();
  }
  levels() {
    for (const [node, v] of [
      [this.effects, this.mode === 2 ? 0 : 1],
      [this.music, this.mode === 1 ? 0 : this.mode === 2 ? 1 : 0.82],
    ] as const)
      if (node) node.gain.setTargetAtTime(returnLevel * v, node.context.currentTime, 0.023);
  }
  release() {
    if (this.reel) {
      const { gain, src } = this.reel;
      gain.gain.setTargetAtTime(0, gain.context.currentTime, 0.026);
      src.stop(gain.context.currentTime + 0.13);
      this.reel = undefined;
    }
  }
  stop() {
    this.release();
    for (const n of [this.effects, this.music])
      if (n) {
        n.gain.setTargetAtTime(0, n.context.currentTime, 0.013);
        if (!(n.context instanceof OfflineAudioContext)) setTimeout(() => n.disconnect(), 130);
      }
    this.effects = this.music = undefined;
    this.starting = true;
    this.age = 30;
    this.lateral = this.vertical = this.kick = this.tilt = 0;
    this.reply = this.lastClick = this.lastBrake = this.lastLift = -10;
  }
  open(sound: any) {
    if (!this.effects) {
      const ac = sound.ctx;
      this.effects = ac.createGain();
      this.music = ac.createGain();
      this.effects!.connect(sound.out);
      this.music!.connect(sound.out);
      this.effects!.gain.value = this.mode === 2 ? 0 : returnLevel;
      this.music!.gain.value = this.mode === 1 ? 0 : returnLevel * (this.mode === 2 ? 1 : 0.82);
    }
  }
  update(
    sound: any,
    e: any,
    prev: string,
    dt: number,
    oldLock: number,
    oldVX: number,
    oldVY: number,
    cabin: Cabin,
  ) {
    if (!dt) return;
    this.open(sound);
    const bus = this.effects!,
      p = e.phase,
      changed = prev !== p,
      t = e.time;
    const pan = 0.58 * Math.max(-1, Math.min(1, (e.x + 2.4) / 11));
    const hit = (key: Clip, gain: number, rate = 1, wait = 0, pos = pan, lp = 0) =>
      soundAt(bus, key, gain, rate, pos, wait, lp);
    this.age += dt;
    if (p === "shop") {
      if ((this.starting || changed) && e.t < 0.18) {
        hit("switch", 0.18, 1.15, 0.07, -0.4);
        hit("portal", 0.026, 0.75, 0, -0.46, 360);
      }
      const winding = e.lock > oldLock && e.lift;
      if (winding && !this.reel) {
        this.reel = hit("lift", 0.165, 1 / (0.85 + e.night * 0.033), 0, pan, 5500);
        if (t - this.lastClick > 0.33) {
          hit("ring", 0.16, 1.28);
          this.lastClick = t;
        }
      }
      if (!winding && this.reel) this.release();
      if (e.lock < oldLock && oldLock > 0.04 && t - this.lastClick > 0.52) {
        hit("switch", 0.13, 0.77);
        this.lastClick = t;
      }
    } else this.release();
    if (changed && p === "loaded") {
      hit("knock", 0.2, 0.81);
      hit("catchTin", 0.295, 1.08);
      hit("ring", 0.118, 1.08, 0.26);
      this.kick = 0.9;
      this.age = 0;
    }
    if (changed && p === "inbound") portal(bus, cabin.choices[3]);
    if (this.starting && p === "outbound" && cabin.choices[3] !== 3) {
      // Starting the pickup early can leave a recording tail. Play just
      // the end of the intake then, to keep the market cue in sync.
      if (e.t < 0.3) portal(bus, cabin.choices[3], true);
      else if (e.t < 2.32) hit("vacuum", 0.115, 1, Math.max(0, 1.52 - e.t), 0.03, 3400);
    }
    if (p === "landing") {
      // Measure a loss of speed over a short interval. A jet may fire dozens of
      // times just to hold a steady speed. It does not shake the tin each time.
      if (changed) {
        this.lid.reset();
        this.vertical = this.lateral = 0;
        this.lastLift = this.lastBrake = -10;
      }
      const dec = Math.exp(-dt / 0.21);
      const loss = Math.abs(oldVX) - Math.abs(e.vx);
      this.lateral = Math.max(0, this.lateral * dec + loss);
      this.vertical = Math.max(0, this.vertical * dec + Math.max(0, -oldVY) - Math.max(0, -e.vy));
      if (t - this.lastBrake > 0.41) {
        const h = this.lateral > 0.72 && Math.abs(oldVX) > 1.3;
        const v = this.vertical > 0.22 && oldVY < -0.69;
        if (v || h) {
          const force = clamp(v ? (-oldVY - 0.5) / 2.65 : Math.abs(oldVX) / 6);
          const rate = 0.88 + 0.19 * force;
          hit(v ? "chatter" : "tap", (0.097 + 0.175 * force) * (v ? 1 : 0.8), rate);
          if (force > 0.33) hit(v ? "tail" : "ring", 0.046 + 0.089 * force, v ? 1.14 : 0.93, v ? 0.236 : 0.08);
          this.lid.brake(t, force);
          this.lastBrake = t;
          this.age = 0;
          this.kick = 0.5 + 0.5 * force;
          this.tilt = v ? 1 : Math.sign(oldVX);
          this.lateral = this.vertical = 0;
        }
      }
      if (cabin.choices[LID] === 0 && this.lid.coast(e)) wobble(bus, 0, pan);
      if (this.vertical > 0.078 && t - this.lastLift > 0.65 && oldVY < -0.86) {
        hit("soft", 0.055, 0.93, 0, pan, 1850);
        this.lastLift = t;
      }
    }
    if (changed && (p === "parked" || p === "miss")) {
      const impact = clamp(Math.max(0, -e.vy) * 0.32 + Math.abs(e.slip) * 0.11);
      this.touchSpeed = impact;
      this.kick = 0.4 + 0.55 * impact;
      this.age = 0;
      if (p === "parked") {
        hit("weight", 0.28 + impact * 0.17, 1.16 - 0.14 * impact, 0, pan);
        hit("rubber", 0.16 + impact * 0.06, 1.23 - 0.16 * impact, 0.028, pan - 0.12);
        hit("soft", 0.079, 0.98, 0.07, pan, 3300);
        hit("ring", 0.077 + impact * 0.07, 1.24, 0.142);
      } else {
        hit("weight", 0.18, 0.87);
        hit("knock", 0.11, 0.8, 0.121);
      }
    }
    if (changed && p === "done") {
      this.reply = sound.now();
      cabin.acknowledge(bus);
    }
    this.starting = false;
  }
}
