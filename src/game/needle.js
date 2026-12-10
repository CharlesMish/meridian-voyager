// The gates lie in vertical planes perpendicular to +X. Flight is in X/Z.
export const gates = [{ x: 16, z: -24.85, width: 10, color: '#ffcb79' },
                      { x: 36, z: -17.01, width: 8, color: '#83efdb' }];
export const courseId = 'thread-the-needle';
const storageKey = 'meridian.needle.best.v1';

export function loadBest() {
  try {
    const b = JSON.parse(localStorage.getItem(storageKey));
    if (b && Number.isFinite(b.speed) && b.speed > 0 && Array.isArray(b.line) && b.line.length >= 2 &&
        b.line.length <= 4098 && b.line.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))) return b;
  } catch { /* Flight works without browser storage. */ }
  return null;
}

export function saveBest(best) {
  try { localStorage.setItem(storageKey, JSON.stringify(best)); } catch { /* Use the in-memory best. */ }
}

export class NeedleRun {
  constructor(x, z) {
    this.next = 0;
    this.score = 0;
    this.missed = false;
    this.line = [[x,z]];
    this.interval = 0.045;
    this.lastSample = 0;
  }
  advance(oldX, oldZ, oldSpeed, flight, events) {
    if (this.next === gates.length) return;
    while (this.next < gates.length) {
      const g = gates[this.next];
      if (!(oldX < g.x && flight.x >= g.x)) break;
      const u = (g.x - oldX) / (flight.x - oldX);
      const z = oldZ + u * (flight.z - oldZ);
      if (Math.abs(z - g.z) > g.width) { this.missed = true; break; }
      this.line.push([g.x,z]);
      this.missed = false;
      this.next++;
      events.push({type:'gate', number:this.next});
      if (this.next === gates.length) {
        const speed = oldSpeed + u * (Math.hypot(flight.vx, flight.vz) - oldSpeed);
        this.score = Math.round(speed * 10) / 10;
        return;
      }
    }
    if (flight.t - this.lastSample >= this.interval) {
      this.lastSample = flight.t;
      this.line.push([flight.x,flight.z]);
      if (this.line.length >= 4096) {
        this.line = this.line.filter((_,i) => i % 2 === 0);
        this.interval *= 2;
      }
    }
  }
}
