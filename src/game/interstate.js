// Half the width of the opening, measured either side of -Z (scanner north).
export const exitHalfAngle = Math.PI / 12;
export const interstateId = 'interstate-8';
export const driftId = 'interstate-8-drift';
export const openIds = ['open-road', 'open-road-15'];
export const roadTarget = 130;
export const coastRadius = 100;
export const supperRadius = 185;
export const supperName = extra => 'Supper Run · +' + extra + '%';
export const isSupperTake = name => name === supperName(10) || name === supperName(15);
// Fast line: boost, boost while starting a right turn, boost again, let go.
export const fastCues = {
  10: [2.05, 8.88, 9.60, 10.10],
  15: [2.00, 8.67, 9.40, 9.90],
};
// A suggested line only. Offsets are in simulation seconds from launch.
export const roadCues = {
  10: [2.3, 9.4, 9.85, 10.75],
  15: [2.2, 9.15, 9.8, 10.4],
};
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

const openName = extra => 'The Open Road · +' + extra + '%';
export const isOpenTake = name => isSupperTake(name) || name === openName(10) || name === openName(15);

export function openPreset(extra, makePlanet, setMass) {
  const road = highwayPreset(true, makePlanet, setMass);
  const scale = 1.16, gravity = 1 + extra / 100;
  // Preserve the character of the starting orbit, leaving the excursion
  // of the dancing pair, the steering force and the boundary unchanged.
  const period = Math.sqrt(scale ** 3 / gravity);
  road.pad.x *= scale;
  road.pad.speed *= scale / period;
  for (const body of road.planets) {
    body.path.cx *= scale;
    body.path.cz *= scale;
    if (body.path.kind === 'ellipse') body.path.period *= period;
    body.mass *= gravity;
    body.radius *= Math.cbrt(gravity);
  }
  return { ...road, name: openName(extra), id: openIds[extra === 10 ? 0 : 1],
    blurb: 'Leave the diner. Find your line through the gold arc to the north.' };
}

export function isHighwayTake(name) {
  return isOpenTake(name) || name === 'Interstate 8' || name === 'Interstate 8 · Drift';
}

// Locate the true crossing on the boundary, even for a fast, oblique approach.
function boundaryFraction(x, z, end, radius) {
  const dx = end.x - x, dz = end.z - z;
  const a = dx * dx + dz * dz;
  const b = x * dx + z * dz;
  const c = x * x + z * z - radius * radius;
  return a ? (-b + Math.sqrt(Math.max(0, b*b - a*c))) / a : 0;
}

export function boundaryAngle(x, z, end, radius) {
  const dx = end.x - x, dz = end.z - z;
  const u = boundaryFraction(x, z, end, radius);
  return Math.atan2(x + u * dx, -(z + u * dz));
}

export function boundarySpeed(x, z, speed, end, radius) {
  return speed + boundaryFraction(x, z, end, radius) * (Math.hypot(end.vx, end.vz) - speed);
}

// The diner is OUTSIDE the line at launch. Only an outward crossing after
// entering the field can start a coast. Every return gives a fresh attempt.
// "burning" is sampled before the integrator spends the last burn step.
export function coastPhase(phase, f, burning) {
  if (f.x * f.x + f.z * f.z <= coastRadius * coastRadius) return 'inside';
  if (phase !== 'inside' && phase !== 'coast') return phase;
  if (burning) return 'boosted';
  if (f.thrust) return 'steered';
  return 'coast';
}

function skimCredit(distance) {
  if (distance == null || distance >= 1.65) return 0;
  return distance <= 1.1 ? 1 : (1.65 - distance) / .55;
}

export class InterstateRun {
  peak = 0;
  crossing = null;
  angle = null;
  lobe = 0;
  escaped = false;

  exitSpeed = null;
  mintSpeed = null;
  phase = 'launch';

  get cleanBreak() {
    return !!this.extra && this.escaped && this.phase === 'coast';
  }

  reserve = 0;
  closest = [];

  constructor(moving, speed, extra = 0, supper = false) {
    this.supper = !!extra && supper;
    this.extra = extra;
    this.slot = this.supper ? 100 + extra : extra || Number(moving);
    this.moving = moving;
    this.peak = speed;
  }

  get pending() {
    return Math.min(1, this.closest.reduce((total, d) => total + skimCredit(d), this.reserve));
  }

  // Each visit pays once, after leaving the inner ring alive. No credit
  // for hovering. A brush within 10% of one radius fills the whole tank.
  skim(f) {
    for (let i = 0; i < f.planets.length; ++i) {
      const d = Math.hypot(f.x - f.pos[i].x, f.z - f.pos[i].z);
      if (d < f.rings[i][0]) {
        this.closest[i] = Math.min(this.closest[i] ?? Infinity, d / f.planets[i].radius);
      } else if (this.closest[i] != null) {
        const earned = skimCredit(this.closest[i]);
        this.reserve = Math.min(1, this.reserve + earned);
        this.closest[i] = null;
      }
    }
  }

  advance(x, z, speed, f, radius, burning = false) {
    if (this.extra) {
      const next = coastPhase(this.phase, f, burning);
      if (next === 'inside') this.mintSpeed = null;
      else if (this.phase === 'inside') this.mintSpeed = boundarySpeed(x,z,speed,f,coastRadius);
      this.phase = next;
    }
    if (this.extra && !f.done) this.skim(f);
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
      this.exitSpeed = boundarySpeed(x, z, speed, f, radius);
      this.angle = boundaryAngle(x, z, f, radius);
      this.escaped = Math.abs(this.angle) <= exitHalfAngle;
    }
  }
}

export function readRecords(slot) {
  try {
    const stored = JSON.parse(localStorage.getItem(recordKey(slot)) || '{}');
    const valid = value => Number.isFinite(value) && value > 0 ? value : null;
    return { mintSpeed: valid(stored.mintSpeed), crossing: valid(stored.crossing), peak: valid(stored.peak), exitSpeed: valid(stored.exitSpeed),
      cleanExit: valid(stored.cleanExit), time: valid(stored.time) };
  } catch {
    return { mintSpeed: null, crossing: null, peak: null, exitSpeed: null, cleanExit: null, time: null };
  }
}

const recordKey = slot => 'meridian.interstate.v1.' + (slot > 100 ? 'supper-' + (slot-100) : slot > 1 ? 'open-' + slot : slot ? 'drift' : 'fixed');

export function saveEscape(run, time, previous) {
  if (!run.escaped) return previous;
  const best = {
    mintSpeed: Math.max(previous.mintSpeed || 0, run.mintSpeed || 0) || null,
    crossing: Math.max(previous.crossing || 0, run.crossing || 0) || null,
    // An existing best has no input history and cannot establish a clean result.
    cleanExit: run.cleanBreak ? Math.max(previous.cleanExit || 0, run.exitSpeed) : previous.cleanExit ?? null,
    exitSpeed: Math.max(previous.exitSpeed || 0, run.exitSpeed || 0) || null,
    peak: Math.max(previous.peak || 0, run.peak),
    time: Math.min(previous.time || Infinity, time),
  };
  try { localStorage.setItem(recordKey(run.slot), JSON.stringify(best)); } catch { /* Use the session result. */ }
  return best;
}
