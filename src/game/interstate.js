// Half the width of the opening, measured either side of -Z (scanner north).
export const exitHalfAngle = Math.PI / 12;
export const interstateId = 'interstate-8';
export const driftId = 'interstate-8-drift';
export const roadChords = [[43, 50, 54, 59], [38, 50, 54, 59]];
export const chordNames = ['Gmaj7', 'D6'];

export function highwayPreset(moving, makePlanet, setMass) {
  function body(type, cx, cz, phase) {
    const path = { kind: 'fixed', cx, cz };
    if (moving && cx > 0) {
      Object.assign(path, { kind: 'ellipse', rx: 3, rz: 3, period: -10, phase });
    }
    return setMass(makePlanet(type, path), 6.25);
  }
  return {
    id: moving ? driftId : interstateId,
    name: moving ? 'Interstate 8 · Drift' : 'Interstate 8',
    blurb: 'Ride the figure eight, then escape through the gold arc.',
    sound: 'voyage-reed', scale: 'highway', bpm: 116, meter: 4,
    // This launch crosses the origin after 498 gravity steps. Keep the precision
    // here: the slightest difference accumulates on each trip around the eight.
    pad: { x: -90.54049341116752, z: 0, angle: 90, speed: 34.34202779996439 },
    planets: [
      body('bass', 32, -15, 240), body('arp', 32, 15, 420),
      body('giant', -32, -15), body('chime', -32, 15),
    ],
  };
}

export function isHighwayTake(name) {
  return name === 'Interstate 8' || name === 'Interstate 8 · Drift';
}

// Locate the true crossing on the boundary, even for a fast, oblique approach.
export function boundaryAngle(x, z, end, radius) {
  const dx = end.x - x, dz = end.z - z;
  const a = dx * dx + dz * dz;
  const b = x * dx + z * dz;
  const c = x * x + z * z - radius * radius;
  const u = a ? (-b + Math.sqrt(Math.max(0, b*b - a*c))) / a : 0;
  return Math.atan2(x + u * dx, -(z + u * dz));
}

export class InterstateRun {
  peak = 0;
  crossing = null;
  angle = null;
  lobe = 0;
  escaped = false;

  constructor(moving, speed) {
    this.moving = moving;
    this.peak = speed;
  }

  advance(x, z, speed, f, radius) {
    const v = Math.hypot(f.vx, f.vz);
    this.peak = Math.max(this.peak, v);
    // Keep shared notes stable when the pilot skims the seam.
    if (f.x < -4) this.lobe = 0;
    if (f.x > 4) this.lobe = 1;
    if (z >= 0 && f.z < 0) {
      const u = z / (z - f.z);
      const at = x + u * (f.x - x);
      this.crossing = Math.abs(at) <= 20 ? speed + u * (v - speed) : null;
    }
    // A new trip around either lobe invalidates a previous departure.
    if (f.z > 0 || Math.abs(f.x) > 48) this.crossing = null;
    if (f.done === 'lost') {
      this.angle = boundaryAngle(x, z, f, radius);
      this.escaped = Math.abs(this.angle) <= exitHalfAngle;
    }
  }
}

export function readRecords(moving) {
  try {
    const stored = JSON.parse(localStorage.getItem(recordKey(moving)) || '{}');
    const valid = value => Number.isFinite(value) && value > 0 ? value : null;
    return { crossing: valid(stored.crossing), peak: valid(stored.peak), time: valid(stored.time) };
  } catch {
    return { crossing: null, peak: null, time: null };
  }
}

const recordKey = moving => 'meridian.interstate.v1.' + (moving ? 'drift' : 'fixed');

export function saveEscape(run, time, previous) {
  if (!run.escaped) return previous;
  const best = {
    crossing: Math.max(previous.crossing || 0, run.crossing || 0) || null,
    peak: Math.max(previous.peak || 0, run.peak),
    time: Math.min(previous.time || Infinity, time),
  };
  try { localStorage.setItem(recordKey(run.moving), JSON.stringify(best)); } catch { /* Use the session result. */ }
  return best;
}
