import { sideBRows, audition } from "./side-b";
import { defaults, BOWL } from "./sound-settings.js";
import { fieldRows, Encounters } from "./night-audio";
import { soundAt } from "./sound-bank";
import { MathUtils } from "three";

export const rows = [
  { name: "Boost", modes: ["Coil", "Jet", "Off"], desc: "A relay snaps when a boost fires.", length: 1.65 },
  {
    name: "Hull",
    modes: ["Rivets", "Hum", "Off"],
    desc: "A low B at speed. Loose fittings above 100.",
    length: 3.2,
  },
  {
    name: "Chime belt",
    modes: ["On", "Off"],
    desc: "Far chime, then a close pass. No collisions.",
    length: 2.65,
  },
  {
    name: "Wormhole",
    modes: ["Layered", "Pull", "Glass", "Original"],
    desc: "Pressure builds and the tunnel rings.",
    length: 4.28,
  },
  {
    name: "Clementine",
    modes: ["Soft", "Hungry", "Bell only"],
    desc: "Three ways to say welcome home.",
    length: 2.7,
  },
  ...fieldRows,
  ...sideBRows,
] as const;
const smooth = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b);
const bus = (dest: GainNode, level = 1) => {
  const g = dest.context.createGain();
  g.gain.value = level;
  g.connect(dest);
  return g;
};
function release(g?: GainNode) {
  if (!g) return;
  const t = g.context.currentTime;
  g.gain.cancelScheduledValues(t);
  g.gain.setTargetAtTime(0, t, 0.014);
  if (!(g.context instanceof OfflineAudioContext)) setTimeout(() => g.disconnect(), 190);
}
function ignite(g: GainNode, i: number) {
  if (i === 2) return;
  soundAt(g, "relay", 0.39, 1, -0.23);
  if (i === 0) {
    soundAt(g, "push", 0.25, 1, 0, 0.058);
    soundAt(g, "vacuum", 0.13, 2.6, 0.08, 0.018, 2300);
  } else {
    soundAt(g, "push", 0.265, 0.75, 0.03, 0.037, 2700);
    soundAt(g, "soft", 0.229, 1.48, -0.19, 0.16, 5600);
    soundAt(g, "soft", 0.198, 0.92, 0.19, 0.2, 3400);
  }
}
function hull(g: GainNode, kind: number) {
  // The two loops share their pitch with both road chords. Travel speed controls level.
  const layers = [
    soundAt(g, "shell", 0, 1, 0),
    soundAt(g, "shell", 0, 2, 0.07, 0.095, 1800),
    soundAt(g, "rivet", 0, 1, 0.22, 0, 2900),
  ];
  for (const s of layers) s.src.loop = true;
  const values = (v: number) => [
    0.164 * smooth(v, 76, 116),
    0.133 * smooth(v, 87, 122),
    kind === 0 ? 0.177 * smooth(v, 100, 125) : 0,
  ];
  let stopped = false;
  return {
    sweep() {
      for (let j = 0; j <= 84; j++) {
        const u = j / 84,
          v = 72 + 64 * Math.sin(u * Math.PI) ** 2;
        values(v).forEach((a, i) =>
          layers[i].gain.gain.linearRampToValueAtTime(a, g.context.currentTime + 0.11 + u * 2.9),
        );
      }
      this.end(3.15);
    },
    set(v: number) {
      if (stopped) return;
      values(v).forEach((a, i) => layers[i].gain.gain.setTargetAtTime(a, g.context.currentTime, 0.055));
    },
    end(delay = 0) {
      if (stopped) return;
      stopped = true;
      for (const layer of layers) {
        const t = g.context.currentTime + delay;
        layer.gain.gain.setTargetAtTime(0, t, 0.035);
        layer.src.stop(t + 0.27);
      }
    },
  };
}
export function portal(g: GainNode, mode: number, outbound = false) {
  if (outbound && mode !== 3) {
    if (mode !== 2) {
      soundAt(g, "gravity", 0.173, 0.99, 0);
      soundAt(g, "vacuum", 0.12, 0.89, 0.03, 1.343, 3800);
    } else soundAt(g, "lens", 0.098, 0.5, 0.21, 0.05, 4200);
    soundAt(g, "soft", 0.076, 1, -0.28, 0.22, 2300);
    return;
  }
  if (mode === 3) {
    if (outbound) return;
    soundAt(g, "portal", 0.155, 1, 0, 0, 2100);
    soundAt(g, "soft", 0.049, 0.85, -0.39, 0.32, 4200);
    soundAt(g, "soft", 0.034, 0.86, 0.36, 1.55, 4700);
    return;
  }
  const pull = mode === 0 || mode === 1;
  const glass = mode === 0 || mode === 2;
  if (pull) {
    soundAt(g, "gravity", 0.193, 1, 0);
    soundAt(g, "vacuum", 0.156, 1.02, 0, 1.427, 4400);
  }
  if (glass) {
    // B5 bloom, then a shorter F sharp reflection on the opposite side
    soundAt(g, "lens", 0.086, 0.5, -0.32, 0.46, 3400);
    soundAt(g, "lens", 0.054, 0.74915, 0.42, 1.22, 4700);
  }
  if (mode === 2) soundAt(g, "portal", 0.065, 1, 0, 0, 670);
}
export function serve(g: GainNode, mode: number) {
  soundAt(g, "chips", 0.066, 2.65, -0.118);
  soundAt(g, "body", 0.084, 1, -0.118, 0.022);
  soundAt(g, "bell", 0.156, 1, -0.118, 0.069);
  soundAt(g, "bell", 0.041, 2, 0.09, 0.257);
  if (mode === 2) return;
  soundAt(g, "cup", 0.095, 1, 0.123, 0.22);
  soundAt(g, mode === 0 ? "call" : "hungry", mode === 0 ? 0.065 : 0.09, 1, -0.109, 0.67, 7600);
}
export class Cabin {
  // Boost, hull, chimes, tunnel, cat. The field switch lives on the launchpad too.
  choices = defaults();
  night = new Encounters();
  listening?: GainNode;
  audition = -1;
  until = -1;
  private voice?: GainNode;
  private mouthAt = -10;
  private mouthKind = -1;
  private flight?: GainNode;
  private buzz?: ReturnType<typeof hull>;
  private exit?: GainNode;
  private approach?: ReturnType<typeof soundAt>;
  private fired = false;
  private petAt = -10;
  private pose(g: GainNode, kind: number, dt = 0.67) {
    this.mouthKind = kind;
    this.mouthAt = g.context.currentTime + dt;
  }
  mouth(now: number) {
    const t = now - this.mouthAt;
    if (this.mouthKind === 2 || t < 0 || t > 1.24) return 0;
    const short = this.mouthKind === 3;
    const len = short ? 0.22 : this.mouthKind === 0 ? 1.09 : 0.96;
    const u = t / len;
    return smooth(u, 0.022, 0.29) * (1 - smooth(u, 0.68, 1)) * (0.83 + 0.17 * Math.sin(11 * u));
  }
  acknowledge(g: GainNode) {
    serve(g, this.choices[4]);
    this.pose(g, this.choices[4]);
  }
  pet(sound: any) {
    this.night.pet(sound, this.choices[5] === 0);
    if (!sound.ready || this.choices[4] === 2 || sound.now() - this.petAt < 1.35) return;
    this.petAt = sound.now();
    release(this.voice);
    const g = (this.voice = bus(sound.out));
    soundAt(g, "pip", 0.126, 1, -0.1, 0.39, 7300);
    this.pose(g, 3, 0.39);
  }
  stopDemo() {
    this.night.stopStars();
    release(this.listening);
    this.listening = undefined;
    this.audition = -1;
    this.mouthAt = -10;
  }
  auditionCue(sound: any, i: number) {
    this.stopDemo();
    if (!sound.ready) return;
    const g = (this.listening = bus(sound.out, 1.52));
    const j = this.choices[i];
    this.audition = i;
    this.until = sound.now() + rows[i].length;
    if (i === 0) ignite(g, j === 2 ? 0 : j);
    if (i === 1) hull(g, j === 2 ? 0 : j).sweep();
    if (i === 2) {
      soundAt(g, "pearl", 0.13, 0.5946, -0.62, 0.02, 2200);
      soundAt(g, "pearl", 0.13, 0.74915, 0.16, 0.65, 2200);
      soundAt(g, "chips", 0.208, 1.55, 0.68, 1.23, 6900);
      soundAt(g, "pearl", 0.115, 2, 0.68, 1.267, 5400);
    }
    if (i === 3) portal(g, j);
    if (i === 4) this.acknowledge(g);
    if (i >= BOWL) audition(g, i, sound);
    else if (i >= 5) this.night.preview(g, i, sound);
  }
  burn(sound: any) {
    if (!sound.ready || !sound.instrumentMix) return;
    this.flight ??= bus(sound.instrumentMix);
    ignite(this.flight!, this.choices[0]);
  }
  advance(sound: any, sys: any, events: any[], signal: import("./hail").Signal) {
    if (!sound.ready) return;
    if (this.audition >= 0 && sound.now() > this.until) this.stopDemo();
    const road = sys.interstate;
    if (!road?.supper) return;
    const flying = sys.mode === "flight";
    if (flying) {
      const r = sys.rocket;
      this.flight ??= bus(sound.instrumentMix);
      this.night.fly(this.flight!, sys, this.choices, events, signal, sound);
      if (this.choices[1] !== 2) {
        if (r.speed > 76 && !this.buzz) this.buzz = hull(this.flight!, this.choices[1]);
        this.buzz?.set(sys.t < this.night.stillUntil ? 0 : r.speed);
      }
      if (this.choices[3] !== 3) {
        const dist = Math.hypot(r.x, r.z + sys.bounds);
        if (dist < 57 && !this.approach) {
          this.exit ??= bus(sound.out);
          this.approach = soundAt(this.exit!, "shell", 0, 2, 0);
          this.approach.src.loop = true;
        }
        if (this.approach) {
          const p = 1 - smooth(dist, 9, 57);
          this.approach.gain.gain.setTargetAtTime(0.11 * p, sound.now(), 0.052);
        }
      }
    } else {
      if (this.buzz) {
        this.buzz.end();
        this.buzz = undefined;
      }
      if (this.approach) {
        this.approach.gain.gain.setTargetAtTime(0, sound.now(), 0.08);
        this.approach.src.stop(sound.now() + 0.44);
        this.approach = undefined;
      }
      if (road.escaped && !this.fired) {
        this.fired = true;
        this.exit ??= bus(sound.out);
        if (this.choices[3] !== 3) {
          soundAt(this.exit!, "push", 0.117, 1.5, 0, 0, 750);
          if (this.choices[3] !== 1) soundAt(this.exit!, "lens", 0.113, 0.74915, -0.16, 0.01, 3450);
        }
      }
    }
  }
  stop() {
    this.night.stop();
    this.stopDemo();
    release(this.flight);
    release(this.exit);
    release(this.voice);
    this.buzz?.end();
    this.approach?.src.stop();
    this.buzz = this.approach = undefined;
    this.flight = this.exit = this.voice = undefined;
    this.fired = false;
  }
}
