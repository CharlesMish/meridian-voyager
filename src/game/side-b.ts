import { soundAt as sample } from "./sound-bank";
import { picking as radioPattern } from "./diner-radio.js";
import { roadChords as radioChords } from "./interstate.js";
import { BOWL, JUKEBOX, STRINGS, GOODBYE, LID } from "./sound-settings.js";

const previews = [
  ["Clementine’s bowl", "One little nudge on her first quiet bite.", 1.5],
  ["Tabletop jukebox", "Shares the switch with the diner radio.", 4.1],
  ["Receding strings", "The wire darkens as the planet slips behind.", 3.15],
  ["Radio goodbye", "With the radio on, one last note reaches the hull.", 3.7],
  ["Tin wobble", "Ease off the brakes, then coast.", 2.38],
] as const;

export const sideBRows = previews.map(([name, desc, length]) => ({ name, desc, length, modes: ["On", "Off"] }));

export function resonance(g: AudioNode, n: number, pan: number, level: number, delay = 0) {
  const rate = 2 ** ((n - 50) / 12);
  sample(g, "wire", level, rate, pan, delay, 2260);
  sample(g, "wire", level * 0.28, rate * 2.001, -pan, delay + 0.032, 1440);
}
export function bus(out: AudioNode, vol = 1) {
  const g = out.context.createGain();
  g.gain.value = vol;
  g.connect(out);
  return g;
}
// The scrape has a soft, fairly stable 467 Hz component. Nudge it to B4.
// The two answering resonances sit on E5 and D5 in this arrangement.
export function porcelain(g: AudioNode, at = 0, volume = 1) {
  sample(g, "bowlSlide", 0.16 * volume, 1.057, 0.15, at, 4800);
  sample(g, "body", 0.028 * volume, 1.336, 0.16, at + 0.309, 1500);
}
export function wobble(g: AudioNode, at = 0, pan = 0.08) {
  sample(g, "lidSettle", 0.102, 0.958, pan, at, 3650);
  sample(g, "ring", 0.024, 0.774, pan, at + 0.17, 1950);
}
// The instrument keeps its two original layers. Only their shared air filter moves.
export function wire(g: AudioNode, note: number, pan: number, level: number, delay = 0) {
  const filter = g.context.createBiquadFilter();
  filter.frequency.value = 12000;
  filter.Q.value = -2;
  filter.connect(g);
  resonance(filter, note, pan, level, delay);
  return filter;
}
export function recede(filter: BiquadFilterNode, at: number) {
  const freq = filter.frequency;
  freq.setValueAtTime(12000, at);
  freq.exponentialRampToValueAtTime(330, at + 0.18);
  freq.exponentialRampToValueAtTime(155, at + 0.58);
}
export function goodbye(g: AudioNode, note: number, pan: number, delay = 0) {
  // Bloom from the same pitch class as the last actual radio pluck.
  const b = bus(g, 0),
    at = g.context.currentTime + delay;
  const n = note > 55 ? note - 12 : note < 43 ? note + 12 : note;
  sample(b, "wire", 0.124, 2 ** ((n - 50) / 12), pan, delay, 950);
  b.gain.setValueAtTime(0, at);
  b.gain.linearRampToValueAtTime(1, at + 0.125);
  b.gain.exponentialRampToValueAtTime(0.001, at + 1.4);
  return b;
}
export function click(out: AudioNode, on: boolean, at = 0) {
  sample(out, on ? "press08" : "release08", on ? 0.17 : 0.116, 1, 0, at, 6300);
}
export function audition(g: GainNode, i: number, a: any) {
  if (i === BOWL) porcelain(g, 0.45, 1.17);
  if (i === JUKEBOX || i === GOODBYE) {
    const v = bus(g, 0),
      t = a.now(),
      at = i === JUKEBOX ? 0.33 : 0.04;
    if (i === JUKEBOX) click(g, true);
    const rec = g.context.createBiquadFilter();
    rec.Q.value = -1;
    rec.connect(v);
    const pan = g.context.createStereoPanner();
    pan.connect(rec);
    const end = i === JUKEBOX ? 3.14 : 1.98;
    v.gain.setValueAtTime(0, t + at);
    v.gain.linearRampToValueAtTime(0.75, t + at + 0.086);
    v.gain.setValueAtTime(0.75, t + (i === JUKEBOX ? end - 0.09 : 0.34));
    v.gain.linearRampToValueAtTime(0, t + end);
    rec.frequency.setValueAtTime(9800, t);
    if (i === GOODBYE) rec.frequency.exponentialRampToValueAtTime(470, t + end);
    pan.pan.setValueAtTime(0.05, t);
    pan.pan.linearRampToValueAtTime(i === JUKEBOX ? 0.05 : -0.55, t + end);
    let last: number = 50;
    for (const [beat, string, vel] of radioPattern) {
      const time = at + (beat * 60) / 116;
      if (time > end - 0.09) break;
      last = radioChords[0][string];
      a._fm(t + time, last, {
        modRatio: 1,
        index: 0.57,
        indexEnd: 0.12,
        indexTau: 0.083,
        drive: 0.085,
        decay: string ? 1.86 : 2.65,
        attack: 0.012,
        cutoff: 2300,
        level: vel * 0.225,
        pan: (string - 1.5) * 0.18,
        dest: pan,
      });
    }
    if (i === JUKEBOX) click(g, false, end);
    else goodbye(g, last, -0.5, end - 0.16);
  }
  if (i === STRINGS) {
    const v = wire(g, 50, -0.46, 0.133, 0.045);
    recede(v, a.now() + 0.5);
    const w = wire(g, 54, 0.48, 0.117, 1.36);
    recede(w, a.now() + 1.86);
  }
  if (i === LID) {
    sample(g, "tap", 0.117, 0.96, -0.21, 0.06);
    sample(g, "tap", 0.088, 0.9, 0.15, 0.644);
    wobble(g, 1.014, 0.15);
  }
}
