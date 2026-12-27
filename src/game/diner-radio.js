import { receptionRadius } from "./supper-events.js";
import { roadChords } from "./interstate.js";

// Two bars per side, with the same upper notes. Small delays between strings
// let the bass arrive first. Keep the radio on the game's recording bus.
export const picking = [
  [0, 0, 1],
  [0.024, 1, 0.65],
  [0.05, 2, 0.58],
  [0.08, 3, 0.48],
  [1.5, 2, 0.47],
  [2, 1, 0.64],
  [2.5, 3, 0.5],
  [3.54, 2, 0.41],
  [4, 0, 0.92],
  [4.5, 1, 0.65],
  [5, 2, 0.55],
  [5.5, 3, 0.58],
  [6.5, 1, 0.56],
  [6.53, 2, 0.52],
  [6.56, 3, 0.48],
];

export class DinerRadio {
  constructor(audio) {
    this.audio = audio;
    this.output = audio.ctx.createGain();
    this.output.gain.value = 0;
    // Let the dry pluck carry the pitch. Only a little goes into the
    // planet delay and reverb, especially important on the block chords.
    this.output.connect(audio.instrumentMix ?? audio.bus);
    if (audio.instrumentMix) {
      const room = audio.ctx.createGain();
      room.gain.value = 0.13;
      this.output.connect(room).connect(audio.bus);
    }
    this.receiver = audio.ctx.createBiquadFilter();
    this.receiver.type = "lowpass";
    this.receiver.frequency.value = 14000;
    this.receiver.Q.value = -2;
    this.antenna = audio.ctx.createStereoPanner();
    this.receiver.connect(this.antenna).connect(this.output);
    this.level = 0;
  }
  update(system, now) {
    const active =
      !system.atCounter &&
      !system.closing &&
      !!system.interstate?.extra &&
      system.radio &&
      this.audio.scale === "highway" &&
      (system.mode === "edit" || system.mode === "flight");
    const r = system.rocket;
    const d = Math.hypot(r.x - system.pad.x, r.z - system.pad.z);
    const listening = system.interstate?.supper && system.mode === "flight";
    const fidelity = Math.max(0, Math.min(1, 1 - (d - 9) / (receptionRadius - 9)));
    const strength = listening
      ? 0.35 * fidelity + 0.65 * Math.max(0, 1 - d / 38) ** 2
      : Math.max(0, 1 - d / 38) ** 2;
    const level = active ? strength : 0;
    if (active) {
      const a = (r.heading * Math.PI) / 180;
      const side = (-(system.pad.x - r.x) * Math.sin(a) + (system.pad.z - r.z) * Math.cos(a)) / Math.max(12, d);
      this.antenna.pan.setTargetAtTime(listening ? 0.66 * side : 0, now, 0.08);
      this.receiver.frequency.setTargetAtTime(listening ? 610 + 12400 * fidelity ** 4 : 14000, now, 0.08);
    }
    if (level !== this.level) {
      this.output.gain.setTargetAtTime(level, now, active ? 0.09 : 0.035);
      this.level = level;
    }
    if (!active) {
      this.next = this.lastPluck = undefined;
      return;
    }
    const beat = this.audio.secondsPerBeat;
    if (this.next == null || this.next < now - 0.25) {
      this.index = this.bar = 0;
      this.next = now + 0.018;
    }
    while (this.next < now + 0.16) {
      const [at, string, velocity] = picking[this.index];
      if (level && this.next >= now) {
        const note = roadChords[this.bar % 2][string];
        if (listening && level > 0.039) this.lastPluck = { note, time: this.next };
        this.audio._fm(this.next, note, {
          modRatio: 1,
          index: 0.57,
          indexEnd: 0.12,
          indexTau: 0.083,
          drive: 0.085,
          decay: string ? 1.86 : 2.65,
          attack: 0.012,
          cutoff: 2300,
          level: velocity * 0.205,
          pan: (string - 1.5) * 0.18,
          dest: this.receiver,
        });
        this.audio._fm(this.next + 0.007, note + 12, {
          modRatio: 1,
          index: 0.27,
          indexEnd: 0.04,
          indexTau: 0.1,
          drive: 0.08,
          attack: 0.014,
          decay: 0.83,
          cutoff: 1800,
          level: velocity * 0.042,
          pan: (1.5 - string) * 0.22,
          dest: this.receiver,
        });
      }
      if (++this.index === picking.length) {
        this.index = 0;
        this.bar++;
      }
      this.next += ((this.index ? picking[this.index][0] : 8) - at) * beat;
    }
  }
}

