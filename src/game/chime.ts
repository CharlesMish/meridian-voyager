import { field } from "./pebbles";
import { soundAt } from "./sound-bank";
export class Chimes {
  enabled = false;
  zones = field.map(() => 0);
  last = -100;
  out?: GainNode;
  stop() {
    this.zones.fill(0);
    this.last = -100;
    const g = this.out;
    if (g) {
      g.gain.setTargetAtTime(0, g.context.currentTime, 0.025);
      setTimeout(() => g.disconnect(), 210);
      this.out = undefined;
    }
  }
  update(sound: any, system: any) {
    const t = system.t,
      rocket = system.rocket;
    if (!this.enabled || !system.interstate?.supper || system.mode !== "flight" || !sound.ready) return;
    if (!this.out) {
      this.out = sound.ctx.createGain();
      this.out!.connect(sound.instrumentMix);
      const wet = sound.ctx.createGain();
      wet.gain.value = 0.12;
      this.out!.connect(wet).connect(sound.bus);
    }
    const a = (rocket.heading * Math.PI) / 180;
    field.forEach(([x, z, y, far, near, n], i) => {
      const dx = x - rocket.x,
        dz = z - rocket.z;
      const d = Math.hypot(dx, dz),
        pan = Math.min(0.86, Math.max(-0.86, (-dx * Math.sin(a) + dz * Math.cos(a)) / Math.max(d, 3)));
      if (d > far + 4) {
        this.zones[i] = 0;
        return;
      }
      const step = d <= near ? 2 : d <= far ? 1 : 0;
      if (step <= this.zones[i]) return;
      this.zones[i] = step;
      if (t - this.last < 0.115) return;
      this.last = t;
      const note = sound.scale === "highway" ? n : (sound.chord()[i % sound.chord().length] % 12) + 72;
      const ratio = 2 ** ((note - 83) / 12);
      const power = 0.72 + 0.28 * Math.min(1, rocket.speed / 64);
      if (step === 1) {
        soundAt(this.out!, "pearl", 0.082 * power, ratio, pan, 0, 2200);
      } else {
        soundAt(this.out!, "chips", 0.26 * power, ratio * 1.55, pan, 0, 6900);
        soundAt(this.out!, "pearl", 0.127 * power, ratio * 2, pan, 0.037, 5400);
      }
    });
  }
}
