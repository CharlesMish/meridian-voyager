import { roadChords } from './interstate.js';

// Two bars per side, with the same upper notes. Small delays between strings
// let the bass arrive first. Keep the radio on the game's recording bus.
const picking = [
  [0, 0, 1], [.024, 1, .65], [.05, 2, .58], [.08, 3, .48],
  [1.5, 2, .47], [2, 1, .64], [2.5, 3, .5], [3.54, 2, .41],
  [4, 0, .92], [4.5, 1, .65], [5, 2, .55], [5.5, 3, .58],
  [6.5, 1, .56], [6.53, 2, .52], [6.56, 3, .48],
];

export class DinerRadio {
  constructor(audio) {
    this.audio = audio;
    this.output = audio.ctx.createGain();
    this.output.gain.value = 0;
    this.output.connect(audio.bus);
    this.level = 0;
  }
  update(system, now) {
    const active = !!system.interstate?.extra && system.radio && this.audio.scale === 'highway'
      && (system.mode === 'edit' || system.mode === 'flight');
    const r = system.rocket;
    const d = Math.hypot(r.x-system.pad.x, r.z-system.pad.z);
    const level = active ? Math.max(0,1-d/38) ** 2 : 0;
    if (level !== this.level) {
      this.output.gain.setTargetAtTime(level, now, active ? .09 : .035);
      this.level = level;
    }
    if (!active) {
      this.next = undefined;
      return;
    }
    const beat = this.audio.secondsPerBeat;
    if (this.next == null || this.next < now - .25) {
      this.index = this.bar = 0;
      this.next = now + .018;
    }
    while (this.next < now + .16) {
      const [at, string, velocity] = picking[this.index];
      if (level && this.next >= now) {
        const note = roadChords[this.bar % 2][string];
        this.audio._fm(this.next, note, {
          modRatio: 2, index: 1.7, indexEnd: .18, indexTau: .055,
          decay: string ? 2.4 : 3.2, attack: .006, cutoff: 2600,
          level: velocity*.24, pan: (string-1.5)*.18, dest: this.output,
        });
        this.audio._fm(this.next+.007, note+12, {
          modRatio: 1, index: .85, indexEnd: .05, indexTau: .16,
          attack: .01, decay: 1.25, cutoff: 2000, level: velocity*.066,
          pan: (1.5-string)*.22, dest: this.output,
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