// A short reprise of the two sides of Interstate 8, played once at closing.
// Route straight to the muted master, outside the proximity and escape fades.
export function goodnight(audio, sweet, still) {
  const start = audio.now() + 0.04;
  const bus = audio.ctx.createGain();
  bus.connect(audio.out);
  function pick(at, pitch, velocity, pan = 0, decay = 2.45) {
    audio._fm(start + at, pitch, {
      modRatio: 1,
      index: 0.54,
      indexEnd: 0.08,
      indexTau: 0.095,
      drive: 0.08,
      attack: 0.018,
      decay,
      cutoff: 2050,
      level: velocity * 0.144,
      pan,
      dest: bus,
    });
  }
  if (!still) {
    for (const [i, chord] of roadChords.entries()) {
      const time = 0.16 + i * 2.48;
      [0, 1, 3, 2, 1, 3].forEach((n, j) =>
        pick(
          time + [0, 0.31, 0.61, 0.96, 1.5, 1.86][j],
          chord[n],
          [0.9, 0.55, 0.67, 0.48, 0.46, 0.4][j],
          (n - 1.5) * 0.16,
        ),
      );
    }
    pick(5.12, 62, 0.7, -0.17);
    pick(5.75, 59, 0.58, 0.22);
    pick(6.4, 54, 0.5, -0.12);
    pick(7.25, 50, 0.41);
  }
  const end = still ? 0.08 : 7.74;
  roadChords[0].forEach((pitch, i) => pick(end + i * 0.094, pitch, 0.88 - 0.1 * i, (i - 1.5) * 0.14, 3.75));
  pick(end + 0.86, 67, 0.4, 0.16);
  if (sweet) {
    pick(end + 1.39, 71, 0.31, -0.15);
    pick(end + 1.73, 74, 0.21, 0.12);
  }
  // Fade already-scheduled notes too, even if skipped before the final chord.
  return () => bus.gain.setTargetAtTime(0, audio.now(), 0.018);
}

// The order slip uses the radio's own picking pattern in a short drive-by.
export function previewReception(audio, out) {
  const a = audio.ctx,
    t = a.currentTime + 0.01;
  const filter = a.createBiquadFilter(),
    pan = a.createStereoPanner(),
    level = a.createGain();
  filter.connect(pan).connect(level).connect(out);
  filter.frequency.setValueAtTime(600, t);
  filter.frequency.exponentialRampToValueAtTime(12000, t + 1.6);
  filter.frequency.exponentialRampToValueAtTime(440, t + 3.75);
  pan.pan.setValueAtTime(-0.68, t);
  pan.pan.linearRampToValueAtTime(0.68, t + 3.4);
  level.gain.setValueAtTime(0.12, t);
  level.gain.linearRampToValueAtTime(0.97, t + 1.48);
  level.gain.linearRampToValueAtTime(0, t + 3.81);
  for (const [at, string, velocity] of picking) {
    const pitch = roadChords[0][string];
    audio._fm(t + 0.46 * at, pitch, {
      modRatio: 1,
      index: 0.57,
      indexEnd: 0.12,
      indexTau: 0.083,
      drive: 0.085,
      decay: string ? 1.86 : 2.65,
      attack: 0.012,
      cutoff: 2300,
      level: velocity * 0.256,
      pan: (string - 1.5) * 0.18,
      dest: filter,
    });
  }
}
