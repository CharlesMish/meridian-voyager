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
    // Let the dry pluck carry the pitch. Only a little goes into the
    // planet delay and reverb, especially important on the block chords.
    this.output.connect(audio.instrumentMix ?? audio.bus);
    if (audio.instrumentMix) {
      const room = audio.ctx.createGain();
      room.gain.value = .13;
      this.output.connect(room).connect(audio.bus);
    }
    this.level = 0;
  }
  update(system, now) {
    const active = !system.closing && !!system.interstate?.extra && system.radio && this.audio.scale === 'highway'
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
          modRatio: 1, index: .57, indexEnd: .12, indexTau: .083, drive: .085,
          decay: string ? 1.86 : 2.65, attack: .012, cutoff: 2300,
          level: velocity*.205, pan: (string-1.5)*.18, dest: this.output,
        });
        this.audio._fm(this.next+.007, note+12, {
          modRatio: 1, index: .27, indexEnd: .04, indexTau: .1, drive: .08,
          attack: .014, decay: .83, cutoff: 1800, level: velocity*.042,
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

// A short reprise of the two sides of Interstate 8, played once at closing.
// Route straight to the muted master, outside the proximity and escape fades.
export function goodnight(audio, sweet, still) {
  const start = audio.now() + .04;
  const bus = audio.ctx.createGain();
  bus.connect(audio.out);
  function pick(at, pitch, velocity, pan = 0, decay = 2.45) {
    audio._fm(start + at, pitch, {
      modRatio: 1, index: .54, indexEnd: .08, indexTau: .095, drive: .08,
      attack: .018, decay, cutoff: 2050, level: velocity * .144, pan, dest: bus,
    });
  }
  if (!still) {
    for (const [i, chord] of roadChords.entries()) {
      const time = .16 + i * 2.48;
      [0, 1, 3, 2, 1, 3].forEach((n, j) =>
        pick(time + [0,.31,.61,.96,1.5,1.86][j], chord[n], [.9,.55,.67,.48,.46,.4][j], (n-1.5)*.16));
    }
    pick(5.12, 62, .7, -.17);
    pick(5.75, 59, .58, .22);
    pick(6.4, 54, .5, -.12);
    pick(7.25, 50, .41);
  }
  const end = still ? .08 : 7.74;
  roadChords[0].forEach((pitch, i) => pick(end + i * .094, pitch, .88 - .1*i, (i-1.5)*.14, 3.75));
  pick(end + .86, 67, .4, .16);
  if (sweet) {
    pick(end + 1.39, 71, .31, -.15);
    pick(end + 1.73, 74, .21, .12);
  }
  // Fade already-scheduled notes too, even if skipped before the final chord.
  return () => bus.gain.setTargetAtTime(0, audio.now(), .018);
}
