import { sample, type Clip } from "./sound-bank";
import type { Hail } from "./signal";
export class Signal {
  onset = -100;
  current?: Hail;
  bus?: GainNode;
  direction = -1;
  age(sound: any) {
    return this.current ? sound.now() - this.onset : Infinity;
  }
  busy(sound: any) {
    return this.age(sound) < (this.current?.home ? Math.max(3.45, this.current.wait + 2.53) : 2.87);
  }
  stop() {
    if (this.bus) {
      const node = this.bus,
        g = node.gain;
      g.setTargetAtTime(0, node.context.currentTime, 0.012);
      setTimeout(() => node.disconnect(), 130);
      this.bus = undefined;
    }
    this.current = undefined;
  }
  frame(sound: any) {
    if (!this.current) return;
    const age = this.age(sound);
    if (age > 4.4) {
      this.stop();
      return;
    }
    return { ...this.current, age };
  }
  play(sound: any, home: boolean) {
    const ctx = sound.ctx as AudioContext;
    if (!ctx || !sound.instrumentMix || this.busy(sound)) return;
    this.stop();
    const now = sound.now() + 0.009,
      dt = sound.secondsPerBeat,
      wait = home ? dt * 2 : dt;
    const dir = (this.direction *= -1);
    this.current = { age: 0, home, wait, dir };
    this.onset = now;
    const out = (this.bus = ctx.createGain());
    out.connect(sound.instrumentMix);
    const send = ctx.createGain();
    send.gain.value = 0.105;
    send.connect(sound.bus);
    out.connect(send);
    const play = (key: Clip, when: number, gain: number, pan: number, rate = 1, move = false) => {
      const b = ctx.createBufferSource(),
        level = ctx.createGain(),
        st = ctx.createStereoPanner();
      b.buffer = sample(ctx, key);
      b.playbackRate.value = rate;
      level.gain.value = gain;
      st.pan.value = pan;
      if (move) {
        st.pan.setValueAtTime(pan, now + when);
        st.pan.linearRampToValueAtTime(-pan, now + when + 1.24);
      }
      b.connect(level).connect(st).connect(out);
      b.start(now + when);
    };
    const ch = sound.chord(),
      highway = sound.scale === "highway";
    const transpose = (n: number, base: number) => 2 ** ((((((n - base + 6) % 12) + 12) % 12) - 6) / 12);
    const call = highway ? 1 : transpose(ch[0], 62),
      reply = highway ? 1 : transpose(ch.at(-1), 83);
    play("horn", 0, home ? 0.245 : 0.297, home ? 0.16 : 0, call);
    if (home) {
      play("bell", wait - 0.045, 0.14, -0.16, reply);
      play("body", wait - 0.09, 0.148, -0.16, reply);
    } else {
      play("dust", wait - 0.11, 0.214, -dir * 0.64, 1, true);
      play("bell", wait + 0.38, 0.084, dir * 0.18, reply);
    }
  }
}
